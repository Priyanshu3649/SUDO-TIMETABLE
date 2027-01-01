import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Database, Mic, MicOff, Plus, Send, Trash2, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  sources?: Array<{ type: string; description: string; count?: number }>;
}

interface AiStatus {
  enabled: boolean;
  available: boolean;
  provider: string;
  model: string;
  reason?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const VOICE_LANGUAGES = [
  { code: "en-IN", label: "English (India)" },
  { code: "hi-IN", label: "Hindi (हिन्दी)" },
  { code: "bn-IN", label: "Bengali / Assamese" },
  { code: "ta-IN", label: "Tamil (தமிழ்)" },
  { code: "te-IN", label: "Telugu (తెలుగు)" },
  { code: "mr-IN", label: "Marathi (मराठी)" },
] as const;

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[*_#`~>-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function AiAssistantPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [prompt, setPrompt] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [language, setLanguage] = useState<string>("en-IN");
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [twoWayLoop, setTwoWayLoop] = useState<boolean>(false);
  const [listening, setListening] = useState<boolean>(false);
  const [speaking, setSpeaking] = useState<boolean>(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const twoWayRef = useRef(twoWayLoop);
  twoWayRef.current = twoWayLoop;

  const { data: status } = useQuery({
    queryKey: ["ai-status"],
    queryFn: () => apiRequest<AiStatus>("/api/ai/status"),
  });

  const { data: suggestionsData } = useQuery({
    queryKey: ["ai-suggestions"],
    queryFn: () => apiRequest<{ suggestions: string[]; role: string }>("/api/ai/suggestions"),
  });

  const { data: historyData } = useQuery({
    queryKey: ["ai-history"],
    queryFn: () => apiRequest<{ conversationId: string | null; messages: ChatMessage[] }>("/api/ai/history"),
  });

  useEffect(() => {
    if (historyData?.messages && historyData.messages.length > 0 && messages.length === 0) {
      setMessages(historyData.messages);
      if (historyData.conversationId) setConversationId(historyData.conversationId);
    }
  }, [historyData, messages.length]);

  const stopSpeaking = useCallback(() => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const startListening = useCallback(async () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast({
        title: "Voice input not supported in this browser",
        description: "Use Chrome or Edge on HTTPS/localhost for free Web Speech voice recognition.",
        variant: "warning",
      });
      return;
    }
    stopSpeaking();
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore if already stopped
    }

    // Explicitly verify mic permission via getUserMedia before starting Web Speech
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Microphone access was denied or no mic was found.";
        showToast({ title: "Microphone blocked", description: msg, variant: "error" });
        return;
      }
    }

    const rec = new SpeechRec();
    rec.lang = language;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    recognitionRef.current = rec;
    setListening(true);

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
      setListening(false);
      if (transcript) {
        setPrompt("");
        setMessages((prev) => [...prev, { role: "user", content: transcript }]);
        chatMutation.mutate({ text: transcript, usedVoice: true });
      }
    };
    rec.onerror = (ev) => {
      setListening(false);
      if (ev.error === "aborted" || ev.error === "no-speech") return;
      const friendly: Record<string, string> = {
        "not-allowed": "Microphone permission denied. Allow microphone access in browser site settings.",
        "service-not-allowed": "Speech recognition service is blocked by browser privacy/ad-block settings.",
        "audio-capture": "No working microphone device was detected.",
        network: "Browser speech recognition could not reach its speech service (check internet or try Chrome).",
        "language-not-supported": `Selected language (${language}) is not supported by this browser's speech engine.`,
      };
      showToast({
        title: `Microphone error (${ev.error})`,
        description: friendly[ev.error] ?? ev.error,
        variant: "error",
      });
    };
    rec.onend = () => {
      setListening(false);
    };
    try {
      rec.start();
    } catch (err) {
      setListening(false);
      showToast({
        title: "Could not start microphone",
        description: err instanceof Error ? err.message : "Speech recognition failed to start.",
        variant: "error",
      });
    }
  }, [language, showToast, stopSpeaking]);

  const speakText = useCallback(
    (text: string, lang: string) => {
      if (!voiceEnabled || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(stripMarkdownForSpeech(text));
      utterance.lang = lang || language;
      utterance.rate = 1.0;
      setSpeaking(true);
      utterance.onend = () => {
        setSpeaking(false);
        if (twoWayRef.current) {
          startListening();
        }
      };
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [voiceEnabled, language, startListening],
  );

  const chatMutation = useMutation({
    mutationFn: ({ text, usedVoice }: { text: string; usedVoice?: boolean }) =>
      apiRequest<{
        answer: string;
        conversationId: string;
        provider: string;
        model: string;
        detectedLanguage?: string;
        sources: Array<{ type: string; description: string; count?: number }>;
      }>("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({
          message: text,
          conversationId,
          language,
          voiceMode: Boolean(usedVoice || voiceEnabled),
        }),
      }),
    onSuccess: (res, vars) => {
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.answer, sources: res.sources },
      ]);
      void queryClient.invalidateQueries({ queryKey: ["ai-history"] });
      if (vars.usedVoice || voiceEnabled) {
        speakText(res.answer, res.detectedLanguage ?? language);
      }
    },
    onError: (err: Error) => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Error: ${err.message}` },
      ]);
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => apiRequest("/api/ai/history", { method: "DELETE" }),
    onSuccess: () => {
      stopSpeaking();
      setConversationId(undefined);
      setMessages([]);
      void queryClient.invalidateQueries({ queryKey: ["ai-history"] });
      showToast({ title: "Conversation cleared", variant: "success" });
    },
  });

  const sendMessage = (text: string) => {
    const q = text.trim();
    if (!q || chatMutation.isPending) return;
    setPrompt("");
    setMessages((prev) => [...prev, { role: "user", content: q }]);
    chatMutation.mutate({ text: q, usedVoice: false });
  };

  const suggestions = suggestionsData?.suggestions ?? [];
  const providerLabel = status
    ? `${status.provider.toUpperCase()} (${status.model || "default"}) · ${status.available ? "Ready" : status.reason ?? "Unavailable"}`
    : "Checking AI provider...";

  return (
    <YatraSathiShell
      footerText={`AI Voice & Chat Assistant · Database-Grounded Read-Only · ${providerLabel}`}
    >
      <div className="flex h-[calc(100vh-170px)] flex-col space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#2454D7] px-3 py-1.5 text-white">
          <div className="flex items-center gap-2">
            <Bot size={15} />
            <h2 className="text-xs font-semibold uppercase tracking-widest">
              SUDO Timetable AI Assistant ({status?.provider?.toUpperCase() ?? "AI"})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <select
              aria-label="Voice Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded bg-white/15 px-2 py-0.5 text-[11px] text-white outline-none"
            >
              {VOICE_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="text-black">
                  {l.label}
                </option>
              ))}
            </select>
            <label className="flex cursor-pointer items-center gap-1 rounded bg-white/15 px-2 py-0.5">
              <input
                type="checkbox"
                checked={twoWayLoop}
                onChange={(e) => setTwoWayLoop(e.target.checked)}
                className="accent-white"
              />
              Two-Way Voice
            </label>
            <button
              type="button"
              onClick={() => {
                if (speaking) stopSpeaking();
                setVoiceEnabled((v) => !v);
              }}
              className="flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 hover:bg-white/25"
              title={voiceEnabled ? "Mute voice replies" : "Enable voice replies"}
            >
              {voiceEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}
              {speaking ? "Speaking..." : voiceEnabled ? "Voice On" : "Muted"}
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setConversationId(undefined);
                setMessages([]);
              }}
              className="flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 hover:bg-white/25"
            >
              <Plus size={12} /> New Chat
            </button>
            <button
              type="button"
              onClick={() => clearMutation.mutate()}
              disabled={clearMutation.isPending}
              className="flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 hover:bg-white/25 disabled:opacity-50"
            >
              <Trash2 size={12} /> Clear
            </button>
          </div>
        </div>

        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border border-[#B8C4CC] bg-[#EAF4F6] px-2.5 py-1.5">
            <span className="text-[10px] font-semibold uppercase text-[#555F68]">Suggested:</span>
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                disabled={chatMutation.isPending}
                onClick={() => sendMessage(s)}
                className="rounded border border-[#B8C4CC] bg-white px-2 py-0.5 text-[11px] text-[#2454D7] hover:bg-[#DBEAFE] disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 border border-[#B8C4CC] bg-white p-3">
          {messages.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#555F68]">
              Click <strong>Talk</strong> to speak in English, Hindi, Bengali/Assamese, Tamil, Telugu, or Marathi — or type your question below. Answers are grounded strictly in live MySQL records.
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] rounded px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-[#2454D7] text-white"
                      : "border border-[#D9D9D9] bg-[#F8FAFC] text-[#111827]"
                  }`}
                >
                  {m.content}
                  {m.sources && m.sources.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1 border-t border-[#E2E8F0] pt-1.5">
                      {m.sources.map((src, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded bg-[#EAF4F6] px-1.5 py-0.5 text-[10px] text-[#26394B]"
                        >
                          <Database size={10} /> {src.description}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {listening && (
            <div className="text-xs font-semibold text-red-600">Listening... Speak your question now.</div>
          )}
          {chatMutation.isPending && (
            <div className="text-xs italic text-[#555F68]">Querying database &amp; generating answer...</div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(prompt);
          }}
          className="flex gap-2"
        >
          <button
            type="button"
            onClick={() => {
              if (listening) {
                recognitionRef.current?.stop();
                setListening(false);
              } else {
                startListening();
              }
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white ${
              listening ? "bg-red-600 hover:bg-red-700" : "bg-[#0F766E] hover:bg-[#0D5E58]"
            }`}
            title="Speak to AI Voice Agent"
          >
            {listening ? <MicOff size={14} /> : <Mic size={14} />}
            {listening ? "Stop" : "Talk"}
          </button>
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask about teachers, timetables, absences, free periods, or workloads..."
            className="flex-1 border border-[#B8C4CC] bg-white px-3 py-2 text-xs outline-none focus:border-[#2454D7]"
            disabled={chatMutation.isPending}
          />
          <button
            type="submit"
            disabled={chatMutation.isPending}
            className={`flex items-center gap-1.5 bg-[#2454D7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a3fa0] disabled:opacity-50 ${!prompt.trim() ? "opacity-60" : ""}`}
          >
            <Send size={13} /> Send
          </button>
        </form>
      </div>
    </YatraSathiShell>
  );
}
