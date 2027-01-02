import { useMutation } from "@tanstack/react-query";
import { Loader2, Mic, PhoneOff, Volume2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";

import { useToast } from "@/components/ui/toast";
import { useDeveloperMode } from "@/features/preferences/developer-mode-context";
import { apiRequest } from "@/lib/api";

function pickAudioMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const type of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
}

function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[*_#`~>-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function GlobalVoiceAssistant() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { applyExternalPreferences } = useDeveloperMode();

  const [activeCall, setActiveCall] = useState(false);
  const [phase, setPhase] = useState<"idle" | "listening" | "processing" | "speaking">("idle");
  const [replyBubble, setReplyBubble] = useState<{ transcript: string; answer: string } | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>();

  const activeCallRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const rafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const cleanupAudio = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state === "recording") {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => () => {
    activeCallRef.current = false;
    cleanupAudio();
  }, [cleanupAudio]);

  const startUtteranceRef = useRef<() => void>(() => {});

  const speakAndResume = useCallback((text: string, lang = "en-IN") => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      if (activeCallRef.current) startUtteranceRef.current();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      setPhase("speaking");
      const u = new SpeechSynthesisUtterance(stripMarkdown(text));
      u.lang = lang;
      u.onend = () => {
        if (activeCallRef.current) {
          startUtteranceRef.current();
        } else {
          setPhase("idle");
        }
      };
      u.onerror = () => {
        if (activeCallRef.current) {
          startUtteranceRef.current();
        } else {
          setPhase("idle");
        }
      };
      window.speechSynthesis.speak(u);
    } catch {
      if (activeCallRef.current) startUtteranceRef.current();
    }
  }, []);

  const voiceMutation = useMutation({
    mutationFn: (payload: { audioBase64: string; mimeType: string }) =>
      apiRequest<{
        transcript: string;
        answer: string;
        conversationId: string;
        detectedLanguage?: string;
        appliedPreferences?: Record<string, unknown>;
        navigationTarget?: string;
      }>("/api/ai/voice", {
        method: "POST",
        body: JSON.stringify({
          ...payload,
          conversationId,
          language: "auto",
        }),
      }),
    onSuccess: (res) => {
      setConversationId(res.conversationId);
      setReplyBubble({ transcript: res.transcript, answer: res.answer });
      if (res.appliedPreferences) {
        applyExternalPreferences(res.appliedPreferences);
      }
      if (res.navigationTarget) {
        navigate(res.navigationTarget);
      }
      if (activeCallRef.current) {
        speakAndResume(res.answer, res.detectedLanguage ?? "en-IN");
      } else {
        setPhase("idle");
      }
    },
    onError: (err) => {
      showToast({
        title: "Voice assistant error",
        description: err instanceof Error ? err.message : "Could not process voice command.",
        variant: "warning",
      });
      if (activeCallRef.current) {
        startUtteranceRef.current();
      } else {
        setPhase("idle");
      }
    },
  });

  const startUtterance = useCallback(() => {
    const stream = streamRef.current;
    if (!activeCallRef.current || !stream) return;

    setPhase("listening");
    const mimeType = pickAudioMimeType();
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    recorderRef.current = recorder;
    chunksRef.current = [];

    // Voice Activity Detection (RMS energy + silence timeout)
    const AudioContextCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
    }
    const ctx = new AudioContextCtor();
    audioCtxRef.current = ctx;
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);

    let heardSpeech = false;
    let silenceStart = 0;
    const startedAt = Date.now();

    const monitor = () => {
      if (!activeCallRef.current || recorder.state !== "recording") return;
      analyser.getByteTimeDomainData(data);
      let sumSq = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i]! - 128) / 128;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / data.length);
      const now = Date.now();

      if (rms > 0.025) {
        heardSpeech = true;
        silenceStart = 0;
      } else if (heardSpeech) {
        if (silenceStart === 0) silenceStart = now;
        if (now - silenceStart > 1100) {
          recorder.stop();
          return;
        }
      }

      if (now - startedAt > 12_000) {
        recorder.stop();
        return;
      }
      rafRef.current = requestAnimationFrame(monitor);
    };

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (!activeCallRef.current) {
        setPhase("idle");
        return;
      }
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
      if (!heardSpeech || blob.size < 800) {
        // Silence — keep listening seamlessly
        if (activeCallRef.current) startUtteranceRef.current();
        return;
      }
      setPhase("processing");
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result ?? "");
        const base64 = result.includes(",") ? (result.split(",")[1] ?? "") : result;
        if (base64 && activeCallRef.current) {
          voiceMutation.mutate({ audioBase64: base64, mimeType: blob.type || "audio/webm" });
        } else if (activeCallRef.current) {
          startUtteranceRef.current();
        }
      };
      reader.readAsDataURL(blob);
    };

    recorder.start();
    rafRef.current = requestAnimationFrame(monitor);
  }, [voiceMutation]);

  useEffect(() => {
    startUtteranceRef.current = startUtterance;
  }, [startUtterance]);

  const handleToggle = async () => {
    if (activeCallRef.current) {
      activeCallRef.current = false;
      setActiveCall(false);
      setPhase("idle");
      cleanupAudio();
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      showToast({ title: "Microphone is not supported in this browser", variant: "warning" });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      activeCallRef.current = true;
      setActiveCall(true);
      startUtterance();
    } catch {
      cleanupAudio();
      showToast({ title: "Microphone permission denied", variant: "warning" });
    }
  };

  return (
    <div className="fixed bottom-20 lg:bottom-8 left-3 z-50 flex flex-col items-start gap-2">
      {(replyBubble || activeCall) && (
        <div className="w-72 border border-[#B8C4CC] bg-white p-2.5 text-xs shadow-xl">
          <div className="mb-1 flex items-center justify-between border-b border-[#D9D9D9] pb-1">
            <span className="flex items-center gap-1.5 font-semibold text-[#1E3A5F]">
              <Volume2 size={12} />
              {phase === "listening"
                ? "Listening... (speak anytime)"
                : phase === "processing"
                  ? "Thinking..."
                  : phase === "speaking"
                    ? "Speaking..."
                    : "Gemini Voice Assistant"}
            </span>
            <button
              type="button"
              onClick={() => setReplyBubble(null)}
              className="text-[#555F68] hover:text-[#111827]"
            >
              <X size={12} />
            </button>
          </div>
          {replyBubble && (
            <>
              <p className="mb-1 text-[10px] italic text-[#555F68]">&quot;{replyBubble.transcript}&quot;</p>
              <p className="max-h-36 overflow-y-auto leading-relaxed text-[#111827]">{replyBubble.answer}</p>
            </>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => void handleToggle()}
        title={activeCall ? "Click to end live voice session" : "Start live voice assistant"}
        aria-label="Global Voice Assistant"
        className={`flex h-10 w-10 items-center justify-center rounded-full shadow-lg transition-all ${
          activeCall
            ? phase === "processing"
              ? "bg-amber-500 text-[#111827]"
              : "animate-pulse bg-red-600 text-white"
            : "bg-[#1E3A5F] text-white hover:bg-[#2454D7]"
        }`}
      >
        {phase === "processing" ? (
          <Loader2 size={18} className="animate-spin" />
        ) : activeCall ? (
          <PhoneOff size={18} />
        ) : (
          <Mic size={18} />
        )}
      </button>
    </div>
  );
}
