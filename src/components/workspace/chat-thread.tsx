"use client";

import {
  Check,
  ChevronRight,
  Copy,
  Download,
  Edit2,
  RefreshCcw,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from "lucide-react";
import { CitationsView } from "@/components/citations-view";
import { CodeArtifact } from "@/components/code-artifact";
import type { ComparisonRow, Message, MessageFeedback, ModelResponseResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useState } from "react";

interface ChatThreadProps {
  messages: Message[];
  isStreaming: boolean;
  streamingContent: string;
  activeMultiResults: ModelResponseResult[];
  activeSynthesis: string;
  activeComparisonMatrix: ComparisonRow[] | null;
  onCopyMessage: (text: string, id: string) => void;
  copiedMessageId: string | null;
  onSpeakMessage: (text: string, id: string) => void;
  isSpeakingMessageId: string | null;
  onFeedback: (messageId: string, feedback: MessageFeedback | null) => void;
  onRewrite: (action: "regenerate" | "shorter" | "detailed") => void;
}

export function FormattedContent({ content }: { content: string }) {
  if (!content) return null;

  // Split code blocks (```lang code ```)
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 leading-relaxed font-sans text-main">
      {parts.map((part, idx) => {
        if (part.startsWith("```") && part.endsWith("```")) {
          const match = part.match(/^```(\w+)?\n?([\s\S]*?)```$/);
          const lang = match?.[1] || "text";
          const code = match?.[2]?.trim() || "";
          return <CodeArtifact key={idx} code={code} language={lang} />;
        }

        // Split standard text into paragraphs
        const paragraphs = part.split("\n\n").filter(Boolean);
        return paragraphs.map((p, pIdx) => (
          <p key={`${idx}-${pIdx}`} className="text-sm font-normal text-main/90 leading-relaxed">
            {p}
          </p>
        ));
      })}
    </div>
  );
}

export function MultiModelCardGrid({
  results,
  onRetry,
}: {
  results: ModelResponseResult[];
  onRetry?: (model: string) => void;
}) {
  return (
    <div className="my-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 font-sans">
      {results.map((r) => {
        const isDone = r.status === "completed";
        const isFailed = r.status === "failed";
        const isStreaming = r.status === "streaming";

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

export function ComparisonMatrixTable({ matrix }: { matrix: ComparisonRow[] }) {
  return (
    <div className="my-4 overflow-x-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] p-3 font-sans">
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

export function SynthesizedBestAnswer({
  synthesisContent,
  results,
}: {
  synthesisContent: string;
  results?: ModelResponseResult[];
}) {
  const [showContributing, setShowContributing] = useState(false);

  return (
    <div className="my-4 rounded-2xl border border-[var(--accent)]/40 bg-[var(--surface-soft)] p-4 shadow-md space-y-3 font-sans">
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

export function ChatThread({
  messages,
  isStreaming,
  streamingContent,
  activeMultiResults,
  activeSynthesis,
  activeComparisonMatrix,
  onCopyMessage,
  copiedMessageId,
  onSpeakMessage,
  isSpeakingMessageId,
  onFeedback,
  onRewrite,
}: ChatThreadProps) {
  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6 max-w-4xl mx-auto w-full font-sans">
      {messages.map((msg, idx) => {
        const isUser = msg.role === "user";
        const isLastAssistant = !isUser && idx === messages.length - 1;

        return (
          <div
            key={msg.id}
            className={cn("flex flex-col gap-2 transition-all", isUser ? "items-end" : "items-start")}
          >
            {/* Sender Badge */}
            <div className="flex items-center gap-2 text-[11px] font-bold text-soft">
              <span>{isUser ? "You" : "MDB Assistant"}</span>
              {msg.model && (
                <span className="rounded-md bg-[var(--surface-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)] border border-[var(--border)]">
                  {msg.model}
                </span>
              )}
            </div>

            {/* Bubble Container */}
            <div
              className={cn(
                "rounded-3xl p-4 shadow-sm max-w-3xl border transition-all",
                isUser
                  ? "bg-[var(--accent)] text-white border-transparent"
                  : "bg-[var(--panel)] text-main border-[var(--border-strong)] backdrop-blur-xl"
              )}
            >
              {/* Attachments if user message */}
              {isUser && msg.attachments && msg.attachments.length > 0 && (
                <div className="flex flex-wrap gap-2.5 mb-2 pb-2 border-b border-white/20">
                  {msg.attachments.map((file) => {
                    const mediaSrc = file.url || file.dataUrl;
                    if (file.type === "image" && mediaSrc) {
                      return (
                        <div key={file.id} className="relative group overflow-hidden rounded-2xl border border-white/30 bg-black/20 max-w-[200px]">
                          <img
                            src={mediaSrc}
                            alt={file.name}
                            className="h-28 w-full object-cover transition-transform group-hover:scale-105"
                          />
                          <div className="p-1.5 text-[10px] font-semibold text-white/90 truncate bg-black/40 backdrop-blur-xs">
                            📷 {file.name}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <a
                        key={file.id}
                        href={mediaSrc || "#"}
                        target={mediaSrc ? "_blank" : undefined}
                        rel="noreferrer"
                        className="flex items-center gap-1.5 rounded-xl bg-white/20 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/30 transition-colors"
                      >
                        <span>📎 {file.name}</span>
                        <span className="opacity-70 text-[9.5px]">({(file.size / 1024).toFixed(1)} KB)</span>
                      </a>
                    );
                  })}
                </div>
              )}

              {/* Message Content */}
              {isUser ? (
                <p className="text-sm font-medium leading-relaxed whitespace-pre-wrap">{msg.content}</p>
              ) : (
                <FormattedContent content={msg.content} />
              )}

              {/* Multi-Model Grid / Matrix if present */}
              {msg.multiModelResults && msg.multiModelResults.length > 0 && (
                <MultiModelCardGrid results={msg.multiModelResults} />
              )}

              {msg.comparisonMatrix && msg.comparisonMatrix.length > 0 && (
                <ComparisonMatrixTable matrix={msg.comparisonMatrix} />
              )}

              {msg.synthesisContent && (
                <SynthesizedBestAnswer synthesisContent={msg.synthesisContent} />
              )}

              {/* Citations View if present */}
              {msg.sources && msg.sources.length > 0 && (
                <CitationsView sources={msg.sources} />
              )}
            </div>

            {/* Assistant Action Bar */}
            {!isUser && (
              <div className="flex items-center gap-1.5 text-xs text-soft px-1">
                {/* Copy Button */}
                <button
                  type="button"
                  onClick={() => onCopyMessage(msg.content, msg.id)}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-[var(--surface-soft)] hover:text-main transition-colors"
                  title="Copy message"
                >
                  {copiedMessageId === msg.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>

                {/* Speak TTS Button */}
                <button
                  type="button"
                  onClick={() => onSpeakMessage(msg.content, msg.id)}
                  className={cn(
                    "flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-[var(--surface-soft)] hover:text-main transition-colors",
                    isSpeakingMessageId === msg.id && "text-[var(--accent)] font-bold"
                  )}
                  title={isSpeakingMessageId === msg.id ? "Stop speaking" : "Listen message"}
                >
                  {isSpeakingMessageId === msg.id ? (
                    <VolumeX className="h-3.5 w-3.5 text-red-400" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>

                {/* Thumbs Up / Thumbs Down Feedback */}
                <button
                  type="button"
                  onClick={() => onFeedback(msg.id, msg.feedback === "up" ? null : "up")}
                  className={cn(
                    "p-1 rounded-lg hover:bg-[var(--surface-soft)] transition-colors",
                    msg.feedback === "up" ? "text-emerald-400 font-bold" : "text-soft hover:text-main"
                  )}
                  title="Helpful"
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onFeedback(msg.id, msg.feedback === "down" ? null : "down")}
                  className={cn(
                    "p-1 rounded-lg hover:bg-[var(--surface-soft)] transition-colors",
                    msg.feedback === "down" ? "text-red-400 font-bold" : "text-soft hover:text-main"
                  )}
                  title="Not helpful"
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                </button>

                {/* Model & Latency Metadata Badge */}
                {msg.model && (
                  <span className="ml-auto text-[10px] text-soft/60 font-mono flex items-center gap-1.5 bg-[var(--surface-soft)] px-2 py-0.5 rounded-full border border-[var(--border)]">
                    <span className="truncate max-w-[120px]">{msg.model.split("/").pop()}</span>
                    {msg.latencyMs && <span>• {msg.latencyMs}ms</span>}
                  </span>
                )}

                {/* Rewrite Controls for Latest Assistant Message */}
                {isLastAssistant && !isStreaming && (
                  <div className="flex items-center gap-1 border-l border-[var(--border)] pl-2 ml-1">
                    <button
                      type="button"
                      onClick={() => onRewrite("regenerate")}
                      className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-soft hover:bg-[var(--surface-soft)] hover:text-main transition-colors"
                      title="Regenerate reply"
                    >
                      <RefreshCcw className="h-3 w-3" />
                      <span>Regenerate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRewrite("shorter")}
                      className="rounded-lg px-2 py-1 text-[11px] font-semibold text-soft hover:bg-[var(--surface-soft)] hover:text-main transition-colors"
                    >
                      Shorter
                    </button>
                    <button
                      type="button"
                      onClick={() => onRewrite("detailed")}
                      className="rounded-lg px-2 py-1 text-[11px] font-semibold text-soft hover:bg-[var(--surface-soft)] hover:text-main transition-colors"
                    >
                      Detailed
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Active Streaming Buffer */}
      {isStreaming && (
        <div className="flex flex-col gap-2 items-start animate-in fade-in duration-200">
          <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--accent)]">
            <Sparkles className="h-3.5 w-3.5 animate-spin" />
            <span>MBD Assistant is thinking...</span>
          </div>

          {activeMultiResults.length > 0 ? (
            <MultiModelCardGrid results={activeMultiResults} />
          ) : (
            <div className="rounded-3xl p-4 bg-[var(--panel)] border border-[var(--accent)]/40 shadow-md max-w-3xl backdrop-blur-xl">
              <FormattedContent content={streamingContent} />
            </div>
          )}

          {activeComparisonMatrix && <ComparisonMatrixTable matrix={activeComparisonMatrix} />}
          {activeSynthesis && <SynthesizedBestAnswer synthesisContent={activeSynthesis} />}
        </div>
      )}
    </div>
  );
}
