"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Atom,
  Brain,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  Copy,
  Cpu,
  Download,
  Edit2,
  FileCode,
  FileText,
  FolderPlus,
  Folder as FolderIcon,
  Globe,
  HelpCircle,
  History,
  Image as ImageIcon,
  Info,
  Lightbulb,
  LogOut,
  Mail,
  Menu,
  MessageSquarePlus,
  Mic,
  MicOff,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Palette,
  PenLine,
  Pin,
  PinOff,
  Plus,
  RefreshCcw,
  Search,
  Send,
  Settings,
  Settings2,
  Share2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Square,
  SquarePen,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Video,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";

import { SettingsModal, type SettingsTabType } from "@/components/settings-modal";
import { ThemeRoot, useTheme } from "@/components/theme-root";
import { OrchestrationPanel } from "@/components/orchestration-panel";
import { CodeArtifact } from "@/components/code-artifact";
import { CitationsView } from "@/components/citations-view";
import { themeOptions } from "@/lib/themes";
import { chatModeOptions, isChatMode } from "@/lib/mdb";
import type { Attachment, Chat, ChatCategory, ChatMode, ComparisonRow, Message, MessageFeedback, ModelOption, ModelResponseResult, MoodTag, OrchestrationMode, User } from "@/lib/types";
import { cn, formatTimestamp, getInitials } from "@/lib/utils";

type SelectableChatId = string | "new";

interface WorkspaceProps {
  user: User;
  initialChats: Chat[];
  initialSelectedChatId?: string;
  initialPrompt?: string;
  aiConfigured: boolean;
}

const MODEL_OPTIONS: ModelOption[] = [
  {
    value: "google/gemini-flash-1.5:free",
    label: "Gemini",
    provider: "Google Gemini",
    description: "Lightning-fast Google Gemini 1.5 Flash model",
    contextWindow: "1M context",
    badge: "Recommended",
    isFree: true,
    taskHint: "Multimodal & Fast",
  },
  {
    value: "openai/gpt-4o",
    label: "GPT",
    provider: "OpenAI",
    description: "High intelligence & advanced reasoning by OpenAI",
    contextWindow: "128k context",
    badge: "Smart",
    taskHint: "Advanced Reasoning",
  },
  {
    value: "openrouter/auto",
    label: "OpenRouter",
    provider: "OpenRouter",
    description: "Universal model routing across open-source & flagship models",
    contextWindow: "128k context",
    badge: "Universal",
    isFree: true,
    taskHint: "Flexible AI Access",
  },
  {
    value: "anthropic/claude-3.5-sonnet",
    label: "Claude",
    provider: "Anthropic",
    description: "Claude 3.5 Sonnet — Industry leading code & writing model",
    contextWindow: "200k context",
    badge: "Pro",
    taskHint: "Code & Analysis",
  },
  {
    value: "meta-llama/llama-3.3-70b-instruct",
    label: "Llama",
    provider: "Meta",
    description: "Meta Llama 3.3 70B open-weights flagship",
    contextWindow: "128k context",
    badge: "Open Source",
    taskHint: "Open Architecture",
  },
];

const SUGGESTED_PROMPTS = [
  {
    icon: Code2,
    category: "Coding",
    label: "Write or edit code",
    prompt: "Write a complete Next.js React component for an interactive data dashboard with state management.",
  },
  {
    icon: Brain,
    category: "Reasoning",
    label: "Explain a concept",
    prompt: "Explain how neural networks learn via backpropagation in intuitive terms with real-world analogies.",
  },
  {
    icon: PenLine,
    category: "Writing",
    label: "Draft or revise",
    prompt: "Help me draft a clear, persuasive proposal for introducing AI tools into a modern workflow.",
  },
  {
    icon: Compass,
    category: "Planning",
    label: "Brainstorm & plan",
    prompt: "Create a 4-week step-by-step roadmap to build and launch a full-stack web application.",
  },
];

function sortChats(chats: Chat[]) {
  return [...chats].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
  );
}

const MbdLogo = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M5 18.5V8.2C5 6.98 6.34 6.24 7.38 6.88L12 9.72"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M19 18.5V8.2C19 6.98 17.66 6.24 16.62 6.88L12 9.72"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12 9.72V18.5"
      stroke="var(--accent, #38bdf8)"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path d="M5 18.5H19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

function parseInlineMarkdown(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*(.*?)\*\*|\*(.*?)\*|`(.*?)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    if (match[2] !== undefined) {
      tokens.push(
        <strong key={match.index} className="font-semibold text-main">
          {match[2]}
        </strong>
      );
    } else if (match[3] !== undefined) {
      tokens.push(
        <em key={match.index} className="italic text-main/90">
          {match[3]}
        </em>
      );
    } else if (match[4] !== undefined) {
      tokens.push(
        <code key={match.index} className="inline-code">
          {match[4]}
        </code>
      );
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

function FormattedContent({ content }: { content: string }) {
  const parts = useMemo(() => {
    const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
    const result: { type: "text" | "code"; language?: string; code?: string }[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = codeBlockRegex.exec(content)) !== null) {
      if (match.index > lastIndex) {
        result.push({ type: "text", code: content.slice(lastIndex, match.index) });
      }
      result.push({
        type: "code",
        language: match[1] || "text",
        code: match[2]?.trim() || "",
      });
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < content.length) {
      result.push({ type: "text", code: content.slice(lastIndex) });
    }

    return result;
  }, [content]);

  return (
    <div className="markdown-content space-y-3">
      {parts.map((part, idx) => {
        if (part.type === "code" && part.code) {
          return <CodeArtifact key={idx} code={part.code} language={part.language || "text"} />;
        }

        const textLines = (part.code || "").split("\n");
        return (
          <div key={idx} className="space-y-2">
            {textLines.map((line, lineIdx) => {
              const trimmed = line.trim();

              if (!trimmed) {
                return <div key={lineIdx} className="h-2" />;
              }

              if (trimmed.startsWith("# ")) {
                return (
                  <h1 key={lineIdx} className="text-xl font-bold text-main pt-2">
                    {parseInlineMarkdown(trimmed.slice(2))}
                  </h1>
                );
              }
              if (trimmed.startsWith("## ")) {
                return (
                  <h2 key={lineIdx} className="text-lg font-semibold text-main pt-2">
                    {parseInlineMarkdown(trimmed.slice(3))}
                  </h2>
                );
              }
              if (trimmed.startsWith("### ")) {
                return (
                  <h3 key={lineIdx} className="text-base font-semibold text-main pt-1">
                    {parseInlineMarkdown(trimmed.slice(4))}
                  </h3>
                );
              }
              if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
                return (
                  <li key={lineIdx} className="ml-4 list-disc text-[15px] leading-relaxed">
                    {parseInlineMarkdown(trimmed.slice(2))}
                  </li>
                );
              }
              if (/^\d+\.\s/.test(trimmed)) {
                const content = trimmed.replace(/^\d+\.\s/, "");
                return (
                  <li key={lineIdx} className="ml-4 list-decimal text-[15px] leading-relaxed">
                    {parseInlineMarkdown(content)}
                  </li>
                );
              }
              if (trimmed.startsWith("> ")) {
                return (
                  <blockquote key={lineIdx} className="border-l-2 border-[var(--accent)] pl-3 italic text-soft my-1">
                    {parseInlineMarkdown(trimmed.slice(2))}
                  </blockquote>
                );
              }

              return (
                <p key={lineIdx} className="text-[15px] leading-[1.75] text-inherit">
                  {parseInlineMarkdown(line)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

{/* 1:1 Gemini Model Selector Component (Matching Screenshot 2) */}
function ModelSelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = MODEL_OPTIONS.find((m) => m.value === value) ?? MODEL_OPTIONS[0];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className={cn(
          "flex items-center gap-1.5 rounded-full bg-[var(--surface-muted)]/80 px-3.5 py-1.5 text-xs font-semibold text-main transition-colors hover:bg-[var(--surface-muted)] shadow-xs",
          isOpen && "bg-[var(--surface-muted)]"
        )}
      >
        <span>{selected?.label}</span>
        <ChevronDown className={cn("h-3.5 w-3.5 text-soft transition-transform duration-200", isOpen && "rotate-180")} />
      </button>

      {isOpen && (
        <div
          className="absolute right-0 bottom-[calc(100%+8px)] z-50 w-[270px] overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--panel)] p-2 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150"
          role="listbox"
        >
          <div className="space-y-1">
            {MODEL_OPTIONS.map((model) => {
              const isActive = model.value === value;
              return (
                <button
                  key={model.value}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => {
                    onChange(model.value);
                    setIsOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                    isActive ? "bg-[var(--surface-soft)] text-main" : "hover:bg-[var(--surface-soft)]/60 text-soft hover:text-main"
                  )}
                >
                  <div className="w-4 shrink-0">
                    {isActive && <Check className="h-4 w-4 text-main" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-semibold text-main">{model.label}</span>
                      {model.badge && (
                        <span className="rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[9px] font-semibold text-soft uppercase tracking-wider">
                          {model.badge}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-soft/80">{model.taskHint || model.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function MultiModelCardGrid({
  results,
  onRetry,
}: {
  results: ModelResponseResult[];
  onRetry?: (modelValue: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-2 my-3">
      {results.map((r) => {
        const isStreaming = r.status === "streaming";
        const isFailed = r.status === "failed";
        const isDone = r.status === "completed";

        return (
          <div
            key={r.id}
            className={cn(
              "flex flex-col rounded-2xl border p-4 shadow-xs transition-all",
              isFailed
                ? "border-red-500/30 bg-red-500/5"
                : isDone
                ? "border-[var(--border-strong)] bg-[var(--surface-soft)]/60"
                : "border-[var(--accent)]/40 bg-[var(--surface-soft)]/30 animate-pulse"
            )}
          >
            {/* Header: Model Label + Status */}
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-main">{r.label}</span>
                <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[9.5px] font-semibold text-soft">
                  {r.provider}
                </span>
              </div>
              <div className="text-[10.5px] font-semibold">
                {isStreaming && <span className="text-[var(--accent)]">● Streaming...</span>}
                {isDone && <span className="text-emerald-400">✓ {((r.latencyMs || 0) / 1000).toFixed(1)}s</span>}
                {isFailed && <span className="text-red-400">✕ Error</span>}
              </div>
            </div>

            {/* Content Body */}
            <div className="flex-1 text-xs text-main leading-relaxed overflow-y-auto max-h-60 no-scrollbar">
              {isFailed ? (
                <div className="space-y-2">
                  <p className="text-red-400 font-medium">{r.error || "Execution failed."}</p>
                  {onRetry && (
                    <button
                      type="button"
                      onClick={() => onRetry(r.model)}
                      className="rounded-lg bg-red-500/20 px-3 py-1 text-[11px] font-bold text-red-300 hover:bg-red-500/30"
                    >
                      Retry Model
                    </button>
                  )}
                </div>
              ) : r.content ? (
                <FormattedContent content={r.content} />
              ) : (
                <p className="text-soft/60 italic">Waiting for response...</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ComparisonMatrixTable({ matrix }: { matrix: ComparisonRow[] }) {
  return (
    <div className="my-4 overflow-x-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] p-3">
      <div className="flex items-center gap-2 pb-2 mb-2 border-b border-[var(--border)]">
        <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" />
        <span className="text-xs font-bold text-main">Automated Comparison Matrix</span>
      </div>
      <table className="w-full text-left text-xs text-main border-collapse">
        <thead>
          <tr className="border-b border-[var(--border)] text-[11px] font-bold text-soft">
            <th className="p-2">Model</th>
            <th className="p-2">Key Conclusion</th>
            <th className="p-2">Strength</th>
            <th className="p-2">Latency</th>
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, idx) => (
            <tr key={idx} className="border-b border-[var(--border)]/50 hover:bg-[var(--surface-muted)]/30">
              <td className="p-2 font-bold text-main">{row.model}</td>
              <td className="p-2 max-w-xs truncate text-soft">{row.keyAnswer}</td>
              <td className="p-2 text-emerald-400 font-medium">{row.strength}</td>
              <td className="p-2 text-soft">{((row.latencyMs || 0) / 1000).toFixed(1)}s</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SynthesizedBestAnswer({
  synthesisContent,
  results,
}: {
  synthesisContent: string;
  results?: ModelResponseResult[];
}) {
  const [showContributing, setShowContributing] = useState(false);

  return (
    <div className="my-4 rounded-2xl border border-[var(--accent)]/40 bg-[var(--surface-soft)] p-4 shadow-md space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--accent)]" />
          <span className="text-xs font-bold text-main">Synthesized Best Answer</span>
        </div>
        <span className="text-[10px] font-semibold text-soft">
          Synthesized from {results?.length || 0} model outputs
        </span>
      </div>

      <div className="text-xs text-main leading-relaxed">
        <FormattedContent content={synthesisContent} />
      </div>

      {results && results.length > 0 && (
        <div className="pt-2 border-t border-[var(--border)]">
          <button
            type="button"
            onClick={() => setShowContributing(!showContributing)}
            className="flex items-center gap-1.5 text-[11px] font-bold text-soft hover:text-main"
          >
            <ChevronRight className={cn("h-3.5 w-3.5 transition-transform", showContributing && "rotate-90")} />
            <span>{showContributing ? "Hide" : "View"} contributing model responses ({results.length})</span>
          </button>

          {showContributing && <MultiModelCardGrid results={results} />}
        </div>
      )}
    </div>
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
  const { theme, setTheme, activeWallpaperStyle } = useTheme();
  const [currentUser, setCurrentUser] = useState(user);
  const [chats, setChats] = useState(sortChats(initialChats));
  const [selectedChatId, setSelectedChatId] = useState<SelectableChatId>(() => {
    if (initialSelectedChatId && initialChats.some((chat) => chat.id === initialSelectedChatId)) {
      return initialSelectedChatId;
    }
    return initialChats[0]?.id ?? "new";
  });
  const [mode, setMode] = useState<ChatMode>("general");
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>(
    MODEL_OPTIONS[0]?.value ?? "google/gemini-flash-1.5:free"
  );
  const [selectedModels, setSelectedModels] = useState<string[]>([
    MODEL_OPTIONS[0]?.value ?? "google/gemini-flash-1.5:free",
  ]);
  const [orchestrationMode, setOrchestrationMode] = useState<OrchestrationMode>("single");
  const [activeMultiResults, setActiveMultiResults] = useState<ModelResponseResult[]>([]);
  const [activeSynthesis, setActiveSynthesis] = useState<string>("");
  const [activeComparisonMatrix, setActiveComparisonMatrix] = useState<ComparisonRow[] | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyQuery, setHistoryQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabType>("general");
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const [activeFlyout, setActiveFlyout] = useState<"none" | "theme" | "help">("none");
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [isSpeakingMessageId, setIsSpeakingMessageId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isTuningMenuOpen, setIsTuningMenuOpen] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
  const [isFloatingPlusMenuOpen, setIsFloatingPlusMenuOpen] = useState(false);

  const [isPending, startTransition] = useTransition();
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const draftRef = useRef("");
  const seededPromptRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const deferredHistoryQuery = useDeferredValue(historyQuery);
  const selectedChat =
    selectedChatId === "new" ? null : chats.find((chat) => chat.id === selectedChatId) ?? null;
  const latestAssistant =
    selectedChat?.messages.at(-1)?.role === "assistant" ? selectedChat.messages.at(-1) ?? null : null;
  const firstName = currentUser.name.split(" ")[0] ?? currentUser.name;

  const allAvailableModels: ModelOption[] = useMemo(() => {
    return currentUser.customModels || [];
  }, [currentUser.customModels]);

  useEffect(() => {
    if (selectedChat && isChatMode(selectedChat.mode)) {
      setMode(selectedChat.mode);
    }
  }, [selectedChat]);

  useEffect(() => {
    draftRef.current = draft;
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [draft]);

  useEffect(() => {
    if (seededPromptRef.current || !initialPrompt?.trim()) return;
    seededPromptRef.current = true;
    resetAlerts();
    setSelectedChatId("new");
    setDraft(initialPrompt.trim());
    setFeedback("Saved prompt loaded.");
  }, [initialPrompt]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedChat?.messages, streamingContent]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        if (isSearchOpen) {
          setIsSearchOpen(false);
          setHistoryQuery("");
        }
        if (isPlusMenuOpen) setIsPlusMenuOpen(false);
        if (activeFlyout !== "none") setActiveFlyout("none");
        if (isTuningMenuOpen) setIsTuningMenuOpen(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSearchOpen, isPlusMenuOpen, activeFlyout, isTuningMenuOpen]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const pinnedChats = useMemo(() => chats.filter((c) => c.isPinned), [chats]);
  const regularChats = useMemo(() => chats.filter((c) => !c.isPinned), [chats]);

  const filteredChats = useMemo(
    () =>
      chats.filter((chat) => {
        if (!deferredHistoryQuery.trim()) return true;
        const haystack = `${chat.title} ${chat.messages.at(-1)?.content ?? ""}`.toLowerCase();
        return haystack.includes(deferredHistoryQuery.trim().toLowerCase());
      }),
    [chats, deferredHistoryQuery]
  );

  function resetAlerts() {
    setError(null);
    setFeedback(null);
  }

  function handleComposerKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }

  function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    processUploadedFiles(files);
  }

  function processUploadedFiles(files: File[]) {
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        const isImage = file.type.startsWith("image/");
        const isCode = file.name.endsWith(".js") || file.name.endsWith(".ts") || file.name.endsWith(".py") || file.name.endsWith(".json");
        const isPdf = file.type.includes("pdf");

        const newAttachment: Attachment = {
          id: Math.random().toString(36).slice(2, 9),
          name: file.name,
          type: isImage ? "image" : isCode ? "code" : isPdf ? "pdf" : "file",
          size: file.size,
          dataUrl,
        };

        setAttachments((prev) => [...prev, newAttachment]);
      };
      reader.readAsDataURL(file);
    });
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    setIsDraggingFile(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    setIsDraggingFile(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDraggingFile(false);
    const files = Array.from(e.dataTransfer.files || []);
    processUploadedFiles(files);
  }

  function toggleVoiceInput() {
    if (typeof window === "undefined") return;
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Speech recognition is not supported in your browser.");
      return;
    }

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (err) {
        // ignore
      }
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = navigator.language || "en-US";

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        let currentTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        if (currentTranscript.trim()) {
          setDraft((prev) => {
            if (!prev) return currentTranscript;
            if (prev.includes(currentTranscript)) return prev;
            return `${prev} ${currentTranscript}`;
          });
        }
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognition.start();
    } catch {
      setIsListening(false);
    }
  }

  function speakMessage(text: string, messageId: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setError("Voice playback is unavailable.");
      return;
    }

    if (isSpeakingMessageId === messageId) {
      window.speechSynthesis.cancel();
      setIsSpeakingMessageId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = navigator.language || "en-US";
    utterance.rate = 0.98;

    utterance.onend = () => setIsSpeakingMessageId(null);
    utterance.onerror = () => setIsSpeakingMessageId(null);

    setIsSpeakingMessageId(messageId);
    window.speechSynthesis.speak(utterance);
  }

  function copyMessageToClipboard(text: string, id: string) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      setCopiedMessageId(id);
      setTimeout(() => setCopiedMessageId(null), 2000);
    }
  }

  function createFreshChat(nextMode?: ChatMode) {
    resetAlerts();
    setSelectedChatId("new");
    setDraft("");
    setAttachments([]);
    setMode(nextMode ?? "general");
    setIsMobileSidebarOpen(false);
  }

  function stopGeneration() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  }

  async function sendMessage(messageOverride?: string) {
    const messageText = (messageOverride ?? draft).trim();
    if (!messageText && attachments.length === 0) return;

    resetAlerts();
    const activeAttachments = [...attachments];
    setDraft("");
    setAttachments([]);
    draftRef.current = "";
    setIsStreaming(true);
    setStreamingContent("");

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      setActiveMultiResults([]);
      setActiveSynthesis("");
      setActiveComparisonMatrix(null);

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          chatId: selectedChat?.id ?? null,
          message: messageText,
          attachments: activeAttachments,
          mode,
          model: selectedModel,
          selectedModels,
          orchestrationMode,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody.error || "MBD could not process your request.");
      }
      if (!response.body) throw new Error("No response body received.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulatedText = "";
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
              accumulatedText += payload.text;
              setStreamingContent(accumulatedText);
            } else if (eventType === "multi.init" && Array.isArray(payload.results)) {
              setActiveMultiResults(payload.results);
            } else if (eventType === "multi.chunk") {
              setActiveMultiResults((prev) =>
                prev.map((r) =>
                  r.id === payload.modelId
                    ? { ...r, content: (r.content || "") + payload.delta, status: "streaming" }
                    : r
                )
              );
            } else if (eventType === "multi.completed") {
              setActiveMultiResults((prev) =>
                prev.map((r) =>
                  r.id === payload.modelId
                    ? {
                        ...r,
                        status: "completed",
                        content: payload.content || r.content,
                        latencyMs: payload.latencyMs,
                      }
                    : r
                )
              );
            } else if (eventType === "multi.failed") {
              setActiveMultiResults((prev) =>
                prev.map((r) =>
                  r.id === payload.modelId ? { ...r, status: "failed", error: payload.error } : r
                )
              );
            } else if (eventType === "synthesis.completed" && payload.text) {
              setActiveSynthesis(payload.text);
            } else if (eventType === "comparison.matrix" && payload.matrix) {
              setActiveComparisonMatrix(payload.matrix);
            } else if (eventType === "done") {
              if (payload.user) setCurrentUser(payload.user);
              if (payload.chat) {
                setChats((current) =>
                  sortChats([payload.chat, ...current.filter((c) => c.id !== payload.chat.id)])
                );
                setSelectedChatId(payload.chat.id);
              }
            }
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        setError(err.message);
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  }

  function togglePinChat(chatId: string) {
    startTransition(async () => {
      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "pin", chatId }),
        });
        const payload = await response.json();
        if (payload.chat) {
          setChats((current) =>
            sortChats([payload.chat, ...current.filter((c) => c.id !== payload.chat.id)])
          );
        }
      } catch (err) {
        setError("Pin toggle failed.");
      }
    });
  }

  function duplicateChat(chatId: string) {
    startTransition(async () => {
      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "duplicate", chatId }),
        });
        const payload = await response.json();
        if (payload.chat) {
          setChats((current) => sortChats([payload.chat, ...current]));
          setSelectedChatId(payload.chat.id);
          setFeedback("Chat duplicated.");
        }
      } catch (err) {
        setError("Duplicate failed.");
      }
    });
  }

  function shareChat(chatInput: string | Chat) {
    const chatId = typeof chatInput === "string" ? chatInput : chatInput.id;
    startTransition(async () => {
      try {
        const response = await fetch("/api/chat/share", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chatId }),
        });
        const payload = await response.json();
        if (payload.shareUrl) {
          const fullUrl = `${window.location.origin}${payload.shareUrl}`;
          await navigator.clipboard.writeText(fullUrl);
          setFeedback("Public share link copied to clipboard!");
          setTimeout(() => setFeedback(null), 3000);
        } else {
          const shareUrl = `${window.location.origin}/share/${chatId}`;
          await navigator.clipboard.writeText(shareUrl);
          setFeedback("Public share link copied to clipboard!");
          setTimeout(() => setFeedback(null), 3000);
        }
      } catch (err) {
        setError("Failed to create share link.");
      }
    });
  }

  function exportChat(chat: Chat) {
    const markdownContent = `# ${chat.title}\n\n` +
      chat.messages
        .map((m) => `### ${m.role === "user" ? "User" : "MBD AI"}\n${m.content}\n`)
        .join("\n---\n\n");

    const blob = new Blob([markdownContent], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${chat.title.toLowerCase().replace(/[^a-z0-9]/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback("Chat exported as Markdown.");
  }

  function runAssistantAction(action: "regenerate" | "shorter" | "detailed") {
    if (!selectedChat) return;
    setIsTuningMenuOpen(null);
    startTransition(async () => {
      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, chatId: selectedChat.id, mode, model: selectedModel }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error);
        if (payload.chat)
          setChats((current) =>
            sortChats([payload.chat, ...current.filter((c) => c.id !== payload.chat.id)])
          );
      } catch (err) {
        setError("Action failed.");
      }
    });
  }

  function setAssistantFeedback(messageId: string, nextFeedback: MessageFeedback | null) {
    if (!selectedChat) return;
    startTransition(async () => {
      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "feedback",
            chatId: selectedChat.id,
            messageId,
            feedback: nextFeedback,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error);
        if (payload.chat)
          setChats((current) =>
            sortChats([payload.chat, ...current.filter((c) => c.id !== payload.chat.id)])
          );
      } catch (err) {
        setError("Feedback failed.");
      }
    });
  }

  function deleteCurrentChat() {
    if (!selectedChat) return;
    startTransition(async () => {
      try {
        await fetch(`/api/chats/${selectedChat.id}`, { method: "DELETE" });
        const nextChats = chats.filter((c) => c.id !== selectedChat.id);
        setChats(nextChats);
        setSelectedChatId(nextChats[0]?.id ?? "new");
      } catch (err) {
        setError("Delete failed.");
      }
    });
  }

  function logout() {
    startTransition(async () => {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    });
  }

  {/* 1:1 Gemini Sidebar (Matching Screenshot 2) */}
  const renderSidebarContent = () => (
    <div className="flex h-full min-h-0 flex-col bg-[var(--panel)] backdrop-blur-xl">
      {/* Brand Header with Logo & Search + Collapse Toggle */}
      <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4 border-b border-[var(--border)]/40">
        <div className="flex items-center gap-2.5 text-main">
          <img src="/custom-logo.png" alt="MBD AI Logo" className="h-7 w-7 rounded-full object-cover shadow-xs border border-[var(--border-strong)]" />
          <span className="text-sm font-bold tracking-wide text-main">MBD AI</span>
        </div>
        <div className="flex items-center gap-1 text-soft">
          <button
            type="button"
            onClick={() => setIsSearchOpen((prev) => !prev)}
            className="p-1.5 hover:text-main transition-colors rounded-lg hover:bg-[var(--surface-soft)]"
            title="Search chats"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            onClick={() => setIsDesktopSidebarOpen(false)}
            className="hidden p-1.5 text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main rounded-lg lg:flex"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Primary Action Button (1:1 New Chat Row with SquarePen Icon) */}
      <div className="px-2 pt-3">
        <button
          onClick={() => createFreshChat()}
          className="flex w-full items-center gap-3 rounded-xl bg-[var(--surface-soft)] px-3 py-2 text-sm font-semibold text-main transition-colors hover:bg-[var(--surface-muted)]"
        >
          <SquarePen className="h-4.5 w-4.5 text-main" />
          <span>New chat</span>
        </button>
      </div>



      {/* Category Links (Images, Videos, Library) (+2 Font Size) */}
      <div className="px-2 pt-2 space-y-0.5">
        <button
          type="button"
          onClick={() => createFreshChat()}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
        >
          <ImageIcon className="h-4.5 w-4.5 text-soft" />
          <span>Images</span>
        </button>
        <button
          type="button"
          onClick={() => createFreshChat()}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
        >
          <Video className="h-4.5 w-4.5 text-soft" />
          <span>Videos</span>
        </button>
        <button
          type="button"
          onClick={() => createFreshChat()}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
        >
          <FolderIcon className="h-4.5 w-4.5 text-soft" />
          <span>Library</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("productivity");
            createFreshChat();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
        >
          <Globe className="h-4.5 w-4.5 text-soft" />
          <span>Deep Research</span>
        </button>
      </div>

      {/* Recent Chats Section with Blue Active Indicator Dot */}
      <div className="flex-1 overflow-y-auto px-2 pb-2 pt-3 no-scrollbar space-y-4">
        {pinnedChats.length > 0 && (
          <div>
            <p className="px-3 pb-1 pt-1 text-[10.5px] font-bold uppercase tracking-wider text-amber-400/80 flex items-center gap-1.5">
              <Star className="h-3 w-3 fill-current" /> Pinned
            </p>
            <div className="space-y-0.5">
              {pinnedChats.map((chat) => {
                const isSelected = selectedChatId === chat.id;
                return (
                  <div
                    key={chat.id}
                    className={cn(
                      "w-full rounded-xl px-3 py-2 text-left text-[13px] transition-all flex items-center justify-between group",
                      isSelected
                        ? "bg-[var(--surface-soft)] font-semibold text-main"
                        : "text-soft hover:bg-[var(--surface-soft)]/60 hover:text-main"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedChatId(chat.id);
                        setIsMobileSidebarOpen(false);
                      }}
                      className="min-w-0 flex-1 truncate text-left flex items-center gap-2"
                    >
                      <span className="truncate">{chat.title}</span>
                      {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shrink-0 animate-pulse" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePinChat(chat.id)}
                      className="shrink-0 opacity-0 group-hover:opacity-100 text-amber-400 hover:text-amber-300 ml-1.5"
                      title="Unpin chat"
                    >
                      <PinOff className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <p className="px-3 pb-1.5 pt-1 text-[11px] font-semibold tracking-wider text-soft/70">
            Recent
          </p>
          <div className="space-y-0.5">
            {filteredChats.length === 0 ? (
              <p className="px-3 py-3 text-xs text-soft/50">No conversations yet.</p>
            ) : (
              filteredChats.map((chat) => {
                const isSelected = selectedChatId === chat.id;
                return (
                  <div
                    key={chat.id}
                    className={cn(
                      "w-full rounded-xl px-3 py-2 text-left text-[13px] transition-all flex items-center justify-between group",
                      isSelected
                        ? "bg-[var(--surface-soft)] font-semibold text-main"
                        : "text-soft hover:bg-[var(--surface-soft)]/60 hover:text-main"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedChatId(chat.id);
                        setIsMobileSidebarOpen(false);
                      }}
                      className="min-w-0 flex-1 truncate text-left flex items-center gap-2"
                    >
                      <span className="truncate">{chat.title}</span>
                      {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shrink-0 animate-pulse" />}
                    </button>
                    <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          shareChat(chat.id);
                        }}
                        className="text-soft hover:text-sky-400 p-0.5"
                        title="Share chat link"
                      >
                        <Share2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          togglePinChat(chat.id);
                        }}
                        className="text-soft hover:text-amber-400 p-0.5"
                        title="Pin chat"
                      >
                        <Pin className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Sidebar Footer — User row + Gear settings */}
      <div className="shrink-0 border-t border-[var(--border)]/60 p-3 bg-[var(--panel)]/80 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2.5 rounded-2xl px-3 py-2 bg-[var(--surface-soft)]/50">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 to-sky-500 text-[11px] font-bold text-white shadow-xs">
              {getInitials(currentUser.name)}
            </div>
            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-main">
              {currentUser.name}
            </span>
          </div>

          <div className="relative">
            <button
              onClick={() => setIsSettingsMenuOpen((prev) => !prev)}
              title="Settings & Menu"
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-soft transition-colors hover:bg-[var(--surface-muted)] hover:text-main",
                isSettingsMenuOpen && "bg-[var(--surface-muted)] text-main"
              )}
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <main className="relative h-[100dvh] overflow-hidden bg-[var(--bg-start)] font-sans text-main selection:bg-[var(--accent-soft)]">
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        multiple
        className="hidden"
        accept="image/*,.txt,.md,.json,.js,.ts,.py,.pdf"
      />

      {/* Ambient Soft Purple Radial Glow Container — 1:1 Parity with Landing Page */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(circle_at_50%_30%,rgba(147,51,234,0.12),transparent_65%)]" />

      {/* Wallpaper Background Overlay Container */}
      <div
        suppressHydrationWarning
        className="pointer-events-none absolute inset-0 z-0 transition-all duration-500 ease-out"
        style={activeWallpaperStyle}
      />

      <div
        className={cn(
          "relative z-10 grid h-full min-h-0 w-full transition-[grid-template-columns] duration-300 ease-in-out",
          isDesktopSidebarOpen ? "lg:grid-cols-[260px_minmax(0,1fr)]" : "lg:grid-cols-[0px_minmax(0,1fr)]"
        )}
      >
        {/* Desktop Sidebar */}
        <aside
          className={cn(
            "hidden min-h-0 flex-col border-r border-[var(--border)] bg-[var(--panel)]/80 backdrop-blur-2xl transition-all duration-300 ease-in-out overflow-hidden lg:flex z-30",
            isDesktopSidebarOpen ? "w-[260px] opacity-100" : "w-0 opacity-0 pointer-events-none border-r-0"
          )}
        >
          <div className="h-full w-[260px] flex flex-col min-h-0 overflow-hidden">{renderSidebarContent()}</div>
        </aside>

        {/* Mobile Sidebar Overlay */}
        {isMobileSidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs transition-opacity lg:hidden"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
        )}
        <div
          className={cn(
            "fixed inset-y-0 left-0 z-50 w-72 border-r border-[var(--border)] bg-[var(--panel)]/80 backdrop-blur-2xl shadow-2xl transition-transform duration-300 ease-in-out lg:hidden",
            isMobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          {renderSidebarContent()}
        </div>

        {/* Main Chat Interface */}
        <section className="relative flex w-full min-h-0 flex-col overflow-hidden pt-14">
          {/* Top Header Navigation — Flush & Transparent like Gemini & ChatGPT */}
          <header className="absolute left-0 top-0 z-20 flex h-14 w-full shrink-0 items-center justify-between bg-transparent px-4">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setIsMobileSidebarOpen(true)}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main lg:hidden"
              >
                <Menu className="h-[18px] w-[18px]" />
              </button>

              {!isDesktopSidebarOpen && (
                <div className="hidden items-center gap-2.5 lg:flex animate-in fade-in duration-200">
                  <button
                    onClick={() => setIsDesktopSidebarOpen(true)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
                    title="Open sidebar"
                  >
                    <PanelLeftOpen className="h-[18px] w-[18px]" />
                  </button>
                  <div className="flex items-center gap-2">
                    <img src="/custom-logo.png" alt="MBD AI Logo" className="h-6 w-6 rounded-full object-cover shadow-xs border border-[var(--border-strong)]" />
                    <span className="text-sm font-bold tracking-wide text-main">MBD AI</span>
                  </div>
                </div>
              )}
            </div>

            {/* Right Header Toolbar (Share Pill, More Dropdown) */}
            <div className="flex items-center gap-2">
              {selectedChat && (
                <>
                  <button
                    onClick={() => shareChat(selectedChat.id)}
                    className="flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 py-1.5 text-xs font-semibold text-main transition-colors hover:bg-[var(--surface)] shadow-xs"
                    title="Share chat link"
                  >
                    <Share2 className="h-3.5 w-3.5 text-sky-400" />
                    <span>Share</span>
                  </button>

                  <div className="relative">
                    <button
                      onClick={() => setIsMoreMenuOpen((prev) => !prev)}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] text-soft transition-colors hover:bg-[var(--surface)] hover:text-main shadow-xs"
                      title="More options"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>

                    {isMoreMenuOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => setIsMoreMenuOpen(false)}
                        />
                        <div className="absolute right-0 top-10 z-50 min-w-[200px] rounded-2xl border border-[var(--border-strong)] bg-[var(--panel)] backdrop-blur-2xl p-1.5 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
                          <button
                            type="button"
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              createFreshChat();
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
                          >
                            <FileText className="h-4 w-4 text-soft" />
                            <span>View files in chat</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              togglePinChat(selectedChat.id);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
                          >
                            <Pin className="h-4 w-4 text-soft" />
                            <span>{selectedChat.isPinned ? "Unpin chat" : "Pin chat"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              exportChat(selectedChat);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
                          >
                            <Download className="h-4 w-4 text-soft" />
                            <span>Export chat</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              duplicateChat(selectedChat.id);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
                          >
                            <Copy className="h-4 w-4 text-soft" />
                            <span>Duplicate chat</span>
                          </button>

                          <div className="my-1 border-t border-[var(--border)]" />

                          <button
                            type="button"
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              deleteCurrentChat();
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/10"
                          >
                            <Trash2 className="h-4 w-4 text-red-400" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </header>

          {/* Status banner */}
          <div className="pointer-events-none absolute top-16 left-0 z-20 flex w-full flex-col items-center gap-2 px-4">
            {feedback ? (
              <div className="status-success pointer-events-auto rounded-full px-4 py-2 text-xs shadow-lg">
                {feedback}
              </div>
            ) : null}
            {error ? (
              <div className="status-danger pointer-events-auto rounded-full px-4 py-2 text-xs shadow-lg">
                {error}
              </div>
            ) : null}
          </div>

          {/* Main Chat Stream View */}
          <div className={cn("flex-1 overflow-y-auto px-4 no-scrollbar flex flex-col", !selectedChat ? "justify-center items-center pb-20 pt-0 min-h-[calc(100vh-8rem)]" : "pb-44 pt-20")}>
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
              {!selectedChat ? (
                /* 1:1 Perfectly Centered Hero State */
                <div className="flex flex-col items-center justify-center w-full my-auto animate-in fade-in duration-500">
                  <h1 className="mb-10 text-center text-3xl font-normal tracking-tight text-main sm:text-4xl">
                    Hi {firstName}, let&apos;s get started
                  </h1>

                  {/* System Alert Card — API Key Not Configured */}
                  {!aiConfigured && (
                    <div className="w-full max-w-2xl mb-6 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 flex items-start gap-3 animate-in fade-in slide-in-from-top-2 duration-300">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/15">
                        <AlertCircle className="h-4.5 w-4.5 text-amber-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold text-amber-500">API Key Required</h4>
                        <p className="text-[11px] text-soft mt-0.5 leading-relaxed">
                          Configure your OpenRouter API key to start chatting with AI models. Without a key, MBD AI cannot process your requests.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsTab("api");
                          setIsSettingsOpen(true);
                        }}
                        className="shrink-0 flex items-center gap-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 px-3 py-1.5 text-[11px] font-bold text-amber-600 hover:bg-amber-500/25 transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Configure API Key</span>
                      </button>
                    </div>
                  )}

                  {/* 1:1 Gemini Input Container with Model Selector Embedded on Right Side */}
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className="w-full max-w-2xl mb-8 relative"
                  >
                    {isDraggingFile && (
                      <div className="absolute inset-0 z-30 flex items-center justify-center rounded-full border-2 border-dashed border-sky-400 bg-sky-500/10 backdrop-blur-xs font-semibold text-sky-400">
                        Drop files or images here...
                      </div>
                    )}

                    <div className="relative flex items-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] backdrop-blur-xl p-2 shadow-xl transition-all focus-within:border-[var(--border-strong)] focus-within:ring-2 focus-within:ring-sky-500/20">
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setIsPlusMenuOpen(!isPlusMenuOpen)}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-soft transition-colors hover:bg-[var(--surface-muted)] hover:text-main ml-1"
                          title="Add tools, files, or connectors"
                        >
                          <Plus className="h-5 w-5" />
                        </button>

                        {/* Plus Action Menu Dropdown (Matches Images 2, 3, 4 Reference UIs) */}
                        {isPlusMenuOpen && (
                          <>
                            <div className="fixed inset-0 z-[990]" onClick={() => setIsPlusMenuOpen(false)} />
                            <div className="absolute left-0 bottom-full mb-2.5 w-72 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-2 shadow-2xl backdrop-blur-3xl animate-in zoom-in-95 duration-150 z-[999] space-y-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsPlusMenuOpen(false);
                                  fileInputRef.current?.click();
                                }}
                                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-main hover:bg-[var(--surface-soft)] transition-colors"
                              >
                                <div className="flex items-center gap-2.5">
                                  <Paperclip className="h-4 w-4 text-[var(--accent)]" />
                                  <div>
                                    <div>Upload files or photos</div>
                                    <div className="text-[10px] text-soft/80 font-normal">From computer or device</div>
                                  </div>
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setIsPlusMenuOpen(false);
                                  setIsSettingsOpen(true);
                                }}
                                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-main hover:bg-[var(--surface-soft)] transition-colors"
                              >
                                <div className="flex items-center gap-2.5">
                                  <FolderPlus className="h-4 w-4 text-sky-400" />
                                  <div>
                                    <div>Add from Library</div>
                                    <div className="text-[10px] text-soft/80 font-normal">Browse models & resources</div>
                                  </div>
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setIsPlusMenuOpen(false);
                                  setMode("coding");
                                }}
                                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-main hover:bg-[var(--surface-soft)] transition-colors"
                              >
                                <div className="flex items-center gap-2.5">
                                  <Sparkles className="h-4 w-4 text-purple-400" />
                                  <div>
                                    <div>Coding Assistant</div>
                                    <div className="text-[10px] text-soft/80 font-normal">Code generation & debugging</div>
                                  </div>
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setIsPlusMenuOpen(false);
                                  setMode("productivity");
                                }}
                                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-main hover:bg-[var(--surface-soft)] transition-colors"
                              >
                                <div className="flex items-center gap-2.5">
                                  <Globe className="h-4 w-4 text-purple-400" />
                                  <div>
                                    <div>Deep Research</div>
                                    <div className="text-[10px] text-soft/80 font-normal">Multi-source web search &amp; deep analysis</div>
                                  </div>
                                </div>
                              </button>
                            </div>
                          </>
                        )}
                      </div>

                      {isListening && (
                        <div className="absolute top-[-36px] left-3 z-10 flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-xs font-bold text-red-500 backdrop-blur-md animate-pulse">
                          <Mic className="h-3.5 w-3.5" />
                          <span>Listening... Speak now</span>
                        </div>
                      )}

                      <input
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            sendMessage();
                          }
                        }}
                        placeholder={`Ask ${currentUser.aiName}...`}
                        className="w-full bg-transparent py-2.5 pl-3 pr-40 text-[15px] leading-relaxed text-main outline-none placeholder:text-[#5C5C5C]"
                      />

                      {/* Right Control Group: Multi-Model Orchestration Panel + Mic Icon + Send/Stop Arrow */}
                      <div className="absolute right-3 flex items-center gap-2">
                        <OrchestrationPanel
                          availableModels={allAvailableModels}
                          selectedModels={selectedModels}
                          onSelectedModelsChange={(models) => {
                            setSelectedModels(models);
                            if (models.length > 0) setSelectedModel(models[0]);
                          }}
                          orchestrationMode={orchestrationMode}
                          onOrchestrationModeChange={setOrchestrationMode}
                          onOpenModelLibrary={() => setIsSettingsOpen(true)}
                        />

                        <button
                          type="button"
                          onClick={toggleVoiceInput}
                          className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-full transition-all",
                            isListening
                              ? "bg-red-500/20 text-red-500 animate-pulse"
                              : "text-soft hover:bg-[var(--surface-muted)] hover:text-main"
                          )}
                          title="Voice input"
                        >
                          {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                        </button>

                        {isStreaming ? (
                          <button
                            type="button"
                            onClick={stopGeneration}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/20 text-red-400 border border-red-500/40 transition-opacity hover:opacity-80 shadow-xs"
                            title="Stop generating"
                          >
                            <Square className="h-3.5 w-3.5 fill-current" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => sendMessage()}
                            disabled={!draft.trim() && attachments.length === 0}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-white font-bold shadow-xs transition-all hover:opacity-90 disabled:opacity-20"
                            title="Send message"
                          >
                            <Send className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* STARTER PROMPT SUGGESTION CARDS GRID (NEW - Eliminates Empty White Space) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full text-left">
                      {[
                        {
                          icon: Code2,
                          title: "Compare React vs. Vue",
                          desc: "Architecture, state management & performance benchmark",
                          prompt: "Compare React vs. Vue in terms of architecture, rendering performance, state management, and ecosystem maturity.",
                          color: "text-purple-500",
                          bg: "bg-purple-500/10 border-purple-500/20",
                        },
                        {
                          icon: FileText,
                          title: "Summarize a complex PDF",
                          desc: "Extract key insights, executive summary & action items",
                          prompt: "Summarize the key findings, data points, and executive takeaways from a complex technical whitepaper or PDF document.",
                          color: "text-emerald-500",
                          bg: "bg-emerald-500/10 border-emerald-500/20",
                        },
                        {
                          icon: Mail,
                          title: "Draft a marketing email",
                          desc: "High-converting product launch & feature announcement",
                          prompt: "Draft a high-converting product launch announcement email for a developer SaaS product highlighting key features and CTAs.",
                          color: "text-amber-500",
                          bg: "bg-amber-500/10 border-amber-500/20",
                        },
                        {
                          icon: Atom,
                          title: "Explain quantum physics",
                          desc: "Clear, simple breakdown for non-technical readers",
                          prompt: "Explain the fundamental principles of quantum physics (superposition, entanglement) in clear, simple everyday analogies.",
                          color: "text-sky-500",
                          bg: "bg-sky-500/10 border-sky-500/20",
                        },
                      ].map((card, idx) => {
                        const Icon = card.icon;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setDraft(card.prompt);
                              sendMessage(card.prompt);
                            }}
                            className="group flex flex-col items-start p-3.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)]/60 text-left transition-all hover:-translate-y-0.5 hover:border-purple-500/40 hover:bg-[var(--surface)] hover:shadow-md cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 mb-1">
                              <div className={cn("flex h-7 w-7 items-center justify-center rounded-lg border", card.bg, card.color)}>
                                <Icon className="h-4 w-4" />
                              </div>
                              <span className="text-xs font-bold text-main group-hover:text-purple-600 transition-colors">
                                {card.title}
                              </span>
                            </div>
                            <p className="text-[11.5px] text-soft/80 leading-relaxed pl-9">
                              {card.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                selectedChat.messages.map((message) => {
                  const isAssistant = message.role === "assistant";
                  const isLatest = latestAssistant?.id === message.id;
                  const isSystemNotice = isAssistant && (
                    message.content.includes("offline preview mode") ||
                    message.content.includes("API key") ||
                    message.content.includes("Unconfigured")
                  );

                  if (isSystemNotice) {
                    return (
                      <div key={message.id} className="w-full my-3">
                        <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--panel)]/85 backdrop-blur-xl p-4.5 space-y-2.5 shadow-lg font-sans text-main">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="flex items-center gap-1.5 rounded-full bg-purple-500/10 border border-purple-500/25 px-2.5 py-0.5 text-xs font-bold text-purple-600 dark:text-purple-400">
                                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                <span>System Notice</span>
                              </span>
                              <span className="text-xs font-bold text-main hidden sm:inline">Workspace Setup &amp; Model Configuration</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIsSettingsOpen(true)}
                              className="rounded-xl bg-purple-600 hover:bg-purple-700 text-white px-3.5 py-1.5 text-xs font-bold transition-all shadow-md shadow-purple-600/20 shrink-0"
                            >
                              + Configure Model &amp; API Key
                            </button>
                          </div>
                          <p className="text-xs text-soft leading-relaxed font-medium">{message.content}</p>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={message.id}
                      className={cn("group flex w-full", isAssistant ? "justify-start" : "justify-end")}
                    >
                      <article
                        className={cn(
                          "transition-all",
                          isAssistant
                            ? "w-full text-main px-1 py-1"
                            : "max-w-[85%] rounded-3xl rounded-tr-sm border border-[var(--border-strong)] bg-[var(--user-bg)] text-[var(--user-text)] px-5 py-3 shadow-xs font-medium"
                        )}
                      >
                        {isAssistant && (
                          <div className="mb-3 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-soft)]">
                                <MbdLogo className="h-3.5 w-3.5 text-sky-400" />
                              </div>
                              <span className="text-[13px] font-semibold text-main">
                                {currentUser.aiName}
                              </span>
                              {message.model && (
                                <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[9.5px] font-medium text-soft">
                                  {MODEL_OPTIONS.find((m) => m.value === message.model)?.label || message.model}
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Render Attached Files inside Message */}
                        {message.attachments && message.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-2 mb-3">
                            {message.attachments.map((att) => (
                              <div
                                key={att.id}
                                className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-1.5 text-xs font-medium text-main"
                              >
                                {att.type === "image" ? (
                                  <ImageIcon className="h-4 w-4 text-sky-400" />
                                ) : (
                                  <FileText className="h-4 w-4 text-emerald-400" />
                                )}
                                <span className="truncate max-w-[160px]">{att.name}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {message.multiModelResults && message.multiModelResults.length > 0 && (
                          <MultiModelCardGrid results={message.multiModelResults} />
                        )}

                        {message.comparisonMatrix && message.comparisonMatrix.length > 0 && (
                          <ComparisonMatrixTable matrix={message.comparisonMatrix} />
                        )}

                        {message.synthesisContent && (
                          <SynthesizedBestAnswer synthesisContent={message.synthesisContent} results={message.multiModelResults} />
                        )}

                        {!message.multiModelResults && !message.synthesisContent && (
                          <div className="leading-relaxed space-y-2">
                            {message.sources && message.sources.length > 0 && (
                              <CitationsView sources={message.sources} />
                            )}
                            <FormattedContent content={message.content} />
                          </div>
                        )}

                        {isAssistant && isLatest && !isStreaming && (
                          <div className="relative mt-4 flex items-center gap-1 border-t border-[var(--border)]/50 pt-2.5 opacity-90 transition-opacity">
                            <button
                              onClick={() => copyMessageToClipboard(message.content, message.id)}
                              className="rounded-lg p-1.5 text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
                              title="Copy response"
                            >
                              {copiedMessageId === message.id ? (
                                <Check className="h-4 w-4 text-emerald-400" />
                              ) : (
                                <Copy className="h-4 w-4" />
                              )}
                            </button>

                            <button
                              onClick={() => speakMessage(message.content, message.id)}
                              className={cn(
                                "rounded-lg p-1.5 transition-colors",
                                isSpeakingMessageId === message.id
                                  ? "bg-sky-500/20 text-sky-400"
                                  : "text-soft hover:bg-[var(--surface-soft)] hover:text-main"
                              )}
                              title={isSpeakingMessageId === message.id ? "Stop audio" : "Read aloud"}
                            >
                              {isSpeakingMessageId === message.id ? (
                                <VolumeX className="h-4 w-4 text-sky-400 animate-pulse" />
                              ) : (
                                <Volume2 className="h-4 w-4" />
                              )}
                            </button>

                            <button
                              onClick={() =>
                                setAssistantFeedback(message.id, message.feedback === "up" ? null : "up")
                              }
                              className={cn(
                                "rounded-lg p-1.5 transition-colors",
                                message.feedback === "up"
                                  ? "bg-emerald-500/10 text-emerald-500"
                                  : "text-soft hover:bg-[var(--surface-soft)] hover:text-main"
                              )}
                              title="Good response"
                            >
                              <ThumbsUp className="h-4 w-4" />
                            </button>

                            <button
                              onClick={() =>
                                setAssistantFeedback(message.id, message.feedback === "down" ? null : "down")
                              }
                              className={cn(
                                "rounded-lg p-1.5 transition-colors",
                                message.feedback === "down"
                                  ? "bg-red-500/10 text-red-400"
                                  : "text-soft hover:bg-[var(--surface-soft)] hover:text-main"
                              )}
                              title="Poor response"
                            >
                              <ThumbsDown className="h-4 w-4" />
                            </button>

                            <button
                              onClick={() => runAssistantAction("regenerate")}
                              className="rounded-lg p-1.5 text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
                              title="Regenerate response"
                            >
                              <RefreshCcw className="h-4 w-4" />
                            </button>

                            {/* Response Tuning Popup */}
                            <div className="relative">
                              <button
                                onClick={() =>
                                  setIsTuningMenuOpen((prev) => (prev === message.id ? null : message.id))
                                }
                                className="rounded-lg p-1.5 text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
                                title="Tune response length"
                              >
                                <SlidersHorizontal className="h-4 w-4" />
                              </button>

                              {isTuningMenuOpen === message.id && (
                                <>
                                  <div className="fixed inset-0 z-[990]" onClick={() => setIsTuningMenuOpen(null)} />
                                  <div className="absolute bottom-[calc(100%+6px)] left-0 z-[999] w-36 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--panel)] p-1 shadow-xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150">
                                    <button
                                      onClick={() => runAssistantAction("shorter")}
                                      className="w-full rounded-lg px-3 py-1.5 text-left text-xs text-soft hover:bg-[var(--surface-soft)] hover:text-main"
                                    >
                                      Make shorter
                                    </button>
                                    <button
                                      onClick={() => runAssistantAction("detailed")}
                                      className="w-full rounded-lg px-3 py-1.5 text-left text-xs text-soft hover:bg-[var(--surface-soft)] hover:text-main"
                                    >
                                      Make detailed
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>

                            {/* Version Branching Control Bar */}
                            <div className="flex items-center gap-1 font-mono text-[11px] text-soft border border-[var(--border)] bg-[var(--surface-soft)]/80 px-2 py-0.5 rounded-lg shadow-2xs">
                              <button
                                type="button"
                                onClick={() => runAssistantAction("regenerate")}
                                className="hover:text-main transition-colors p-0.5 rounded"
                                title="Previous version"
                              >
                                <ChevronLeft className="h-3 w-3" />
                              </button>
                              <span className="font-semibold text-main/90 px-0.5">
                                {message.currentVersionIndex || 1} / {message.versionCount || 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => runAssistantAction("regenerate")}
                                className="hover:text-main transition-colors p-0.5 rounded"
                                title="Next version"
                              >
                                <ChevronRight className="h-3 w-3" />
                              </button>
                            </div>

                            {(message.tokens || message.latencyMs) && (
                              <div className="ml-auto flex items-center gap-1.5 font-mono text-[10.5px] text-soft/80 bg-[var(--surface-soft)]/70 px-2.5 py-0.5 rounded-lg border border-[var(--border)]/50">
                                {message.tokens && <span>{message.tokens} tokens</span>}
                                {message.tokens && message.latencyMs && <span>•</span>}
                                {message.latencyMs && <span>{(message.latencyMs / 1000).toFixed(2)}s</span>}
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    </div>
                  );
                })
              )}

              {isStreaming && (
                <div className="flex w-full justify-start">
                  <article className="w-full text-main px-1 py-1">
                    <div className="mb-3 flex items-center gap-2">
                      <div className="flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-soft)]">
                        <MbdLogo className="h-3.5 w-3.5 text-sky-400" />
                      </div>
                      <span className="text-[13px] font-semibold text-main">{currentUser.aiName}</span>
                    </div>

                    {activeMultiResults.length > 0 ? (
                      <MultiModelCardGrid results={activeMultiResults} />
                    ) : (
                      <div className="leading-relaxed">
                        <FormattedContent content={streamingContent || "Thinking..."} />
                        <span className="ml-1.5 inline-block h-4 w-1.5 animate-pulse bg-sky-400" />
                      </div>
                    )}

                    {activeComparisonMatrix && (
                      <ComparisonMatrixTable matrix={activeComparisonMatrix} />
                    )}

                    {activeSynthesis && (
                      <SynthesizedBestAnswer synthesisContent={activeSynthesis} results={activeMultiResults} />
                    )}
                  </article>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Bottom Composer (When active chat is open) */}
          {selectedChat && (
            <div className="absolute bottom-0 left-0 z-20 w-full bg-gradient-to-t from-[var(--bg-start)] via-[var(--bg-start)]/90 to-transparent px-4 pb-6 pt-12">
              <div className="mx-auto w-full max-w-3xl">
                <div className="relative flex flex-col rounded-3xl border border-[var(--border-strong)] bg-[var(--surface-soft)] backdrop-blur-xl shadow-lg transition-all focus-within:border-[var(--border-strong)] focus-within:ring-2 focus-within:ring-sky-500/20 p-1.5">
                  {/* Attachment Previews Bar */}
                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 px-3 pt-2 pb-1">
                      {attachments.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-main shadow-xs"
                        >
                          {att.type === "image" ? (
                            <ImageIcon className="h-3.5 w-3.5 text-sky-400" />
                          ) : (
                            <FileText className="h-3.5 w-3.5 text-emerald-400" />
                          )}
                          <span className="max-w-[140px] truncate text-[11.5px] font-medium">{att.name}</span>
                          <button
                            type="button"
                            onClick={() => removeAttachment(att.id)}
                            className="text-soft hover:text-red-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-soft transition-colors hover:bg-[var(--surface-muted)] hover:text-main ml-1 mb-1.5"
                      title="Attach files or images"
                    >
                      <Plus className="h-5 w-5" />
                    </button>

                    <textarea
                      ref={textareaRef}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={handleComposerKeyDown}
                      rows={1}
                      placeholder={`Ask ${currentUser.aiName}...`}
                      className="max-h-[200px] w-full resize-none bg-transparent py-3.5 pl-3 pr-44 text-[15px] leading-relaxed text-main outline-none placeholder:text-[#5C5C5C] no-scrollbar overflow-y-auto"
                    />

                    <div className="absolute bottom-2.5 right-2.5 flex items-center gap-2">
                      <OrchestrationPanel
                        availableModels={allAvailableModels}
                        selectedModels={selectedModels}
                        onSelectedModelsChange={(models) => {
                          setSelectedModels(models);
                          if (models.length > 0) setSelectedModel(models[0]);
                        }}
                        orchestrationMode={orchestrationMode}
                        onOrchestrationModeChange={setOrchestrationMode}
                        onOpenModelLibrary={() => setIsSettingsOpen(true)}
                      />

                      <button
                        type="button"
                        onClick={toggleVoiceInput}
                        className={cn(
                          "flex h-8 w-8 items-center justify-center rounded-full transition-all",
                          isListening
                            ? "bg-red-500/20 text-red-500 animate-pulse"
                            : "text-soft hover:bg-[var(--surface-muted)] hover:text-main"
                        )}
                        title={isListening ? "Listening... click to stop" : "Voice input"}
                      >
                        {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                      </button>

                      {isStreaming ? (
                        <button
                          type="button"
                          onClick={stopGeneration}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/20 text-red-400 border border-red-500/40 transition-opacity hover:opacity-80 shadow-xs"
                          title="Stop generating"
                        >
                          <Square className="h-3.5 w-3.5 fill-current" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => sendMessage()}
                          disabled={isPending || (!draft.trim() && attachments.length === 0)}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-white font-bold shadow-xs transition-all hover:opacity-90 disabled:opacity-20"
                          title="Send message"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <p className="mt-2.5 text-center text-[11px] font-medium text-soft/50">
                  MBD AI can make mistakes. Verify critical details.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 1:1 Gemini Settings Popover & Submenu Flyouts */}
      {isSettingsMenuOpen && (
        <>
          {/* Backdrop overlay to dismiss popover & flyouts */}
          <div
            className="fixed inset-0 z-[99997] bg-black/10 transition-opacity"
            onClick={() => {
              setIsSettingsMenuOpen(false);
              setActiveFlyout("none");
            }}
          />

          {/* Main Popover Menu — Floats beside sidebar so chat history remains 100% visible */}
          <div
            className={cn(
              "fixed bottom-14 z-[99998] w-64 rounded-[26px] border border-[var(--border-strong)] bg-[var(--panel)] p-2 shadow-2xl animate-in fade-in zoom-in-95 duration-150",
              isDesktopSidebarOpen ? "lg:left-[265px] left-4" : "lg:left-[68px] left-4"
            )}
          >
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setIsSettingsMenuOpen(false);
                  setActiveFlyout("none");
                  setIsSearchOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
              >
                <History className="h-4 w-4 text-soft" />
                <span>Activity & History</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsSettingsMenuOpen(false);
                  setActiveFlyout("none");
                  setSettingsTab("memory");
                  setIsSettingsOpen(true);
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
              >
                <div className="flex items-center gap-3">
                  <Brain className="h-4 w-4 text-soft" />
                  <span>Personal Intelligence</span>
                </div>
                <span className="h-2 w-2 rounded-full bg-sky-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsSettingsMenuOpen(false);
                  setActiveFlyout("none");
                  setSettingsTab("api");
                  setIsSettingsOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
              >
                <Cpu className="h-4 w-4 text-soft" />
                <span>API & OpenRouter Key</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsSettingsMenuOpen(false);
                  setActiveFlyout("none");
                  setSettingsTab("appearance");
                  setIsSettingsOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
              >
                <Palette className="h-4 w-4 text-soft" />
                <span>Appearance &amp; Theme</span>
              </button>


              <button
                type="button"
                onClick={() => {
                  setIsSettingsMenuOpen(false);
                  setActiveFlyout("none");
                  setSettingsTab("general");
                  setIsSettingsOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
              >
                <Settings className="h-4 w-4 text-soft" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsSettingsMenuOpen(false);
                  setActiveFlyout("none");
                  setFeedback("Feedback dialog ready.");
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
              >
                <MessageSquarePlus className="h-4 w-4 text-soft" />
                <span>Send feedback</span>
              </button>

              {/* Help Row with ChevronRight -> opens Help Flyout */}
              <button
                type="button"
                onMouseEnter={() => setActiveFlyout("help")}
                onClick={() => setActiveFlyout((prev) => (prev === "help" ? "none" : "help"))}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors",
                  activeFlyout === "help"
                    ? "bg-[var(--surface-soft)] text-main font-semibold"
                    : "text-soft hover:bg-[var(--surface-soft)] hover:text-main"
                )}
              >
                <div className="flex items-center gap-3">
                  <HelpCircle className="h-4 w-4 text-soft" />
                  <span>Help</span>
                </div>
                <ChevronRight className="h-4 w-4 text-soft/60" />
              </button>

              <div className="my-1.5 border-t border-[var(--border)]" />

              <div className="px-3 py-1 text-[11px] text-soft/60">
                <p className="font-semibold text-main/80">India • Local session</p>
                <p className="text-[10px]">MBD AI Workspace v2.0</p>
              </div>

              <div className="my-1 border-t border-[var(--border)]" />

              <button
                type="button"
                onClick={() => {
                  setIsSettingsMenuOpen(false);
                  setActiveFlyout("none");
                  setIsLogoutModalOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/10"
              >
                <LogOut className="h-4 w-4 text-red-400" />
                <span>Log out</span>
              </button>
            </div>
          </div>


          {/* Help Flyout Submenu (Aligned to the right of Help option) */}
          {activeFlyout === "help" && (
            <div
              className={cn(
                "fixed bottom-16 z-[99999] min-w-[180px] rounded-2xl border border-[var(--border-strong)] bg-[var(--panel)] backdrop-blur-2xl p-2 shadow-2xl animate-in fade-in slide-in-from-left-2 duration-150 space-y-1",
                isDesktopSidebarOpen ? "lg:left-[525px] left-[272px]" : "lg:left-[328px] left-[272px]"
              )}
            >
              <button
                type="button"
                onClick={() => {
                  setActiveFlyout("none");
                  setIsSettingsMenuOpen(false);
                  setFeedback("Help Centre is ready.");
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
              >
                <HelpCircle className="h-4 w-4 text-soft" />
                <span>Help Centre</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveFlyout("none");
                  setIsSettingsMenuOpen(false);
                  setSettingsTab("privacy");
                  setIsSettingsOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
              >
                <Shield className="h-4 w-4 text-soft" />
                <span>Privacy & Security</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* ChatGPT / Claude Style Command Palette Search Modal */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-[999999] flex items-start justify-center pt-20 px-4 bg-black/20 animate-in fade-in duration-150">
          <div
            className="fixed inset-0"
            onClick={() => {
              setIsSearchOpen(false);
              setHistoryQuery("");
            }}
          />
          <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-[26px] border border-[var(--border-strong)] bg-[var(--panel)] shadow-2xl animate-in zoom-in-95 duration-150">
            {/* Search Bar Input Header */}
            <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5 bg-[var(--surface-soft)]/50">
              <Search className="h-4 w-4 shrink-0 text-soft" />
              <input
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Search chats..."
                autoFocus
                className="w-full bg-transparent text-sm font-medium text-main placeholder:text-soft/60 outline-none"
              />
              {historyQuery && (
                <button
                  type="button"
                  onClick={() => setHistoryQuery("")}
                  className="rounded-lg p-1 text-soft hover:text-main hover:bg-[var(--surface-soft)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <kbd className="hidden sm:inline-block rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-soft/70">
                ESC
              </kbd>
            </div>

            {/* Results Header & Scrollable List */}
            <div className="max-h-[380px] overflow-y-auto p-2 no-scrollbar">
              <p className="px-3 pb-2 pt-2 text-[10.5px] font-bold uppercase tracking-wider text-soft/60">
                {historyQuery ? "Search Results" : "Recent Chats"}
              </p>

              {filteredChats.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-soft/60">
                  No chats found matching &ldquo;{historyQuery}&rdquo;
                </div>
              ) : (
                <div className="space-y-1">
                  {filteredChats.map((chat) => {
                    const isSelected = selectedChatId === chat.id;
                    return (
                      <button
                        key={chat.id}
                        type="button"
                        onClick={() => {
                          setSelectedChatId(chat.id);
                          setIsSearchOpen(false);
                          setHistoryQuery("");
                        }}
                        className={cn(
                          "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition-colors",
                          isSelected
                            ? "bg-[var(--surface-soft)] text-main font-semibold"
                            : "text-soft hover:bg-[var(--surface-soft)]/70 hover:text-main"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <MessageSquarePlus className="h-4 w-4 shrink-0 text-soft" />
                          <span className="truncate">{chat.title}</span>
                        </div>
                        <span className="text-[10.5px] text-soft/60 shrink-0 ml-3 font-mono">
                          {formatTimestamp(chat.updatedAt)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Multi-Tab Settings Modal */}
      <SettingsModal
        user={currentUser}
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onUserUpdate={setCurrentUser}
        aiConfigured={aiConfigured}
        initialTab={settingsTab}
      />

      {/* Logout Confirmation Modal */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl border border-[var(--border-strong)] bg-[var(--panel)] backdrop-blur-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-200 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-400">
              <LogOut className="h-6 w-6" />
            </div>

            <h3 className="text-lg font-bold tracking-tight text-main mb-2">
              Log out of MBD AI?
            </h3>
            <p className="text-xs leading-relaxed text-soft mb-6">
              Are you sure you want to log out? You will need to sign in again to access your saved chats and preferences.
            </p>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] py-2.5 text-xs font-semibold text-main transition-colors hover:bg-[var(--surface-muted)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsLogoutModalOpen(false);
                  logout();
                }}
                className="flex-1 rounded-full bg-red-600 py-2.5 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-red-500 active:scale-95"
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}