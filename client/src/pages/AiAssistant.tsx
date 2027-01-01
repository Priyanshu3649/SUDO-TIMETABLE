import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Database, Mic, MicOff, Phone, PhoneOff, Plus, Send, Trash2, Volume2, VolumeX } from "lucide-react";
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

function pickAudioMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const type of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? (result.split(",")[1] ?? "") : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Failed to read recorded audio."));
    reader.readAsDataURL(blob);
  });
}

export function AiAssistantPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [prompt, setPrompt] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [language, setLanguage] = useState<string>("en-IN");
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [inCall, setInCall] = useState<boolean>(false);
  const [speechDetected, setSpeechDetected] = useState<boolean>(false);
  const [listening, setListening] = useState<boolean>(false);
  const [speaking, setSpeaking] = useState<boolean>(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);
  const vadTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const inCallRef = useRef(inCall);
  inCallRef.current = inCall;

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

  const stopRecordingTracks = useCallback(() => {
    if (autoStopTimerRef.current !== null) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (vadTimerRef.current !== null) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setSpeechDetected(false);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      stopRecordingTracks();
      stopSpeaking();
    };
  }, [stopRecordingTracks, stopSpeaking]);

  const speakText = useCallback(
    (text: string, lang: string, onDone?: () => void) => {
      if (!voiceEnabled || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(stripMarkdownForSpeech(text));
      utterance.lang = lang || language;
      utterance.rate = 1.0;
      setSpeaking(true);
      utterance.onend = () => {
        setSpeaking(false);
        if (inCallRef.current && onDone) onDone();
      };
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [voiceEnabled, language],
  );

  const voiceMutation = useMutation({
    mutationFn: ({ audioBase64, mimeType }: { audioBase64: string; mimeType: string }) =>
      apiRequest<{
        transcript: string;
        answer: string;
        conversationId: string;
        provider: string;
        model: string;
        detectedLanguage?: string;
        sources: Array<{ type: string; description: string; count?: number }>;
      }>("/api/ai/voice", {
        method: "POST",
        body: JSON.stringify({
          audioBase64,
          mimeType,
          conversationId,
          language,
        }),
      }),
    onSuccess: (res) => {
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        { role: "user", content: res.transcript },
        { role: "assistant", content: res.answer, sources: res.sources },
      ]);
      void queryClient.invalidateQueries({ queryKey: ["ai-history"] });
      speakText(res.answer, res.detectedLanguage ?? language, () => {
        void startListening();
      });
    },
    onError: (err: Error) => {
      showToast({ title: "Voice processing failed", description: err.message, variant: "error" });
      if (inCallRef.current) {
        window.setTimeout(() => {
          if (inCallRef.current) void startListening();
        }, 600);
      }
    },
  });

  const startListening = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setInCall(false);
      showToast({
        title: "Microphone recording unsupported",
        description: "Your browser does not support audio recording.",
        variant: "warning",
      });
      return;
    }

    stopSpeaking();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      setInCall(false);
      const msg = err instanceof Error ? err.message : "Microphone permission denied or no mic connected.";
      showToast({ title: "Microphone access failed", description: msg, variant: "error" });
      return;
    }

    streamRef.current = stream;
    const mimeType = pickAudioMimeType();
    const chunks: BlobPart[] = [];
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;

    let hasSpoken = false;
    let lastSpeechAt = Date.now();

    // Live Voice Activity Detection (VAD) for hands-free phone-call turn taking
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);

      vadTimerRef.current = window.setInterval(() => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const norm = (data[i]! - 128) / 128;
          sum += norm * norm;
        }
        const rms = Math.sqrt(sum / data.length);
        if (rms > 0.025) {
          if (!hasSpoken) {
            hasSpoken = true;
            setSpeechDetected(true);
          }
          lastSpeechAt = Date.now();
        } else if (inCallRef.current && hasSpoken && Date.now() - lastSpeechAt >= 1100) {
          if (mediaRecorderRef.current?.state === "recording") {
            mediaRecorderRef.current.stop();
          }
        }
      }, 80);
    } catch {
      // Fallback: user clicks Stop & Send manually
    }

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = async () => {
      setListening(false);
      const spoke = hasSpoken;
      stopRecordingTracks();
      const finalType = recorder.mimeType || mimeType || "audio/webm";
      const blob = new Blob(chunks, { type: finalType });
      if ((!spoke && inCallRef.current) || blob.size < 400) {
        if (inCallRef.current) {
          void startListening();
        } else if (blob.size < 400) {
          showToast({ title: "No audio captured", description: "Please speak for at least 1 second.", variant: "warning" });
        }
        return;
      }
      try {
        const audioBase64 = await blobToBase64(blob);
        voiceMutation.mutate({ audioBase64, mimeType: finalType });
      } catch (err) {
        showToast({
          title: "Audio encoding error",
          description: err instanceof Error ? err.message : "Could not encode audio.",
          variant: "error",
        });
      }
    };

    recorder.start();
    setListening(true);
    autoStopTimerRef.current = window.setTimeout(() => {
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    }, 15_000);
  }, [showToast, stopRecordingTracks, stopSpeaking, voiceMutation]);

  const stopListening = useCallback(() => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    } else {
      setListening(false);
      stopRecordingTracks();
    }
  }, [stopRecordingTracks]);

  const chatMutation = useMutation({
    mutationFn: ({ text }: { text: string }) =>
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
          voiceMode: voiceEnabled,
        }),
      }),
    onSuccess: (res) => {
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.answer, sources: res.sources },
      ]);
      void queryClient.invalidateQueries({ queryKey: ["ai-history"] });
      if (voiceEnabled) {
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
    if (!q || chatMutation.isPending || voiceMutation.isPending) return;
    setPrompt("");
    setMessages((prev) => [...prev, { role: "user", content: q }]);
    chatMutation.mutate({ text: q });
  };

  const busy = chatMutation.isPending || voiceMutation.isPending;
  const suggestions = suggestionsData?.suggestions ?? [];
  const providerLabel = status
    ? `${status.provider.toUpperCase()} (${status.model || "default"}) · ${status.available ? "Ready" : status.reason ?? "Unavailable"}`
    : "Checking AI provider...";

  return (
    <YatraSathiShell
      footerText={`AI Voice & Chat Assistant · Cross-Browser Audio · ${providerLabel}`}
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
            <button
              type="button"
              onClick={() => {
                if (inCall) {
                  setInCall(false);
                  stopListening();
                  stopSpeaking();
                } else {
                  setVoiceEnabled(true);
                  setInCall(true);
                  void startListening();
                }
              }}
              className={`flex items-center gap-1 rounded px-2.5 py-0.5 font-semibold ${
                inCall ? "bg-red-600 text-white hover:bg-red-700" : "bg-emerald-600 text-white hover:bg-emerald-700"
              }`}
              title="Hands-free real-time phone-call mode with automatic speech detection"
            >
              {inCall ? <PhoneOff size={12} /> : <Phone size={12} />}
              {inCall ? "End Call" : "Start Call"}
            </button>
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
                disabled={busy}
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
              Click <strong>Talk</strong> in any browser (Chrome, Safari, Firefox, Edge), speak your question, then click <strong>Stop &amp; Send</strong>. Answers are grounded strictly in live MySQL records.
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
            <div className="text-xs font-semibold text-red-600">
              {inCall
                ? speechDetected
                  ? "In Call · Hearing you... (pause 1s to auto-send)"
                  : "In Call · Listening... Speak naturally whenever ready."
                : "Recording... Speak your question, then click \"Stop & Send\"."}
            </div>
          )}
          {busy && (
            <div className="text-xs italic text-[#555F68]">Processing &amp; querying database...</div>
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
            disabled={busy}
            onClick={() => {
              if (listening) {
                stopListening();
              } else {
                void startListening();
              }
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
              listening ? "bg-red-600 hover:bg-red-700" : "bg-[#0F766E] hover:bg-[#0D5E58]"
            }`}
            title="Speak to AI Voice Agent"
          >
            {listening ? <MicOff size={14} /> : <Mic size={14} />}
            {listening ? "Stop & Send" : "Talk"}
          </button>
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask about teachers, timetables, absences, free periods, or workloads..."
            className="flex-1 border border-[#B8C4CC] bg-white px-3 py-2 text-xs outline-none focus:border-[#2454D7]"
            disabled={busy}
          />
          <button
            type="submit"
            disabled={busy}
            className={`flex items-center gap-1.5 bg-[#2454D7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a3fa0] disabled:opacity-50 ${!prompt.trim() ? "opacity-60" : ""}`}
          >
            <Send size={13} /> Send
          </button>
        </form>
      </div>
    </YatraSathiShell>
  );
}
