"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  History,
  LogOut,
  MessageCirclePlus,
  Mic,
  PencilLine,
  RefreshCcw,
  Save,
  Search,
  Share2,
  UserRound,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";

import { chatCategoryOptions, chatModeOptions, isChatMode } from "@/lib/mdb";
import { createBrowserSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import type { Chat, ChatCategory, ChatMode, MessageFeedback, User } from "@/lib/types";
import { cn, formatTimestamp, getInitials } from "@/lib/utils";

type SelectableChatId = string | "new";
type CategoryFilter = "all" | ChatCategory;

interface WorkspaceProps {
  user: User;
  initialChats: Chat[];
  initialSelectedChatId?: string;
  initialPrompt?: string;
  aiConfigured: boolean;
}

interface ChatResponsePayload {
  chat?: Chat;
  user?: User;
  error?: string;
}

interface SystemStatusPayload {
  ai?: {
    configured: boolean;
  };
  auth?: {
    supabaseConfigured: boolean;
  };
  storage?: {
    mode: "local" | "supabase";
    supabaseUrlConfigured: boolean;
    serviceRoleConfigured: boolean;
    storageToggleEnabled: boolean;
  };
  error?: string;
}

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

declare global {
  interface Window {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  }
}

function sortChats(chats: Chat[]) {
  return [...chats].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
}

export function Workspace({
  user,
  initialChats,
  initialSelectedChatId,
  initialPrompt,
  aiConfigured,
}: WorkspaceProps) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState(user);
  const [chats, setChats] = useState(sortChats(initialChats));
  const [selectedChatId, setSelectedChatId] = useState<SelectableChatId>(() => {
    if (initialSelectedChatId && initialChats.some((chat) => chat.id === initialSelectedChatId)) {
      return initialSelectedChatId;
    }

    return initialChats[0]?.id ?? "new";
  });
  const [mode, setMode] = useState<ChatMode>("general");
  const [category, setCategory] = useState<ChatCategory>("general");
  const [draft, setDraft] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyQuery, setHistoryQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState("");
  const [profileNameDraft, setProfileNameDraft] = useState(user.name);
  const [profileAiNameDraft, setProfileAiNameDraft] = useState(user.aiName);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [systemStatus, setSystemStatus] = useState<SystemStatusPayload | null>(null);
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [isPending, startTransition] = useTransition();
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const draftRef = useRef("");
  const seededPromptRef = useRef(false);

  const deferredHistoryQuery = useDeferredValue(historyQuery);
  const selectedChat =
    selectedChatId === "new" ? null : chats.find((chat) => chat.id === selectedChatId) ?? null;
  const latestAssistant =
    selectedChat?.messages.at(-1)?.role === "assistant" ? selectedChat.messages.at(-1) ?? null : null;
  const firstName = currentUser.name.split(" ")[0] ?? currentUser.name;
  const chatCount = chats.length;
  const lastActiveLabel = formatTimestamp(currentUser.lastSeenAt);

  useEffect(() => {
    if (selectedChat && isChatMode(selectedChat.mode)) {
      setMode(selectedChat.mode);
      setCategory(selectedChat.category);
      return;
    }

    if (!selectedChat) {
      setCategory("general");
    }
  }, [selectedChat]);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    setProfileNameDraft(currentUser.name);
    setProfileAiNameDraft(currentUser.aiName);
  }, [currentUser.name, currentUser.aiName]);

  useEffect(() => {
    if (seededPromptRef.current || !initialPrompt?.trim()) {
      return;
    }

    seededPromptRef.current = true;
    resetAlerts();
    setSelectedChatId("new");
    setDraft(initialPrompt.trim());
    setFeedback("Your saved prompt is ready.");
  }, [initialPrompt]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!isProfileOpen) {
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch("/api/system/status");
        const payload = (await response.json()) as SystemStatusPayload;

        if (!response.ok) {
          throw new Error(payload.error ?? "MDB could not load system status.");
        }

        if (!cancelled) {
          setSystemStatus(payload);
        }
      } catch {
        if (!cancelled) {
          setSystemStatus(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isProfileOpen]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      setAvailableVoices(voices);
      if (!selectedVoiceUri && voices.length) {
        const preferredVoice =
          voices.find((voice) => voice.lang.toLowerCase().startsWith((navigator.language || "en").toLowerCase())) ??
          voices[0];
        setSelectedVoiceUri(preferredVoice.voiceURI);
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, [selectedVoiceUri]);

  const filteredChats = useMemo(
    () =>
      chats.filter((chat) => {
        if (categoryFilter !== "all" && chat.category !== categoryFilter) {
          return false;
        }

        if (!deferredHistoryQuery.trim()) {
          return true;
        }

        const haystack = `${chat.title} ${chat.messages.at(-1)?.content ?? ""}`.toLowerCase();
        return haystack.includes(deferredHistoryQuery.trim().toLowerCase());
      }),
    [categoryFilter, chats, deferredHistoryQuery],
  );

  function resetAlerts() {
    setError(null);
    setFeedback(null);
  }

  function speakMessage(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setError("Voice playback is not available in this browser.");
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const selectedVoice = availableVoices.find((voice) => voice.voiceURI === selectedVoiceUri) ?? null;
    utterance.lang = selectedVoice?.lang || navigator.language || "en-US";
    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }
    utterance.rate = 0.98;
    window.speechSynthesis.speak(utterance);
  }

  function applyApiState(payload: ChatResponsePayload) {
    if (payload.user) {
      setCurrentUser(payload.user);
    }

    if (payload.chat) {
      setChats((currentChats) =>
        sortChats([payload.chat!, ...currentChats.filter((chat) => chat.id !== payload.chat!.id)]),
      );
      setSelectedChatId(payload.chat.id);
    }
  }

  async function sendChatAction(body: Record<string, unknown>, successMessage: string) {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const payload = (await response.json()) as ChatResponsePayload;

    if (!response.ok) {
      throw new Error(payload.error ?? "MDB could not complete that action.");
    }

    applyApiState(payload);
    setFeedback(successMessage);
    return payload;
  }

  function createFreshChat(nextMode?: ChatMode) {
    resetAlerts();
    setSelectedChatId("new");
    setDraft("");
    setMode(nextMode ?? "general");
    setCategory(categoryFilter === "all" ? "general" : categoryFilter);
  }

  const categoryLabel = chatCategoryOptions.find((option) => option.value === category)?.label ?? "General";
  const modeLabel = chatModeOptions.find((option) => option.value === mode)?.label ?? "General";

  function updateLocalChat(chatId: string, updater: (chat: Chat) => Chat) {
    setChats((currentChats) => sortChats(currentChats.map((chat) => (chat.id === chatId ? updater(chat) : chat))));
  }

  function syncChatPreferences(nextValues: { mode?: ChatMode; category?: ChatCategory }) {
    if (!selectedChat) {
      return;
    }

    updateLocalChat(selectedChat.id, (chat) => ({
      ...chat,
      mode: nextValues.mode ?? chat.mode,
      category: nextValues.category ?? chat.category,
      updatedAt: new Date().toISOString(),
    }));

    startTransition(async () => {
      try {
        const response = await fetch(`/api/chats/${selectedChat.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(nextValues),
        });
        const payload = (await response.json()) as ChatResponsePayload;

        if (!response.ok || !payload.chat) {
          throw new Error(payload.error ?? "MDB could not update that chat.");
        }

        applyApiState(payload);
      } catch (preferenceError) {
        setError(preferenceError instanceof Error ? preferenceError.message : "MDB could not update that chat.");
      }
    });
  }

  function saveChatTitle() {
    const nextTitle = renameDraft.trim();

    if (!selectedChat) {
      return;
    }

    if (!nextTitle) {
      setError("Add a chat title first.");
      return;
    }

    updateLocalChat(selectedChat.id, (chat) => ({
      ...chat,
      title: nextTitle,
      updatedAt: new Date().toISOString(),
    }));

    startTransition(async () => {
      try {
        const response = await fetch(`/api/chats/${selectedChat.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: nextTitle }),
        });
        const payload = (await response.json()) as ChatResponsePayload;

        if (!response.ok || !payload.chat) {
          throw new Error(payload.error ?? "MDB could not rename that chat.");
        }

        applyApiState(payload);
        setIsRenameOpen(false);
        setFeedback("Chat renamed.");
      } catch (renameError) {
        setError(renameError instanceof Error ? renameError.message : "MDB could not rename that chat.");
      }
    });
  }

  function exportChats() {
    startTransition(async () => {
      try {
        const response = await fetch("/api/chats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "export" }),
        });

        if (!response.ok) {
          const payload = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(payload.error ?? "MDB could not export your chats.");
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `mdb-chats-${currentUser.id}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        setFeedback("Chat export downloaded.");
      } catch (exportError) {
        setError(exportError instanceof Error ? exportError.message : "MDB could not export your chats.");
      }
    });
  }

  function startVoiceCapture() {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Recognition =
      typeof window !== "undefined" ? window.SpeechRecognition ?? window.webkitSpeechRecognition : undefined;

    if (!Recognition) {
      setError("Voice input is not available in this browser yet.");
      return;
    }

    setError(null);
    setFeedback(`Listening for ${currentUser.aiName}...`);
    const shouldAutoSend = !draftRef.current.trim();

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

        if (shouldAutoSend) {
          sendMessage(nextMessage, "voice");
          return;
        }

        setFeedback("Voice captured.");
      }
    };
    recognition.onerror = () => {
      setError(`${currentUser.aiName} could not capture your voice clearly. Please try again.`);
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
    };
    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }

  function saveProfile() {
    const nextUserName = profileNameDraft.trim();
    const nextAiName = profileAiNameDraft.trim();

    if (!nextUserName) {
      setError("Add your name first.");
      return;
    }

    if (!nextAiName) {
      setError("Give your AI a name first.");
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: nextUserName, aiName: nextAiName }),
        });
        const payload = (await response.json()) as { user?: User; error?: string };

        if (!response.ok || !payload.user) {
          throw new Error(payload.error ?? "MDB could not save your profile.");
        }

        setCurrentUser(payload.user);
        setIsProfileOpen(false);
        setFeedback("Profile updated.");
      } catch (saveError) {
        setError(saveError instanceof Error ? saveError.message : "Saving your profile failed.");
      }
    });
  }

  function sendMessage(messageOverride?: string, origin: "typed" | "voice" = "typed") {
    const message = (messageOverride ?? draft).trim();

    if (!message) {
      setError(`Type or speak something first so ${currentUser.aiName} has context.`);
      return;
    }

    setError(null);
    setFeedback(origin === "voice" ? "Voice captured. Sending..." : `${currentUser.aiName} is thinking...`);
    const startedAt = new Date().toISOString();
    const draftChatId = selectedChat?.id ?? `draft-${Date.now()}`;
    const optimisticUserMessage = {
      id: `temp-user-${Date.now()}`,
      role: "user" as const,
      content: message,
      createdAt: startedAt,
    };
    const optimisticAssistantMessage = {
      id: `temp-assistant-${Date.now()}`,
      role: "assistant" as const,
      content: "",
      createdAt: startedAt,
      feedback: null,
    };

    const optimisticChat: Chat = selectedChat
      ? {
          ...selectedChat,
          category,
          mode,
          updatedAt: startedAt,
          messages: [...selectedChat.messages, optimisticUserMessage, optimisticAssistantMessage],
        }
      : {
          id: draftChatId,
          userId: currentUser.id,
          title: message.length > 54 ? `${message.slice(0, 51)}...` : message,
          category,
          mode,
          createdAt: startedAt,
          updatedAt: startedAt,
          shareId: null,
          detectedMood: null,
          messages: [optimisticUserMessage, optimisticAssistantMessage],
        };

    setIsStreaming(true);
    setDraft("");
    draftRef.current = "";
    setChats((currentChats) =>
      sortChats([optimisticChat, ...currentChats.filter((chat) => chat.id !== optimisticChat.id)]),
    );
    setSelectedChatId(optimisticChat.id);

    void (async () => {
      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "send", chatId: selectedChat?.id ?? null, message, mode, category }),
        });

        if (!response.ok || !response.body) {
          const payload = (await response.json().catch(() => ({}))) as ChatResponsePayload;
          throw new Error(payload.error ?? "MDB could not complete that action.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let finalPayload: ChatResponsePayload | null = null;

        while (true) {
          const { value, done } = await reader.read();

          if (done) {
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const lines = frame.split("\n");
            const event = lines.find((line) => line.startsWith("event:"))?.slice(6).trim();
            const dataLine = lines.find((line) => line.startsWith("data:"))?.slice(5).trim();

            if (!event || !dataLine) {
              continue;
            }

            const payload = JSON.parse(dataLine) as ChatResponsePayload & { text?: string };

            if (event === "chunk" && payload.text) {
              setChats((currentChats) =>
                sortChats(
                  currentChats.map((chat) =>
                    chat.id !== optimisticChat.id
                      ? chat
                      : {
                          ...chat,
                          updatedAt: new Date().toISOString(),
                          messages: chat.messages.map((chatMessage) =>
                            chatMessage.id === optimisticAssistantMessage.id
                              ? { ...chatMessage, content: `${chatMessage.content}${payload.text}` }
                              : chatMessage,
                          ),
                        },
                  ),
                ),
              );
            }

            if (event === "done") {
              finalPayload = payload;
            }

            if (event === "error") {
              throw new Error(payload.error ?? "MDB could not answer right now.");
            }
          }
        }

        if (!finalPayload) {
          throw new Error("MDB stopped before the reply was fully saved.");
        }

        applyApiState(finalPayload);
        setFeedback(
          aiConfigured
            ? `${currentUser.aiName} replied and saved the conversation.`
            : `${currentUser.aiName} replied and saved the preview conversation.`,
        );

        const latestReply = finalPayload.chat?.messages.at(-1);
        if (autoSpeak && latestReply?.role === "assistant") {
          speakMessage(latestReply.content);
        }
      } catch (sendError) {
        setChats((currentChats) => currentChats.filter((chat) => chat.id !== optimisticChat.id));
        setSelectedChatId(selectedChat?.id ?? "new");
        setError(sendError instanceof Error ? sendError.message : "Something went wrong while chatting.");
        setFeedback(null);
      } finally {
        setIsStreaming(false);
      }
    })();
  }

  function runAssistantAction(action: "regenerate" | "shorter" | "detailed") {
    if (!selectedChat) {
      return;
    }

    startTransition(async () => {
      try {
        await sendChatAction(
          { action, chatId: selectedChat.id, mode, category },
          action === "regenerate"
            ? `${currentUser.aiName} gave you a fresh version.`
            : action === "shorter"
              ? "Reply shortened."
              : "Reply expanded with more detail.",
        );
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : "MDB could not update that reply.");
      }
    });
  }

  function setAssistantFeedback(messageId: string, nextFeedback: MessageFeedback | null) {
    if (!selectedChat) {
      return;
    }

    startTransition(async () => {
      try {
        await sendChatAction(
          { action: "feedback", chatId: selectedChat.id, messageId, feedback: nextFeedback },
          nextFeedback === "up"
            ? "Positive feedback saved."
            : nextFeedback === "down"
              ? "Feedback saved."
              : "Feedback cleared.",
        );
      } catch (feedbackError) {
        setError(feedbackError instanceof Error ? feedbackError.message : "MDB could not save that feedback.");
      }
    });
  }

  function shareCurrentChat() {
    if (!selectedChat) {
      setError("Start a conversation first, then share it.");
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch("/api/chat/share", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chatId: selectedChat.id }),
        });
        const payload = (await response.json()) as { shareUrl?: string; shareId?: string; error?: string };

        if (!response.ok || !payload.shareUrl || !payload.shareId) {
          throw new Error(payload.error ?? "MDB could not create a share link.");
        }

        if (navigator.share) {
          await navigator.share({
            title: selectedChat.title,
            text: `Shared from ${currentUser.aiName}`,
            url: payload.shareUrl,
          });
          setFeedback("Share sheet opened.");
        } else if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(payload.shareUrl);
          setFeedback("Share link copied.");
        } else {
          setFeedback(`Share link ready: ${payload.shareUrl}`);
        }

        setChats((currentChats) =>
          sortChats(
            currentChats.map((chat) =>
              chat.id === selectedChat.id ? { ...chat, shareId: payload.shareId ?? chat.shareId } : chat,
            ),
          ),
        );
      } catch (shareError) {
        setError(shareError instanceof Error ? shareError.message : "Sharing failed.");
      }
    });
  }

  function deleteCurrentChat() {
    if (!selectedChat) {
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch(`/api/chats/${selectedChat.id}`, { method: "DELETE" });
        const payload = (await response.json()) as { error?: string };

        if (!response.ok) {
          throw new Error(payload.error ?? "MDB could not delete the chat.");
        }

        const nextChats = chats.filter((chat) => chat.id !== selectedChat.id);
        setChats(nextChats);
        setSelectedChatId(nextChats[0]?.id ?? "new");
        setFeedback("Chat removed.");
      } catch (deleteError) {
        setError(deleteError instanceof Error ? deleteError.message : "Delete failed.");
      }
    });
  }

  function logout() {
    startTransition(async () => {
      try {
        if (isSupabaseConfigured()) {
          const supabase = createBrowserSupabaseClient();
          await supabase.auth.signOut();
        }

        const response = await fetch("/api/auth/logout", { method: "POST" });
        if (!response.ok) {
          throw new Error("MDB could not sign you out.");
        }
        router.push("/");
        router.refresh();
      } catch (logoutError) {
        setError(logoutError instanceof Error ? logoutError.message : "Logout failed.");
      }
    });
  }

  return (
    <main className="relative h-[100dvh] overflow-hidden px-2 pb-2 pt-4 sm:px-4 sm:pb-4 sm:pt-5">
      <div className="orb orb-a left-[-5rem] top-[-2rem] h-40 w-40 opacity-60" />
      <div className="orb orb-b bottom-[-3rem] right-[-2rem] h-44 w-44 opacity-55" />

      <div className="grid h-full w-full min-h-0 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="workspace-sidebar panel hidden min-h-0 flex-col overflow-hidden p-3 lg:flex">
          <div className="flex items-center justify-between gap-3 px-2 pb-2 pt-1">
            <div className="flex min-w-0 items-center gap-3">
              <div className="brand-badge flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-medium">
                M
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold tracking-[0.14em] text-main">MDB</p>
                <p className="truncate text-xs text-soft">{firstName}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsProfileOpen(true)}
              className="brand-badge flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-medium"
              aria-label="Open profile"
            >
              {getInitials(currentUser.name)}
            </button>
          </div>

          <div className="px-2">
            <button type="button" onClick={() => createFreshChat()} className="button-primary w-full justify-start">
              <MessageCirclePlus className="h-4 w-4" />
              New chat
            </button>
          </div>

          <div className="mt-3 flex min-h-0 flex-1 flex-col">
            <div className="px-2">
              <div className="workspace-search surface-soft px-3 py-2.5">
                <label className="flex items-center gap-3">
                  <Search className="h-4 w-4 text-soft" />
                  <input
                    value={historyQuery}
                    onChange={(event) => setHistoryQuery(event.target.value)}
                    placeholder="Search chats"
                    className="ghost-input w-full bg-transparent text-sm"
                  />
                </label>
              </div>
            </div>

            <div className="px-2 pb-1 pt-3">
              <label className="surface-soft flex items-center gap-3 px-3 py-2.5 text-sm text-main">
                <span className="shrink-0 text-soft">Filter</span>
                <select
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value as CategoryFilter)}
                  className="ghost-input w-full bg-transparent text-sm"
                >
                  <option value="all">All chats</option>
                  {chatCategoryOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <p className="px-3 pb-2 pt-3 text-[11px] uppercase tracking-[0.2em] text-soft">Recent</p>

            <div className="sidebar-scroll min-h-0 flex-1 overflow-y-auto px-2">
              <div className="space-y-1.5">
                {filteredChats.length ? (
                  filteredChats.map((chat) => (
                    <button
                      key={chat.id}
                      type="button"
                      onClick={() => {
                        resetAlerts();
                        setSelectedChatId(chat.id);
                      }}
                      className={cn(
                        "workspace-rail-item w-full rounded-2xl px-3 py-2.5 text-left transition",
                        selectedChatId === chat.id ? "workspace-rail-item-active" : "",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="line-clamp-1 text-sm font-medium text-main">{chat.title}</p>
                        <span className="shrink-0 text-[11px] text-soft">{formatTimestamp(chat.updatedAt)}</span>
                      </div>
                      <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-soft">{chat.category}</p>
                      <p className="mt-1 line-clamp-1 text-[0.83rem] text-muted">{chat.messages.at(-1)?.content ?? "No messages yet"}</p>
                    </button>
                  ))
                ) : (
                  <div className="px-3 py-4 text-sm text-muted">No matching chats.</div>
                )}
              </div>
            </div>
          </div>

          <div className="quiet-line mt-3 space-y-2 px-2 pt-3">
            <div className="workspace-account flex items-center justify-between px-2 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-main">{currentUser.email}</p>
                <p className="mt-1 text-xs text-soft">Last active {lastActiveLabel}</p>
              </div>
            </div>

            <button type="button" onClick={() => setIsProfileOpen(true)} className="button-secondary w-full justify-start">
              <UserRound className="h-4 w-4" />
              Profile
            </button>
            <Link href="/history" className="button-secondary w-full justify-start">
              <History className="h-4 w-4" />
              History
            </Link>
            <button type="button" onClick={logout} className="button-secondary w-full justify-start">
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>

          <div className="px-2 pt-3 text-xs text-soft">{aiConfigured ? "Live AI connected" : "Local preview AI"}</div>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-col overflow-hidden">
          <div className="flex items-center justify-between px-3 pb-1 pt-1 lg:hidden">
            <button type="button" onClick={() => createFreshChat()} className="button-secondary">
              <MessageCirclePlus className="h-4 w-4" />
              New chat
            </button>
            <button
              type="button"
              onClick={() => setIsProfileOpen(true)}
              className="brand-badge flex h-10 w-10 items-center justify-center rounded-full text-sm font-medium"
              aria-label="Open profile"
            >
              {getInitials(currentUser.name)}
            </button>
          </div>

          {selectedChat ? (
            <>
              <header className="shrink-0 px-3 pb-3 pt-1 sm:px-5">
                <div className="mx-auto flex w-full max-w-[74rem] flex-col gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="brand-badge flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-semibold">
                          M
                        </div>
                        <div className="min-w-0">
                          <h2 className="truncate text-[1.06rem] font-semibold text-main sm:text-[1.2rem]">
                            {selectedChat.title}
                          </h2>
                          <p className="mt-1 text-xs text-soft">
                            {categoryLabel} · {modeLabel}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRenameDraft(selectedChat.title);
                            setIsRenameOpen(true);
                          }}
                          className="button-secondary h-10 w-10 p-0"
                          aria-label="Rename chat"
                        >
                          <PencilLine className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={shareCurrentChat} disabled={!selectedChat} className="button-secondary">
                          <Share2 className="h-4 w-4" />
                          <span className="hidden sm:inline">Share</span>
                        </button>
                        <button type="button" onClick={deleteCurrentChat} disabled={!selectedChat} className="button-secondary">
                          <Trash2 className="h-4 w-4" />
                          <span className="hidden sm:inline">Delete</span>
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 grid max-w-[58rem] gap-2 sm:grid-cols-2">
                      <label className="workspace-select flex items-center gap-3 px-3 py-2.5 text-sm text-main">
                        <span className="shrink-0 text-soft">Space</span>
                        <select
                          value={category}
                          onChange={(event) => {
                            const nextValue = event.target.value as ChatCategory;
                            setCategory(nextValue);
                            if (selectedChat) {
                              syncChatPreferences({ category: nextValue });
                            }
                          }}
                          className="ghost-input w-full bg-transparent text-sm"
                        >
                          {chatCategoryOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="workspace-select flex items-center gap-3 px-3 py-2.5 text-sm text-main">
                        <span className="shrink-0 text-soft">Mode</span>
                        <select
                          value={mode}
                          onChange={(event) => {
                            const nextValue = event.target.value as ChatMode;
                            setMode(nextValue);
                            if (selectedChat) {
                              syncChatPreferences({ mode: nextValue });
                            }
                          }}
                          className="ghost-input w-full bg-transparent text-sm"
                        >
                          {chatModeOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                </div>
              </header>

              {feedback ? (
                <div className="mx-3 shrink-0 sm:mx-5">
                  <div className="status-success mx-auto max-w-[74rem]">{feedback}</div>
                </div>
              ) : null}
              {error ? (
                <div className="mx-3 mt-3 shrink-0 sm:mx-5">
                  <div className="status-danger mx-auto max-w-[74rem]">{error}</div>
                </div>
              ) : null}

              <div className="chat-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-4 sm:px-5">
                <div className="mx-auto flex max-w-[74rem] flex-col gap-2.5 pt-1">
                  {selectedChat.messages.map((message) => {
                    const isAssistant = message.role === "assistant";
                    const isLatestAssistant = latestAssistant?.id === message.id;

                    return (
                      <div key={message.id} className={cn("flex", isAssistant ? "justify-start" : "justify-end")}>
                        <article
                          className={cn(
                            "w-full rounded-3xl px-5 py-4 sm:px-6",
                            isAssistant ? "workspace-assistant-bubble max-w-[54rem]" : "msg-user max-w-[48rem]",
                          )}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <p className="text-[11px] uppercase tracking-[0.22em] text-soft">
                                {isAssistant ? currentUser.aiName : "You"}
                              </p>
                              <p
                                className={cn(
                                  "mt-2 whitespace-pre-wrap text-[0.95rem] leading-[1.7rem]",
                                  isAssistant ? "text-main" : "",
                                )}
                              >
                                {message.content}
                              </p>
                            </div>
                            {isAssistant ? (
                              <button type="button" onClick={() => speakMessage(message.content)} className="pill h-10 w-10 p-0" aria-label="Read response aloud">
                                <Volume2 className="h-4 w-4" />
                              </button>
                            ) : null}
                          </div>

                          {isLatestAssistant && !isStreaming ? (
                            <div className="mt-4 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setAssistantFeedback(message.id, message.feedback === "up" ? null : "up")}
                                className={cn(
                                  "pill inline-flex items-center gap-2 text-xs font-medium",
                                  message.feedback === "up" && "feedback-up",
                                )}
                              >
                                <ThumbsUp className="h-3.5 w-3.5" />
                                Helpful
                              </button>
                              <button
                                type="button"
                                onClick={() => setAssistantFeedback(message.id, message.feedback === "down" ? null : "down")}
                                className={cn(
                                  "pill inline-flex items-center gap-2 text-xs font-medium",
                                  message.feedback === "down" && "feedback-down",
                                )}
                              >
                                <ThumbsDown className="h-3.5 w-3.5" />
                                Needs work
                              </button>
                              <button type="button" onClick={() => runAssistantAction("regenerate")} className="pill inline-flex items-center gap-2 text-xs font-medium">
                                <RefreshCcw className="h-3.5 w-3.5" />
                                Regenerate
                              </button>
                              <button
                                type="button"
                                onClick={() => runAssistantAction("shorter")}
                                className="pill text-xs font-medium"
                              >
                                Shorter
                              </button>
                              <button
                                type="button"
                                onClick={() => runAssistantAction("detailed")}
                                className="pill text-xs font-medium"
                              >
                                More detail
                              </button>
                            </div>
                          ) : null}

                          <p className="mt-3 text-xs text-soft">{formatTimestamp(message.createdAt)}</p>
                        </article>
                      </div>
                    );
                  })}

                  {isPending || isStreaming ? (
                    <div className="surface-soft max-w-md px-4 py-4 text-sm text-muted">
                      {currentUser.aiName} is shaping a reply...
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="shrink-0 px-3 pb-2 sm:px-5 sm:pb-4">
                <div className="workspace-composer panel mx-auto max-w-[74rem] p-3">
                  <textarea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    rows={1}
                    placeholder={`Message ${currentUser.aiName}`}
                    className="ghost-input min-h-[3.1rem] max-h-32 w-full resize-none bg-transparent px-1 text-[0.98rem] leading-[1.65rem]"
                  />

                  <div className="mt-2 flex flex-col gap-2 border-t pt-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={startVoiceCapture}
                        className={cn(isListening ? "button-accent" : "button-secondary", "h-10 w-10 p-0")}
                        aria-label={isListening ? "Stop listening" : "Start voice input"}
                        title={isListening ? "Stop listening" : "Voice input"}
                      >
                        <Mic className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setAutoSpeak((current) => !current)}
                        className={cn(autoSpeak ? "button-accent" : "button-secondary", "h-10 w-10 p-0")}
                        aria-label={autoSpeak ? "Turn voice replies off" : "Turn voice replies on"}
                        title={autoSpeak ? "Voice replies on" : "Voice replies off"}
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      {availableVoices.length ? (
                        <label className="workspace-select flex min-w-0 max-w-full items-center gap-2 px-3 py-2 text-sm text-main sm:w-[22rem]">
                          <span className="shrink-0 text-soft">Voice</span>
                          <select
                            value={selectedVoiceUri}
                            onChange={(event) => setSelectedVoiceUri(event.target.value)}
                            className="ghost-input w-full bg-transparent text-sm"
                          >
                            {availableVoices.map((voice) => (
                              <option key={voice.voiceURI} value={voice.voiceURI}>
                                {voice.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                    </div>
                    <button type="button" onClick={() => sendMessage()} disabled={isPending || isStreaming} className="button-primary min-w-24">
                      {isPending || isStreaming ? "Sending..." : "Send"}
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col px-3 pb-2 pt-1 sm:px-5 sm:pb-4">
              <div className="flex min-h-0 flex-1 items-center justify-center">
                <div className="w-full max-w-[56rem]">
                  {feedback ? <div className="status-success mx-auto mb-4 max-w-[48rem]">{feedback}</div> : null}
                  {error ? <div className="status-danger mx-auto mb-4 max-w-[48rem]">{error}</div> : null}

                  <div className="mx-auto max-w-[40rem] text-center">
                    <p className="text-sm text-muted">Hi {firstName}</p>
                    <h2 className="mt-3 text-[2.1rem] font-semibold tracking-[-0.05em] text-main sm:text-[2.85rem]">
                      Where should we start?
                    </h2>
                  </div>

                  <div className="workspace-composer panel mx-auto mt-6 max-w-[50rem] p-3">
                    <textarea
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      rows={1}
                      placeholder={`Ask ${currentUser.aiName} anything`}
                      className="ghost-input min-h-[3.1rem] max-h-32 w-full resize-none bg-transparent px-1 text-[1rem] leading-[1.7rem]"
                    />

                    <div className="mt-2 flex flex-col gap-2 border-t pt-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={startVoiceCapture}
                          className={cn(isListening ? "button-accent" : "button-secondary", "h-10 w-10 p-0")}
                          aria-label={isListening ? "Stop listening" : "Start voice input"}
                          title={isListening ? "Stop listening" : "Voice input"}
                        >
                          <Mic className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setAutoSpeak((current) => !current)}
                          className={cn(autoSpeak ? "button-accent" : "button-secondary", "h-10 w-10 p-0")}
                          aria-label={autoSpeak ? "Turn voice replies off" : "Turn voice replies on"}
                          title={autoSpeak ? "Voice replies on" : "Voice replies off"}
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                        {availableVoices.length ? (
                          <label className="workspace-select flex min-w-0 max-w-full items-center gap-2 px-3 py-2 text-sm text-main sm:w-[22rem]">
                            <span className="shrink-0 text-soft">Voice</span>
                            <select
                              value={selectedVoiceUri}
                              onChange={(event) => setSelectedVoiceUri(event.target.value)}
                              className="ghost-input w-full bg-transparent text-sm"
                            >
                              {availableVoices.map((voice) => (
                                <option key={voice.voiceURI} value={voice.voiceURI}>
                                  {voice.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : null}
                      </div>

                      <button type="button" onClick={() => sendMessage()} disabled={isPending || isStreaming} className="button-primary min-w-24">
                        {isPending || isStreaming ? "Sending..." : "Send"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {isProfileOpen ? (
        <div className="auth-backdrop fixed inset-0 z-50 flex items-center justify-center px-4 py-6">
          <div className="panel auth-modal relative w-full max-w-lg p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Profile</p>
                <h3 className="mt-2 text-[1.8rem] font-semibold text-main">Edit your profile</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileOpen(false)}
                className="button-secondary h-11 w-11 p-0"
                aria-label="Close profile"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-main">Name</span>
                <input
                  value={profileNameDraft}
                  onChange={(event) => setProfileNameDraft(event.target.value)}
                  placeholder="Your name"
                  className="field"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-main">AI name</span>
                <input
                  value={profileAiNameDraft}
                  onChange={(event) => setProfileAiNameDraft(event.target.value)}
                  placeholder="MDB"
                  className="field"
                />
              </label>

              <div className="surface-soft px-5 py-4">
                <div className="flex items-center gap-4">
                  <div className="brand-badge flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                    <PencilLine className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-main">{currentUser.email}</p>
                    <p className="mt-1 text-sm text-muted">Email linked to this account</p>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="surface-soft px-5 py-4">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-soft">Chats</p>
                  <p className="mt-3 text-2xl font-semibold text-main">{chatCount}</p>
                </div>
                <div className="surface-soft px-5 py-4">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-soft">Last active</p>
                  <p className="mt-3 text-sm font-medium text-main">{lastActiveLabel}</p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="surface-soft px-5 py-4">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-soft">AI</p>
                  <p className="mt-3 text-sm font-medium text-main">
                    {systemStatus?.ai?.configured ? "Connected" : "Demo mode"}
                  </p>
                </div>
                <div className="surface-soft px-5 py-4">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-soft">Auth</p>
                  <p className="mt-3 text-sm font-medium text-main">
                    {systemStatus?.auth?.supabaseConfigured ? "Supabase ready" : "Local OTP fallback"}
                  </p>
                </div>
                <div className="surface-soft px-5 py-4">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-soft">Storage</p>
                  <p className="mt-3 text-sm font-medium capitalize text-main">
                    {systemStatus?.storage?.mode ?? "Local"}
                  </p>
                  {!systemStatus?.storage?.serviceRoleConfigured ? (
                    <p className="mt-2 text-xs text-soft">Add service role key to enable Supabase storage.</p>
                  ) : null}
                </div>
              </div>

              <div className="surface-soft px-5 py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-main">Export your data</p>
                    <p className="mt-1 text-sm text-muted">Download your chats as a JSON backup anytime.</p>
                  </div>
                  <button type="button" onClick={exportChats} disabled={isPending} className="button-secondary">
                    <Save className="h-4 w-4" />
                    Export chats
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setIsProfileOpen(false)} className="button-secondary">
                Cancel
              </button>
              <button type="button" onClick={saveProfile} disabled={isPending} className="button-primary">
                <Save className="h-4 w-4" />
                Save profile
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {isRenameOpen && selectedChat ? (
        <div className="auth-backdrop fixed inset-0 z-50 flex items-center justify-center px-4 py-6">
          <div className="panel auth-modal relative w-full max-w-md p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Rename</p>
                <h3 className="mt-2 text-[1.55rem] font-semibold text-main">Edit chat title</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsRenameOpen(false)}
                className="button-secondary h-11 w-11 p-0"
                aria-label="Close rename"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6">
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-main">Title</span>
                <input
                  value={renameDraft}
                  onChange={(event) => setRenameDraft(event.target.value)}
                  placeholder="Conversation title"
                  className="field"
                  maxLength={80}
                />
              </label>
            </div>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setIsRenameOpen(false)} className="button-secondary">
                Cancel
              </button>
              <button type="button" onClick={saveChatTitle} disabled={isPending} className="button-primary">
                <Save className="h-4 w-4" />
                Save title
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
