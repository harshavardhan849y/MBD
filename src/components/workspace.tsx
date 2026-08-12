"use client";

import {
  AlertCircle,
  Code2,
  FileText,
  FolderPlus,
  Globe,
  Mail,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Send,
  Sparkles,
  Square,
  Wand2,
} from "lucide-react";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";

import { SettingsModal, type SettingsTabType } from "@/components/settings-modal";
import { ThemeRoot, useTheme } from "@/components/theme-root";
import { OrchestrationPanel } from "@/components/orchestration-panel";
import { WorkspaceSidebar } from "@/components/workspace/sidebar";
import { ChatHeader } from "@/components/workspace/chat-header";
import { ChatThread } from "@/components/workspace/chat-thread";
import { WorkspaceComposer } from "@/components/workspace/composer";

import { DEFAULT_EXAMPLE_MODELS, PROVIDER_PRESETS, getInitialModelLibrary } from "@/lib/models-config";
import { chatModeOptions, isChatMode } from "@/lib/mdb";
import type {
  Attachment,
  Chat,
  ChatCategory,
  ChatMode,
  ComparisonRow,
  Message,
  MessageFeedback,
  ModelOption,
  ModelResponseResult,
  OrchestrationMode,
  User,
} from "@/lib/types";
import { cn, formatTimestamp, getInitials } from "@/lib/utils";

type SelectableChatId = string | "new";

interface WorkspaceProps {
  user: User;
  initialChats: Chat[];
  initialSelectedChatId?: string;
  initialPrompt?: string;
  aiConfigured: boolean;
}

function sortChats(chats: Chat[]) {
  return [...chats].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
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
  const { theme } = useTheme();
  const [currentUser, setCurrentUser] = useState(user);
  const [chats, setChats] = useState(sortChats(initialChats));
  const [selectedChatId, setSelectedChatId] = useState<SelectableChatId>(() => {
    if (initialSelectedChatId && initialChats.some((c) => c.id === initialSelectedChatId)) {
      return initialSelectedChatId;
    }
    return initialChats[0]?.id ?? "new";
  });

  const [mode, setMode] = useState<ChatMode>("general");
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [userModels, setUserModels] = useState<ModelOption[]>(() => getInitialModelLibrary(user.customModels));
  const [selectedModels, setSelectedModels] = useState<string[]>([
    PROVIDER_PRESETS[0]?.modelId ?? "google/gemini-flash-1.5:free",
  ]);
  const [orchestrationMode, setOrchestrationMode] = useState<OrchestrationMode>("single");

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabType>("general");
  const [searchQuery, setSearchQuery] = useState("");

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [activeMultiResults, setActiveMultiResults] = useState<ModelResponseResult[]>([]);
  const [activeSynthesis, setActiveSynthesis] = useState("");
  const [activeComparisonMatrix, setActiveComparisonMatrix] = useState<ComparisonRow[] | null>(null);

  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [isSpeakingMessageId, setIsSpeakingMessageId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [isShareBusy, setIsShareBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const activeChat = useMemo(() => chats.find((c) => c.id === selectedChatId) ?? null, [chats, selectedChatId]);

  useEffect(() => {
    if (typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window)) {
      setVoiceSupported(true);
    }
  }, []);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setDraft(initialPrompt.trim());
    }
  }, [initialPrompt]);

  function handleSelectChat(id: string | "new") {
    setSelectedChatId(id);
    setDraft("");
    setAttachments([]);
    setError(null);
  }

  function handleNewChat() {
    setSelectedChatId("new");
    setDraft("");
    setAttachments([]);
    setError(null);
  }

  async function handleAddAttachments(files: File[]) {
    for (const file of files) {
      const tempId = Math.random().toString(36).substring(2, 9);
      const fileType: Attachment["type"] = file.type.startsWith("image/")
        ? "image"
        : file.type.includes("pdf")
        ? "pdf"
        : file.name.match(/\.(js|jsx|ts|tsx|html|css|py|json|md)$/i)
        ? "code"
        : "file";

      // Add temporary placeholder chip
      const tempItem: Attachment = {
        id: tempId,
        name: file.name,
        size: file.size,
        type: fileType,
      };
      setAttachments((prev) => [...prev, tempItem]);

      try {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/attachments/upload", {
          method: "POST",
          body: formData,
        });

        const data = await res.json();
        if (res.ok && data.attachment) {
          setAttachments((prev) =>
            prev.map((item) => (item.id === tempId ? data.attachment : item))
          );
        }
      } catch (uploadErr) {
        console.error("Attachment upload error:", uploadErr);
      }
    }
  }

  function handleRemoveAttachment(id: string) {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  }

  function handleCopyMessage(text: string, id: string) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      setCopiedMessageId(id);
      setTimeout(() => setCopiedMessageId(null), 2000);
    }
  }

  function handleSpeakMessage(text: string, id: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeakingMessageId === id) {
      window.speechSynthesis.cancel();
      setIsSpeakingMessageId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setIsSpeakingMessageId(null);
    utterance.onerror = () => setIsSpeakingMessageId(null);
    setIsSpeakingMessageId(id);
    window.speechSynthesis.speak(utterance);
  }

  function handleToggleVoice() {
    if (typeof window === "undefined") return;
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        const text = event.results[0]?.[0]?.transcript || "";
        if (text) setDraft((prev) => (prev ? `${prev} ${text}` : text));
      };
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  }

  function handleStopStreaming() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  }

  async function handleSendMessage() {
    if (!draft.trim() && attachments.length === 0) return;
    const messageText = draft.trim();
    const currentAttachments = [...attachments];

    setDraft("");
    setAttachments([]);
    setIsStreaming(true);
    setStreamingContent("");
    setError(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          chatId: activeChat?.id ?? null,
          message: messageText,
          attachments: currentAttachments,
          mode,
          model: selectedModels[0],
          selectedModels,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Could not send message.");
      }

      if (!response.body) throw new Error("No stream body.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const eventMatch = line.match(/^event:\s*(.+)$/m);
          const dataMatch = line.match(/^data:\s*(.+)$/m);

          if (eventMatch && dataMatch) {
            const eventType = eventMatch[1]?.trim();
            const payload = JSON.parse(dataMatch[1]?.trim() || "{}");

            if (eventType === "chunk" && payload.text) {
              acc += payload.text;
              setStreamingContent(acc);
            } else if (eventType === "done" && payload.chat) {
              const updatedChat: Chat = payload.chat;
              setChats((prev) => {
                const exists = prev.some((c) => c.id === updatedChat.id);
                return exists
                  ? sortChats(prev.map((c) => (c.id === updatedChat.id ? updatedChat : c)))
                  : sortChats([updatedChat, ...prev]);
              });
              setSelectedChatId(updatedChat.id);
            }
          }
        }
      }
    } catch (err: any) {
      if (err.name !== "AbortError") {
        setError(err.message || "Failed to complete request.");
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  }

  async function handleShareChat() {
    if (!activeChat) return;
    setIsShareBusy(true);
    try {
      const res = await fetch("/api/chat/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatId: activeChat.id }),
      });
      const data = await res.json();
      if (res.ok && data.shareUrl) {
        navigator.clipboard.writeText(data.shareUrl);
        alert("Public share link copied to clipboard!");
      } else {
        alert(data.error || "Could not share chat.");
      }
    } catch {
      alert("Failed to create share link.");
    } finally {
      setIsShareBusy(false);
    }
  }

  async function handlePinToggle() {
    if (!activeChat) return;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pin", chatId: activeChat.id }),
      });
      const data = await res.json();
      if (res.ok && data.chat) {
        setChats((prev) => sortChats(prev.map((c) => (c.id === data.chat.id ? data.chat : c))));
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function handleDuplicateChat() {
    if (!activeChat) return;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "duplicate", chatId: activeChat.id }),
      });
      const data = await res.json();
      if (res.ok && data.chat) {
        setChats((prev) => sortChats([data.chat, ...prev]));
        setSelectedChatId(data.chat.id);
      }
    } catch (e) {
      console.error(e);
    }
  }

  function handleExportChat() {
    if (!activeChat) return;
    const blob = new Blob([JSON.stringify(activeChat, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mdb-chat-${activeChat.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteChat() {
    if (!activeChat) return;
    if (!confirm("Are you sure you want to delete this conversation?")) return;
    try {
      const res = await fetch(`/api/chats/${activeChat.id}`, { method: "DELETE" });
      if (res.ok) {
        const remaining = chats.filter((c) => c.id !== activeChat.id);
        setChats(remaining);
        setSelectedChatId(remaining[0]?.id ?? "new");
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[var(--surface)] font-sans text-main">
      {/* 1. Sidebar Subcomponent */}
      <WorkspaceSidebar
        user={currentUser}
        chats={chats}
        selectedChatId={selectedChatId}
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        onOpenSettings={(tab) => {
          if (tab) setSettingsTab(tab as SettingsTabType);
          setIsSettingsOpen(true);
        }}
        onLogout={handleLogout}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
      />

      {/* Main Workspace Workspace Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden relative">
        {/* 2. Top Header Subcomponent */}
        <ChatHeader
          activeChat={activeChat}
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen(true)}
          onShareChat={handleShareChat}
          onPinToggle={handlePinToggle}
          onDuplicateChat={handleDuplicateChat}
          onExportChat={handleExportChat}
          onDeleteChat={handleDeleteChat}
          isShareBusy={isShareBusy}
        />

        {/* Error / System Banners */}
        {error && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 z-40 rounded-2xl bg-red-500/10 border border-red-500/30 px-4 py-2 text-xs font-bold text-red-400 shadow-xl backdrop-blur-md">
            {error}
          </div>
        )}

        {/* 3. Main Chat Thread View Subcomponent */}
        {activeChat ? (
          <ChatThread
            messages={activeChat.messages}
            isStreaming={isStreaming}
            streamingContent={streamingContent}
            activeMultiResults={activeMultiResults}
            activeSynthesis={activeSynthesis}
            activeComparisonMatrix={activeComparisonMatrix}
            onCopyMessage={handleCopyMessage}
            copiedMessageId={copiedMessageId}
            onSpeakMessage={handleSpeakMessage}
            isSpeakingMessageId={isSpeakingMessageId}
            onFeedback={() => {}}
            onRewrite={() => {}}
          />
        ) : (
          /* Empty / Starter Prompt Hero State */
          <div className="flex-1 overflow-y-auto px-4 py-12 flex flex-col items-center justify-center max-w-3xl mx-auto w-full text-center">
            <h1 className="text-3xl font-extrabold tracking-tight text-main sm:text-4xl mb-4">
              Hi {currentUser.name.split(" ")[0]}, let&apos;s get started
            </h1>
            <p className="text-sm text-soft max-w-md mb-8 leading-relaxed">
              Ask MDB anything, compare responses across multi-model providers, or select a starter prompt below.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full text-left">
              {[
                {
                  icon: Code2,
                  title: "Compare React vs. Vue",
                  desc: "Architecture, state management & performance benchmark",
                  prompt: "Compare React vs. Vue in terms of architecture, performance, and state management.",
                },
                {
                  icon: FileText,
                  title: "Summarize a complex document",
                  desc: "Extract key takeaways, data points & summary",
                  prompt: "Summarize the key findings and executive takeaways from a complex technical document.",
                },
                {
                  icon: Mail,
                  title: "Draft a product launch email",
                  desc: "High-converting announcement email for SaaS",
                  prompt: "Draft a high-converting launch announcement email for a developer tool product.",
                },
                {
                  icon: Globe,
                  title: "Deep Research analysis",
                  desc: "Multi-source synthesis & strategic insights",
                  prompt: "Perform deep research on emerging AI trends in web development for 2026.",
                },
              ].map((card, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setDraft(card.prompt)}
                  className="flex flex-col gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] p-4 text-left shadow-2xs hover:bg-[var(--surface)] transition-all active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2 font-bold text-xs text-main">
                    <card.icon className="h-4 w-4 text-[var(--accent)]" />
                    <span>{card.title}</span>
                  </div>
                  <p className="text-[11px] text-soft/80">{card.desc}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4. Bottom Floating Composer Subcomponent */}
        <WorkspaceComposer
          inputMessage={draft}
          onInputChange={setDraft}
          onSendMessage={handleSendMessage}
          onStopStreaming={handleStopStreaming}
          isStreaming={isStreaming}
          mode={mode}
          onModeChange={setMode}
          availableModels={userModels}
          selectedModels={selectedModels}
          onSelectedModelsChange={setSelectedModels}
          orchestrationMode={orchestrationMode}
          onOrchestrationModeChange={setOrchestrationMode}
          onOpenModelLibrary={() => {
            setSettingsTab("api");
            setIsSettingsOpen(true);
          }}
          attachments={attachments}
          onAddAttachments={handleAddAttachments}
          onRemoveAttachment={handleRemoveAttachment}
          isListening={isListening}
          onToggleVoice={handleToggleVoice}
          voiceSupported={voiceSupported}
        />
      </div>

      {/* Settings Modal Component */}
      {isSettingsOpen && (
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          user={currentUser}
          onUserUpdate={(updated) => setCurrentUser(updated)}
          aiConfigured={aiConfigured}
          initialTab={settingsTab}
        />
      )}
    </div>
  );
}