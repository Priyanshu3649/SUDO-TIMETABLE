import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Database, Plus, Send, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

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

export function AiAssistantPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [prompt, setPrompt] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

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

  const chatMutation = useMutation({
    mutationFn: (text: string) =>
      apiRequest<{
        answer: string;
        conversationId: string;
        provider: string;
        model: string;
        sources: Array<{ type: string; description: string; count?: number }>;
      }>("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({ message: text, conversationId }),
      }),
    onSuccess: (res) => {
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.answer, sources: res.sources },
      ]);
      void queryClient.invalidateQueries({ queryKey: ["ai-history"] });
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
    chatMutation.mutate(q);
  };

  const suggestions = suggestionsData?.suggestions ?? [];
  const providerLabel = status
    ? `${status.provider.toUpperCase()} (${status.model || "default"}) · ${status.available ? "Ready" : status.reason ?? "Unavailable"}`
    : "Checking AI provider...";

  return (
    <YatraSathiShell
      footerText={`AI Assistant · Database-Grounded Read-Only · ${providerLabel}`}
    >
      <div className="flex h-[calc(100vh-170px)] flex-col space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#2454D7] px-3 py-1.5 text-white">
          <div className="flex items-center gap-2">
            <Bot size={15} />
            <h2 className="text-xs font-semibold uppercase tracking-widest">
              SUDO Timetable AI Assistant ({status?.provider?.toUpperCase() ?? "AI"})
            </h2>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => {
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
              Ask any question about your school&apos;s teachers, classes, timetables, absences, workloads, or requests. Answers are grounded strictly in live MySQL records.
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
