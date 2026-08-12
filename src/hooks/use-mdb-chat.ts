import { useState, useRef, useTransition, useEffect } from "react";
import type { Chat, ChatMode, User } from "@/lib/types";

interface SpeechRecognitionResultLike {
  readonly transcript?: string;
}

interface SpeechRecognitionEventLike {
  readonly results?: ArrayLike<ArrayLike<SpeechRecognitionResultLike>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type WindowWithSpeechRecognition = Window &
  typeof globalThis & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "MDB could not complete that action.";
}

function isAbortError(error: unknown): error is { name: "AbortError" } {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}

export function useMdbChat({
  user,
  initialChats,
  selectedChatId,
  aiConfigured,
  onStateUpdate,
}: {
  user: User;
  initialChats: Chat[];
  selectedChatId: string | "new";
  aiConfigured: boolean;
  onStateUpdate: (payload: { chat?: Chat; user?: User }) => void;
}) {
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<ChatMode>("general");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [typingState, setTypingState] = useState<{
    chatId: string;
    messageId: string;
    fullContent: string;
    visibleLength: number;
  } | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const draftRef = useRef(draft);

  const selectedChat =
    selectedChatId === "new"
      ? null
      : initialChats.find((c) => c.id === selectedChatId) ?? null;

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    if (feedback || error) {
      const timer = setTimeout(() => {
        setFeedback(null);
        setError(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [feedback, error]);

  useEffect(() => {
    if (!typingState?.messageId) return;

    const interval = window.setInterval(() => {
      setTypingState((current) => {
        if (!current) return null;

        const step = Math.max(3, Math.ceil(current.fullContent.length / 42));
        const nextVisibleLength = Math.min(current.fullContent.length, current.visibleLength + step);

        if (nextVisibleLength >= current.fullContent.length) return null;

        return { ...current, visibleLength: nextVisibleLength };
      });
    }, 24);

    return () => window.clearInterval(interval);
  }, [typingState?.messageId]);

  function speakMessage(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setError("Voice playback is not available.");
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = navigator.language || "en-US";
    utterance.rate = 0.98;
    window.speechSynthesis.speak(utterance);
  }

  async function sendChatStream(body: Record<string, unknown>, onChunk: (t: string) => void) {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: abortControllerRef.current?.signal,
    });

    if (!response.ok || !response.body) throw new Error("MDB could not complete that action.");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalPayload = {} as { chat?: Chat; user?: User };

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          if (!frame.trim()) continue;

          const eventLine = frame.split("\n").find((l) => l.startsWith("event: "));
          const dataLine = frame.split("\n").find((l) => l.startsWith("data: "));
          if (!eventLine || !dataLine) continue;

          const eventName = eventLine.replace("event: ", "").trim();
          const data = JSON.parse(dataLine.replace("data: ", ""));

          if (eventName === "chunk") onChunk(data.text);
          else if (eventName === "done") finalPayload = { chat: data.chat, user: data.user };
          else if (eventName === "error") throw new Error(data.error ?? "Error.");
        }
      }
    } finally {
      reader.releaseLock();
    }

    onStateUpdate(finalPayload);
    return finalPayload;
  }

  function sendMessage(messageOverride?: string, origin: "typed" | "voice" = "typed") {
    const message = (messageOverride ?? draft).trim();
    if (!message) return setError("Type or speak something first.");

    if (abortControllerRef.current) abortControllerRef.current.abort();
    abortControllerRef.current = new AbortController();

    setTypingState(null);
    setError(null);
    setFeedback(origin === "voice" ? "Voice captured. Sending..." : `${user.aiName} is thinking...`);

    startTransition(async () => {
      try {
        const payload = await sendChatStream(
          { action: "send", chatId: selectedChat?.id ?? null, message, mode },
          () => {},
        );

        setFeedback(aiConfigured ? "Replied and saved." : "Preview reply saved.");
        setDraft("");
        draftRef.current = "";

        const latestMsg = payload.chat?.messages.at(-1);
        if (latestMsg) {
          setTypingState({
            chatId: payload.chat!.id,
            messageId: latestMsg.id,
            fullContent: latestMsg.content,
            visibleLength: Math.min(10, latestMsg.content.length),
          });

          if (autoSpeak) speakMessage(latestMsg.content);
        }
      } catch (err: unknown) {
        if (!isAbortError(err)) setError(getErrorMessage(err));
      } finally {
        abortControllerRef.current = null;
      }
    });
  }

  function startVoiceCapture() {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const speechWindow = window as WindowWithSpeechRecognition;
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Recognition) return setError("Voice input is not available.");

    setError(null);
    setFeedback(`Listening...`);

    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        const nextMessage = draftRef.current ? `${draftRef.current} ${transcript}` : transcript;
        setDraft(nextMessage);
        draftRef.current = nextMessage;
        setFeedback("Voice captured.");
      }
    };
    recognition.onerror = () => {
      setError("Could not capture voice.");
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }

  return {
    draft,
    setDraft,
    mode,
    setMode,
    isPending,
    feedback,
    error,
    typingState,
    isListening,
    autoSpeak,
    setAutoSpeak,
    sendMessage,
    startVoiceCapture,
    speakMessage,
    setError,
    setFeedback,
  };
}
