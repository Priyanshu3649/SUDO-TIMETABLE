import { ApiError } from "../../utils/api-error.js";

export type AiProviderName = "gemini" | "groq" | "ollama";

export interface AiChatMessage {
  role: "user" | "assistant" | "tool";
  content: string;
  toolName?: string;
  toolCallId?: string;
  assistantToolCalls?: AiToolCall[];
}

export interface AiToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, { type: string; description: string; enum?: string[] }>;
    required?: string[];
  };
}

export interface AiToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  thoughtSignature?: string;
}

export interface AiProviderResponse {
  text: string;
  provider: AiProviderName;
  model: string;
}

export interface AiProviderToolResponse {
  text: string | null;
  toolCalls: AiToolCall[];
  provider: AiProviderName;
  model: string;
}

export interface AiProviderAdapter {
  readonly name: AiProviderName;
  checkAvailability(): Promise<{
    available: boolean;
    provider: AiProviderName;
    model: string;
    reason?: string;
  }>;
  generateResponse(params: {
    systemPrompt: string;
    messages: AiChatMessage[];
    timeoutMs?: number;
  }): Promise<AiProviderResponse>;
  generateWithTools(params: {
    systemPrompt: string;
    messages: AiChatMessage[];
    tools: AiToolDefinition[];
    timeoutMs?: number;
  }): Promise<AiProviderToolResponse>;
  handleProviderErrors(error: unknown): ApiError;
}

const DEFAULT_TIMEOUT_MS = 25_000;

function mapHttpError(provider: string, status: number, bodyText: string): ApiError {
  if (status === 401 || status === 403) {
    return new ApiError(502, "AI_PROVIDER_AUTH_ERROR", `${provider} API key is invalid or unauthorized.`);
  }
  if (status === 429) {
    return new ApiError(429, "AI_PROVIDER_RATE_LIMIT", `${provider} rate limit exceeded. Please try again shortly.`);
  }
  if (status === 408 || status === 504) {
    return new ApiError(504, "AI_PROVIDER_TIMEOUT", `${provider} request timed out.`);
  }
  return new ApiError(
    502,
    "AI_PROVIDER_ERROR",
    `${provider} returned HTTP ${status}${bodyText ? `: ${bodyText.slice(0, 160)}` : "."}`,
  );
}

function handleFetchError(provider: string, error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return new ApiError(504, "AI_PROVIDER_TIMEOUT", `${provider} timed out while generating a response.`);
  }
  return new ApiError(
    503,
    "AI_PROVIDER_UNAVAILABLE",
    `${provider} is currently unavailable. Please try again later.`,
  );
}

/** Google Gemini REST adapter (v1beta generateContent with native function calling). */
export class GeminiProviderAdapter implements AiProviderAdapter {
  readonly name = "gemini" as const;

  private getConfig() {
    const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    return { apiKey, model };
  }

  async checkAvailability() {
    const { apiKey, model } = this.getConfig();
    if (!apiKey) {
      return { available: false, provider: this.name, model, reason: "GEMINI_API_KEY is not configured." };
    }
    return { available: true, provider: this.name, model };
  }

  handleProviderErrors(error: unknown): ApiError {
    return handleFetchError("Gemini", error);
  }

  async generateResponse(params: {
    systemPrompt: string;
    messages: AiChatMessage[];
    timeoutMs?: number;
  }): Promise<AiProviderResponse> {
    const res = await this.generateWithTools({ ...params, tools: [] });
    return { text: res.text ?? "", provider: res.provider, model: res.model };
  }

  async generateWithTools(params: {
    systemPrompt: string;
    messages: AiChatMessage[];
    tools: AiToolDefinition[];
    timeoutMs?: number;
  }): Promise<AiProviderToolResponse> {
    const { apiKey, model } = this.getConfig();
    if (!apiKey) {
      throw new ApiError(503, "AI_PROVIDER_UNAVAILABLE", "Gemini API key is not configured.");
    }

    const contents = params.messages.map((m) => {
      if (m.role === "assistant" && m.assistantToolCalls?.length) {
        return {
          role: "model",
          parts: m.assistantToolCalls.map((tc) => ({
            functionCall: { name: tc.name, args: tc.arguments },
            ...(tc.thoughtSignature ? { thoughtSignature: tc.thoughtSignature } : {}),
          })),
        };
      }
      if (m.role === "tool") {
        let parsed: Record<string, unknown> = { result: m.content };
        try {
          parsed = JSON.parse(m.content) as Record<string, unknown>;
        } catch {
          // keep text wrapper
        }
        return {
          role: "user",
          parts: [
            {
              functionResponse: {
                name: m.toolName ?? "database_tool",
                response: parsed,
              },
            },
          ],
        };
      }
      return {
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      };
    });

    const payload: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: params.systemPrompt }] },
      contents,
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 1024,
        thinkingConfig: { thinkingBudget: 0 },
      },
    };

    if (params.tools.length > 0) {
      payload.tools = [
        {
          functionDeclarations: params.tools.map((t) => ({
            name: t.name,
            description: t.description,
            parameters: t.parameters,
          })),
        },
      ];
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(params.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
    } catch (error) {
      throw this.handleProviderErrors(error);
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw mapHttpError("Gemini", response.status, errText);
    }

    const json = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            thoughtSignature?: string;
            functionCall?: { name: string; args?: Record<string, unknown> };
          }>;
        };
      }>;
    };

    const parts = json.candidates?.[0]?.content?.parts ?? [];
    const toolCalls: AiToolCall[] = [];
    const textParts: string[] = [];

    parts.forEach((part, idx) => {
      if (part.functionCall?.name) {
        toolCalls.push({
          id: `gemini-call-${idx}`,
          name: part.functionCall.name,
          arguments: part.functionCall.args ?? {},
          ...(part.thoughtSignature ? { thoughtSignature: part.thoughtSignature } : {}),
        });
      }
      if (part.text) {
        textParts.push(part.text);
      }
    });

    return {
      text: textParts.length > 0 ? textParts.join("\n") : null,
      toolCalls,
      provider: this.name,
      model,
    };
  }

  /** Transcribe short voice audio using Gemini's native multimodal audio input. */
  async transcribeAudio(
    audioBase64: string,
    mimeType: string,
    preferredLanguage?: string,
  ): Promise<{ transcript: string; detectedLanguage: string }> {
    const { apiKey, model } = this.getConfig();
    if (!apiKey) {
      throw new ApiError(503, "AI_PROVIDER_UNAVAILABLE", "Gemini API key is not configured.");
    }

    const prompt = [
      "Transcribe the user's spoken audio accurately in its original language/script.",
      preferredLanguage ? `Hint: expected language/locale is ${preferredLanguage}.` : "",
      "Return ONLY valid JSON with two fields: {\"transcript\": \"...\", \"detectedLanguage\": \"bcp47-tag like en-IN or hi-IN\"}.",
    ]
      .filter(Boolean)
      .join(" ");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: prompt },
                { inlineData: { mimeType, data: audioBase64 } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 512,
            responseMimeType: "application/json",
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
        signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
      });
    } catch (error) {
      throw this.handleProviderErrors(error);
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw mapHttpError("Gemini", response.status, errText);
    }

    const json = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    try {
      const parsed = JSON.parse(raw) as { transcript?: string; detectedLanguage?: string };
      return {
        transcript: (parsed.transcript ?? "").trim(),
        detectedLanguage: parsed.detectedLanguage?.trim() || preferredLanguage || "en-IN",
      };
    } catch {
      return {
        transcript: raw.trim(),
        detectedLanguage: preferredLanguage || "en-IN",
      };
    }
  }
}

/** Groq OpenAI-compatible REST adapter (chat/completions with function calling). */
export class GroqProviderAdapter implements AiProviderAdapter {
  readonly name = "groq" as const;

  private getConfig() {
    const apiKey = process.env.GROQ_API_KEY?.trim() ?? "";
    const model = process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile";
    return { apiKey, model };
  }

  async checkAvailability() {
    const { apiKey, model } = this.getConfig();
    if (!apiKey) {
      return { available: false, provider: this.name, model, reason: "GROQ_API_KEY is not configured." };
    }
    return { available: true, provider: this.name, model };
  }

  handleProviderErrors(error: unknown): ApiError {
    return handleFetchError("Groq", error);
  }

  async generateResponse(params: {
    systemPrompt: string;
    messages: AiChatMessage[];
    timeoutMs?: number;
  }): Promise<AiProviderResponse> {
    const res = await this.generateWithTools({ ...params, tools: [] });
    return { text: res.text ?? "", provider: res.provider, model: res.model };
  }

  async generateWithTools(params: {
    systemPrompt: string;
    messages: AiChatMessage[];
    tools: AiToolDefinition[];
    timeoutMs?: number;
  }): Promise<AiProviderToolResponse> {
    const { apiKey, model } = this.getConfig();
    if (!apiKey) {
      throw new ApiError(503, "AI_PROVIDER_UNAVAILABLE", "Groq API key is not configured.");
    }

    const messages = [
      { role: "system", content: params.systemPrompt },
      ...params.messages.map((m) =>
        m.role === "assistant" && m.assistantToolCalls?.length
          ? {
              role: "assistant",
              content: null,
              tool_calls: m.assistantToolCalls.map((tc) => ({
                id: tc.id,
                type: "function",
                function: { name: tc.name, arguments: JSON.stringify(tc.arguments) },
              })),
            }
          : m.role === "tool"
            ? {
                role: "tool",
                tool_call_id: m.toolCallId ?? "call_0",
                name: m.toolName ?? "database_tool",
                content: m.content,
              }
            : { role: m.role, content: m.content },
      ),
    ];

    const payload: Record<string, unknown> = {
      model,
      messages,
      temperature: 0.1,
      max_tokens: 1024,
    };

    if (params.tools.length > 0) {
      payload.tools = params.tools.map((t) => ({
        type: "function",
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      }));
      payload.tool_choice = "auto";
    }

    let response: Response;
    try {
      response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(params.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
    } catch (error) {
      throw this.handleProviderErrors(error);
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw mapHttpError("Groq", response.status, errText);
    }

    const json = (await response.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id: string;
            function?: { name: string; arguments?: string };
          }>;
        };
      }>;
    };

    const msg = json.choices?.[0]?.message;
    const toolCalls: AiToolCall[] = (msg?.tool_calls ?? [])
      .filter((tc) => Boolean(tc.function?.name))
      .map((tc) => {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = tc.function?.arguments ? (JSON.parse(tc.function.arguments) as Record<string, unknown>) : {};
        } catch {
          parsedArgs = {};
        }
        return {
          id: tc.id,
          name: tc.function!.name,
          arguments: parsedArgs,
        };
      });

    return {
      text: msg?.content ?? null,
      toolCalls,
      provider: this.name,
      model,
    };
  }
}

/** Local Ollama adapter (optional self-hosted fallback when AI_PROVIDER=ollama). */
export class OllamaProviderAdapter implements AiProviderAdapter {
  readonly name = "ollama" as const;

  private getConfig() {
    const baseUrl = process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434";
    const model = process.env.OLLAMA_MODEL?.trim() || "qwen3:8b";
    return { baseUrl, model };
  }

  async checkAvailability() {
    const { baseUrl, model } = this.getConfig();
    try {
      const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(2_500) });
      return { available: res.ok, provider: this.name, model };
    } catch {
      return { available: false, provider: this.name, model, reason: "Ollama service unreachable." };
    }
  }

  handleProviderErrors(error: unknown): ApiError {
    return handleFetchError("Ollama", error);
  }

  async generateResponse(params: {
    systemPrompt: string;
    messages: AiChatMessage[];
    timeoutMs?: number;
  }): Promise<AiProviderResponse> {
    const { baseUrl, model } = this.getConfig();
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: false,
          think: false,
          options: { num_ctx: 2048, temperature: 0.1 },
          messages: [
            { role: "system", content: params.systemPrompt },
            ...params.messages.map((m) => ({ role: m.role === "tool" ? "user" : m.role, content: m.content })),
          ],
        }),
        signal: AbortSignal.timeout(params.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
    } catch (error) {
      throw this.handleProviderErrors(error);
    }
    if (!response.ok) {
      throw mapHttpError("Ollama", response.status, "");
    }
    const json = (await response.json()) as { message?: { content?: string } };
    return { text: json.message?.content ?? "", provider: this.name, model };
  }

  async generateWithTools(params: {
    systemPrompt: string;
    messages: AiChatMessage[];
    tools: AiToolDefinition[];
    timeoutMs?: number;
  }): Promise<AiProviderToolResponse> {
    const res = await this.generateResponse(params);
    return { text: res.text, toolCalls: [], provider: res.provider, model: res.model };
  }
}

export function isAiEnabled(): boolean {
  return (process.env.AI_ENABLED ?? "true").toLowerCase() !== "false";
}

export function getActiveAiProvider(): AiProviderAdapter {
  const configured = (process.env.AI_PROVIDER ?? "gemini").toLowerCase();
  if (configured === "groq") return new GroqProviderAdapter();
  if (configured === "ollama") return new OllamaProviderAdapter();
  return new GeminiProviderAdapter();
}
