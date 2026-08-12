"use client";

import {
  Mic,
  MicOff,
  Paperclip,
  Send,
  Square,
  X,
} from "lucide-react";
import { OrchestrationPanel } from "@/components/orchestration-panel";
import { chatModeOptions } from "@/lib/mdb";
import type { Attachment, ChatMode, ModelOption, OrchestrationMode } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useRef, type ChangeEvent, type KeyboardEvent } from "react";

interface WorkspaceComposerProps {
  inputMessage: string;
  onInputChange: (val: string) => void;
  onSendMessage: () => void;
  onStopStreaming: () => void;
  isStreaming: boolean;
  mode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
  availableModels: ModelOption[];
  selectedModels: string[];
  onSelectedModelsChange: (models: string[]) => void;
  orchestrationMode: OrchestrationMode;
  onOrchestrationModeChange: (mode: OrchestrationMode) => void;
  onOpenModelLibrary: () => void;
  attachments: Attachment[];
  onAddAttachments: (files: File[]) => void;
  onRemoveAttachment: (id: string) => void;
  isListening: boolean;
  onToggleVoice: () => void;
  voiceSupported: boolean;
}

export function WorkspaceComposer({
  inputMessage,
  onInputChange,
  onSendMessage,
  onStopStreaming,
  isStreaming,
  mode,
  onModeChange,
  availableModels,
  selectedModels,
  onSelectedModelsChange,
  orchestrationMode,
  onOrchestrationModeChange,
  onOpenModelLibrary,
  attachments,
  onAddAttachments,
  onRemoveAttachment,
  isListening,
  onToggleVoice,
  voiceSupported,
}: WorkspaceComposerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (isStreaming) {
        onStopStreaming();
      } else {
        onSendMessage();
      }
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      onAddAttachments(Array.from(e.target.files));
      e.target.value = "";
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-4 shrink-0 font-sans">
      <div className="relative rounded-3xl border border-[var(--border-strong)] bg-[var(--panel)] backdrop-blur-2xl shadow-2xl p-3 transition-all">
        {/* Attachment Chips */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-2 px-2 pt-1">
            {attachments.map((file) => (
              <div
                key={file.id}
                className="flex items-center gap-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] px-3 py-1.5 text-xs text-main shadow-2xs"
              >
                <span className="font-semibold truncate max-w-[160px]">{file.name}</span>
                <span className="text-[10px] text-soft">({(file.size / 1024).toFixed(1)} KB)</span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(file.id)}
                  className="p-0.5 rounded-full text-soft hover:text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Textarea Input */}
        <textarea
          value={inputMessage}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask MDB anything... (Press Enter to send, Shift+Enter for new line)"
          rows={2}
          className="w-full resize-none bg-transparent px-3 py-2 text-sm text-main placeholder:text-soft/50 outline-none font-medium leading-relaxed"
        />

        {/* Bottom Toolbar & Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5 px-1">
          <div className="flex flex-wrap items-center gap-2">
            {/* File Picker Hidden Input */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-soft hover:bg-[var(--surface)] hover:text-main transition-colors"
              title="Attach File"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            {/* Voice Mic Toggle */}
            {voiceSupported && (
              <button
                type="button"
                onClick={onToggleVoice}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-xl transition-colors",
                  isListening
                    ? "bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse"
                    : "text-soft hover:bg-[var(--surface)] hover:text-main"
                )}
                title={isListening ? "Stop Listening" : "Voice Input"}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            )}

            {/* Multi-Model Orchestration Panel */}
            <OrchestrationPanel
              availableModels={availableModels}
              selectedModels={selectedModels}
              onSelectedModelsChange={onSelectedModelsChange}
              orchestrationMode={orchestrationMode}
              onOrchestrationModeChange={onOrchestrationModeChange}
              onOpenModelLibrary={onOpenModelLibrary}
            />

            {/* Chat Mode Selector Pills */}
            <div className="hidden sm:flex items-center gap-1 rounded-xl bg-[var(--surface)] border border-[var(--border)] p-1">
              {chatModeOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onModeChange(opt.value)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all capitalize",
                    mode === opt.value
                      ? "bg-[var(--accent)] text-white shadow-2xs"
                      : "text-soft hover:text-main"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Send / Stop Streaming Button */}
          <div>
            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                className="flex items-center gap-2 rounded-xl bg-red-500 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-red-600 active:scale-[0.98] transition-all"
              >
                <Square className="h-4 w-4" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSendMessage}
                disabled={!inputMessage.trim() && attachments.length === 0}
                className="flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white shadow-md hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-40 disabled:pointer-events-none"
              >
                <span>Send</span>
                <Send className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
