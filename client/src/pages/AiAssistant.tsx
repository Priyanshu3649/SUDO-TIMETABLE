import { Bot, Send } from "lucide-react";
import { useState } from "react";
import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { readStoredAuthSession } from "@/features/auth/auth-storage";
import { readActiveSchoolId } from "@/features/schools/school-storage";
import { createApiUrl } from "@/lib/api";

interface Message { role: "user" | "ai"; text: string; }

type StreamEvent =
  | { type: "delta"; text: string }
  | { type: "error"; message: string }
  | { type: "done"; available: boolean; model: string; source: string };

export function AiAssistantPage() {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    { role: "ai", text: "Hello! I'm your AI scheduling assistant powered by Ollama (self-hosted). I can help you understand timetable conflicts, suggest substitutes, summarize teacher workloads, and answer questions about your school's schedule. What would you like to know?" }
  ]);
  const [loading, setLoading] = useState(false);

  const appendToAnswer = (text: string) => {
    setMessages(prev => {
      const next = [...prev];
      const last = next[next.length - 1];
      if (last?.role === "ai") {
        next[next.length - 1] = { ...last, text: last.text + text };
      }
      return next;
    });
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = prompt.trim();
    if (!q) return;
    setPrompt("");
    setMessages(prev => [...prev, { role: "user", text: q }, { role: "ai", text: "" }]);
    setLoading(true);

    const accessToken = readStoredAuthSession()?.accessToken;
    const activeSchoolId = readActiveSchoolId();

    try {
      const response = await fetch(createApiUrl("/api/ai/ask"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          ...(activeSchoolId ? { "X-School-Id": activeSchoolId } : {}),
        },
        body: JSON.stringify({ prompt: q }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`AI gateway returned HTTP ${response.status}.`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let received = false;

      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let separator = buffer.indexOf("\n\n");
        while (separator >= 0) {
          const rawEvent = buffer.slice(0, separator);
          buffer = buffer.slice(separator + 2);
          separator = buffer.indexOf("\n\n");

          const dataLine = rawEvent.split("\n").find(line => line.startsWith("data:"));
          if (!dataLine) continue;

          const event = JSON.parse(dataLine.slice(5).trim()) as StreamEvent;
          if (event.type === "delta") {
            received = true;
            appendToAnswer(event.text);
          } else if (event.type === "error") {
            appendToAnswer(`${received ? "\n\n" : ""}Error: ${event.message}`);
          }
        }
      }

      if (!received) {
        appendToAnswer("(The model returned an empty response.)");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to reach AI gateway. Ensure Ollama is running locally.";
      appendToAnswer(`Error: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <YatraSathiShell
      appName="AI Assistant"
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Timetable", href: "/schedule" },
        { label: "AI Assistant", href: "/ai", active: true },
        { label: "Analytics", href: "/analytics" },
      ]}
      footerText="AI Gateway: Self-Hosted Ollama · Read-Only · No External API Charges"
    >
      <div className="flex flex-col h-[calc(100vh-180px)] space-y-2">
        <div className="bg-[#2454D7] px-3 py-1.5 flex items-center gap-2">
          <Bot size={14} className="text-white" />
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white">AI Scheduling Assistant (Ollama / Qwen3-8B)</h2>
        </div>

        <div className="flex-1 overflow-y-auto border border-[#B8C4CC] bg-white p-3 space-y-3 min-h-0">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] rounded px-3 py-2 text-sm ${
                m.role === "user"
                  ? "bg-[#2454D7] text-white"
                  : "bg-[#EAF4F6] border border-[#B8C4CC] text-[#111827]"
              }`}>
                {m.role === "ai" && <span className="block text-[10px] font-semibold text-[#2454D7] mb-1">AI Assistant</span>}
                {m.text
                  ? <span className="whitespace-pre-wrap">{m.text}</span>
                  : <span className="text-[#555F68] animate-pulse">Thinking…</span>}
              </div>
            </div>
          ))}
        </div>

        <div className="border border-[#B8C4CC] bg-[#F8F7C9]">
          <form onSubmit={handleAsk} className="flex gap-2 p-2">
            <input
              className="flex-1 border border-[#B8C4CC] bg-white px-3 py-1.5 text-sm focus:outline-none focus:border-[#2454D7]"
              disabled={loading}
              placeholder="Ask about timetable conflicts, teacher workload, substitution suggestions…"
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
            />
            <button
              className="flex items-center gap-1.5 bg-[#2454D7] text-white px-3 py-1.5 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50"
              disabled={loading || !prompt.trim()}
              type="submit"
            >
              <Send size={13} /> Ask
            </button>
          </form>
          <div className="px-3 pb-2 flex flex-wrap gap-1.5">
            {["Show teacher workload summary", "Find available substitutes for today", "Which classes have heavy Wednesdays?", "Explain timetable conflicts"].map(q => (
              <button key={q} className="text-[10px] border border-[#B8C4CC] px-2 py-0.5 hover:bg-[#C9DFEF] text-[#555F68]" onClick={() => setPrompt(q)} type="button">{q}</button>
            ))}
          </div>
        </div>
      </div>
    </YatraSathiShell>
  );
}
