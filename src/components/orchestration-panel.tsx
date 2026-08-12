"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Cpu,
  Plus,
} from "lucide-react";

import type { ModelOption, OrchestrationMode } from "@/lib/types";
import { cn } from "@/lib/utils";

interface OrchestrationPanelProps {
  availableModels: ModelOption[];
  selectedModels: string[];
  onSelectedModelsChange: (models: string[]) => void;
  orchestrationMode: OrchestrationMode;
  onOrchestrationModeChange: (mode: OrchestrationMode) => void;
  onOpenModelLibrary?: () => void;
}

export function OrchestrationPanel({
  availableModels,
  selectedModels,
  onSelectedModelsChange,
  orchestrationMode,
  onOrchestrationModeChange,
  onOpenModelLibrary,
}: OrchestrationPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  const activeModelObj = availableModels.find((m) => selectedModels.includes(m.value) || m.value === selectedModels[0]) || availableModels[0];

  const triggerText =
    selectedModels.length > 1
      ? `Models (${selectedModels.length})`
      : activeModelObj?.label || "Select Model";

  function toggleModel(modelValue: string) {
    if (selectedModels.includes(modelValue)) {
      if (selectedModels.length === 1) return;
      onSelectedModelsChange(selectedModels.filter((m) => m !== modelValue));
    } else {
      onSelectedModelsChange([...selectedModels, modelValue]);
    }
  }

  return (
    <div className="relative inline-block text-left z-30">
      {/* Selector Trigger Button (Matches Image 3 Antigravity Reference UI) */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)]/60 px-3 py-1.5 text-xs font-semibold text-main transition-all hover:bg-[var(--surface-muted)] shadow-xs"
      >
        <span className="font-semibold truncate max-w-[160px]">{triggerText}</span>
        <ChevronDown className="h-3.5 w-3.5 text-soft shrink-0" />
      </button>

      {/* Popover Card (Matches Image 3 Reference UI 1:1 - Clean, Spacious, Elegant) */}
      {isOpen && (
        <>
          <div className="fixed inset-0 z-[990]" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 bottom-full mb-2 w-80 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-3 shadow-2xl backdrop-blur-3xl animate-in zoom-in-95 duration-150 z-[999] space-y-2.5">
          {/* Header (Title is "Models") */}
          <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
            <span className="text-xs font-bold text-main">Models</span>
            {onOpenModelLibrary && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenModelLibrary();
                }}
                className="flex items-center gap-1 rounded-lg bg-[var(--accent)]/15 px-2.5 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors"
              >
                <Plus className="h-3 w-3" />
                <span>Add Model</span>
              </button>
            )}
          </div>

          {/* User Models List (Matching Image 3 spacing, labels, and badges 1:1) */}
          <div className="space-y-1">
            <div className="max-h-64 overflow-y-auto space-y-1.5 no-scrollbar py-1">
              {availableModels.length === 0 ? (
                <div className="p-4 text-center space-y-2">
                  <Cpu className="mx-auto h-6 w-6 text-soft/50" />
                  <p className="text-xs text-soft">No models added yet.</p>
                  {onOpenModelLibrary && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        onOpenModelLibrary();
                      }}
                      className="rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs"
                    >
                      + Add Your First Model
                    </button>
                  )}
                </div>
              ) : (
                availableModels.map((opt) => {
                  const isChecked = selectedModels.includes(opt.value);

                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleModel(opt.value)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-all",
                        isChecked
                          ? "bg-[var(--surface-soft)] text-main font-bold shadow-2xs"
                          : "text-soft hover:bg-[var(--surface-soft)]/60 hover:text-main"
                      )}
                    >
                      <div className="flex items-center gap-2 truncate pr-2">
                        <span className="text-xs font-semibold text-main truncate">{opt.label}</span>
                        {opt.badge && (
                          <span className="rounded-md bg-[var(--surface-muted)] px-1.5 py-0.5 text-[9.5px] font-medium text-soft">
                            {opt.badge}
                          </span>
                        )}
                      </div>

                      {/* Right Checkbox Selection */}
                      <div
                        className={cn(
                          "flex h-4.5 w-4.5 items-center justify-center rounded-md border transition-all shrink-0",
                          isChecked
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-xs"
                            : "border-[var(--border-strong)] bg-transparent"
                        )}
                      >
                        {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Footer Action */}
          {onOpenModelLibrary && (
            <div className="pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenModelLibrary();
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-semibold text-soft hover:bg-[var(--surface-soft)] hover:text-main transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Manage / Add Models...</span>
                </div>
                <ChevronRight className="h-3.5 w-3.5 text-soft" />
              </button>
            </div>
          )}
        </div>
        </>
      )}
    </div>
  );
}
