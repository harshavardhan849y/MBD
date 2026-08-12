"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Cpu,
  Edit2,
  Loader2,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";

import {
  PROVIDER_PRESETS,
  filterPresetsBySearch,
  testModelConnection,
  type ModelPreset,
} from "@/lib/models-config";
import type { ModelOption, ModelStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ModelLibraryProps {
  models: ModelOption[];
  onModelsChange: (models: ModelOption[]) => void;
}

export function ModelLibrary({ models, onModelsChange }: ModelLibraryProps) {
  const [editingModel, setEditingModel] = useState<ModelOption | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deletingModel, setDeletingModel] = useState<ModelOption | null>(null);
  const [testingModelId, setTestingModelId] = useState<string | null>(null);
  const [testFeedback, setTestFeedback] = useState<{ id: string; message: string; success: boolean } | null>(null);

  // Add / Edit Form State — Flow Order: User Name First -> Provider / Model Selector -> Token Limit (90%)
  const [formLabel, setFormLabel] = useState("");
  const [formSearchQuery, setFormSearchQuery] = useState("");
  const [selectedPresetId, setSelectedPresetId] = useState<string>("");
  const [formValue, setFormValue] = useState("");
  const [formProvider, setFormProvider] = useState("OpenRouter");
  const [formContextWindow, setFormContextWindow] = useState("115k tokens (90% limit)");
  const [formDescription, setFormDescription] = useState("");
  const [capText, setCapText] = useState(true);
  const [capVision, setCapVision] = useState(true);
  const [capTools, setCapTools] = useState(true);
  const [capStreaming, setCapStreaming] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const filteredPresets = useMemo(() => {
    return filterPresetsBySearch(formSearchQuery);
  }, [formSearchQuery]);

  function openAddModal() {
    setEditingModel(null);
    setFormLabel("");
    setFormSearchQuery("");
    setSelectedPresetId("");
    setFormValue("");
    setFormProvider("OpenRouter");
    setFormContextWindow("115k tokens (90% limit)");
    setFormDescription("");
    setCapText(true);
    setCapVision(true);
    setCapTools(true);
    setCapStreaming(true);
    setFormError(null);
    setIsModalOpen(true);
  }

  function openEditModal(model: ModelOption) {
    setEditingModel(model);
    setFormLabel(model.label);
    setFormSearchQuery("");
    setSelectedPresetId("");
    setFormValue(model.value);
    setFormProvider(model.provider);
    setFormContextWindow(model.contextWindow || "115k tokens (90% limit)");
    setFormDescription(model.description || "");
    setCapText(model.capabilities?.text ?? true);
    setCapVision(model.capabilities?.vision ?? true);
    setCapTools(model.capabilities?.tools ?? true);
    setCapStreaming(model.capabilities?.streaming ?? true);
    setFormError(null);
    setIsModalOpen(true);
  }

  function handleSelectPreset(preset: ModelPreset) {
    setSelectedPresetId(preset.id);
    setFormProvider(preset.provider);
    setFormValue(preset.modelId);
    if (!formLabel.trim()) {
      setFormLabel(preset.label);
    }
    const formatted90 = `${Math.floor(preset.safetyTokenLimit / 1000)}k tokens (90% limit)`;
    setFormContextWindow(formatted90);
    setCapText(preset.capabilities.text);
    setCapVision(preset.capabilities.vision);
    setCapTools(preset.capabilities.tools);
    setCapStreaming(preset.capabilities.streaming);
  }

  function handleSaveModel() {
    if (!formLabel.trim() || !formValue.trim()) {
      setFormError("User Display Name and Model ID are required.");
      return;
    }

    const newModel: ModelOption = {
      id: editingModel?.id || `usr-${Date.now()}`,
      label: formLabel.trim(),
      value: formValue.trim(),
      provider: formProvider.trim() || "Custom",
      contextWindow: formContextWindow.trim() || "115k tokens (90% limit)",
      description: formDescription.trim() || "User configured model",
      badge: "Custom",
      status: "connected",
      capabilities: {
        text: capText,
        vision: capVision,
        tools: capTools,
        streaming: capStreaming,
      },
    };

    if (editingModel) {
      onModelsChange(models.map((m) => (m.value === editingModel.value ? newModel : m)));
    } else {
      onModelsChange([...models, newModel]);
    }

    setIsModalOpen(false);
  }

  function duplicateModel(model: ModelOption) {
    const dup: ModelOption = {
      ...model,
      id: `usr-${Date.now()}`,
      label: `${model.label} (Copy)`,
      value: `${model.value}-copy`,
      badge: "Copy",
    };
    onModelsChange([...models, dup]);
  }

  function toggleDisableModel(model: ModelOption) {
    const nextStatus: ModelStatus = model.status === "disabled" ? "connected" : "disabled";
    onModelsChange(models.map((m) => (m.value === model.value ? { ...m, status: nextStatus } : m)));
  }

  function confirmDeleteModel() {
    if (!deletingModel) return;
    onModelsChange(models.filter((m) => m.value !== deletingModel.value));
    setDeletingModel(null);
  }

  function clearAllModels() {
    onModelsChange([]);
  }

  async function runConnectionTest(model: ModelOption) {
    setTestingModelId(model.value);
    setTestFeedback(null);
    const res = await testModelConnection(model);
    setTestingModelId(null);
    setTestFeedback({ id: model.value, message: res.message, success: res.success });
    setTimeout(() => setTestFeedback(null), 4000);
  }

  return (
    <div className="space-y-4">
      {/* Top Header & Add Button */}
      <div className="flex items-center justify-between pb-1">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-soft">
            My Model Library ({models.length})
          </h4>
          <p className="text-[11px] text-soft/80">Configure models for your workspace</p>
        </div>
        <div className="flex items-center gap-2">
          {models.length > 0 && (
            <button
              type="button"
              onClick={clearAllModels}
              className="text-[11px] font-semibold text-soft hover:text-red-400 transition-colors"
            >
              Clear All
            </button>
          )}
          <button
            type="button"
            onClick={openAddModal}
            className="flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-90 transition-opacity"
          >
            <Plus className="h-4 w-4" />
            <span>Add Model</span>
          </button>
        </div>
      </div>

      {/* Model Cards Grid — Ultra Clean & Spacious */}
      {models.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-soft)]/20 p-6 text-center space-y-3">
          <Cpu className="mx-auto h-9 w-9 text-[var(--accent)]/70 animate-pulse" />
          <div className="space-y-1">
            <h5 className="text-sm font-bold text-main">Your Model Library is Empty</h5>
            <p className="text-xs text-soft max-w-sm mx-auto">
              Add custom models or tap popular presets below to populate your library in 1 click.
            </p>
          </div>

          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={openAddModal}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-90 transition-opacity"
            >
              + Add Custom Model
            </button>
          </div>

          {/* 1-Click Popular Model Preset Chips (Matching Landing Page Promise 100%) */}
          <div className="pt-2 border-t border-[var(--border)]">
            <p className="text-[11px] font-bold text-main mb-2">Quick Add Popular Models (1 Tap):</p>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {[
                PROVIDER_PRESETS.find((p) => p.id === "gemini-1.5-flash") || PROVIDER_PRESETS[0],
                PROVIDER_PRESETS.find((p) => p.id === "gpt-4o") || PROVIDER_PRESETS[3],
                PROVIDER_PRESETS.find((p) => p.id === "claude-3.5-sonnet") || PROVIDER_PRESETS[6],
                PROVIDER_PRESETS.find((p) => p.id === "deepseek-r1") || PROVIDER_PRESETS[9],
                PROVIDER_PRESETS.find((p) => p.id === "llama-3.3-70b") || PROVIDER_PRESETS[8],
              ].filter(Boolean).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    const newModel: ModelOption = {
                      id: `usr-${Date.now()}-${p.id}`,
                      label: p.label,
                      value: p.modelId,
                      provider: p.provider,
                      contextWindow: `${Math.floor(p.safetyTokenLimit / 1000)}k tokens (90% limit)`,
                      description: `Preset configuration for ${p.label}`,
                      badge: p.isFree ? "Free" : "Popular",
                      status: "connected",
                      capabilities: p.capabilities,
                    };
                    onModelsChange([...models, newModel]);
                  }}
                  className="flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 py-1 text-[11px] font-semibold text-main hover:border-[var(--accent)] hover:bg-[var(--accent)]/10 transition-colors shadow-2xs"
                >
                  <Plus className="h-3 w-3 text-[var(--accent)]" />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {models.map((m) => {
            const isDisabled = m.status === "disabled";
            const isTesting = testingModelId === m.value;
            const feedback = testFeedback?.id === m.value ? testFeedback : null;

            return (
              <div
                key={m.id || m.value}
                className={cn(
                  "flex flex-col justify-between rounded-2xl border p-4 transition-all shadow-xs space-y-3",
                  isDisabled
                    ? "border-[var(--border)] bg-[var(--surface-soft)]/20 opacity-60"
                    : "border-[var(--border-strong)] bg-[var(--surface-soft)]/40 hover:border-[var(--accent)]/50"
                )}
              >
                {/* Top Row: Model Display Name & Status */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-main truncate">{m.label}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full",
                          isDisabled ? "bg-gray-400" : "bg-emerald-400 animate-pulse"
                        )}
                      />
                      <span className="text-[10.5px] font-semibold text-soft">
                        {isDisabled ? "Disabled" : "Connected"}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-soft/80 font-mono truncate">
                    {m.provider} • {m.value}
                  </div>
                </div>

                {/* Feedback alert */}
                {feedback && (
                  <div
                    className={cn(
                      "rounded-lg p-2 text-[11px] font-semibold flex items-center gap-1.5",
                      feedback.success
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-red-500/15 text-red-400"
                    )}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{feedback.message}</span>
                  </div>
                )}

                {/* Bottom Action Controls */}
                <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => runConnectionTest(m)}
                      disabled={isTesting}
                      className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-soft hover:bg-[var(--surface-soft)] hover:text-main"
                      title="Test connection health"
                    >
                      {isTesting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      <span>Test</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => duplicateModel(m)}
                      className="rounded-lg p-1.5 text-soft hover:bg-[var(--surface-soft)] hover:text-main"
                      title="Duplicate model"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleDisableModel(m)}
                      className="rounded-lg p-1.5 text-soft hover:bg-[var(--surface-soft)] hover:text-main"
                      title={isDisabled ? "Enable model" : "Disable model"}
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(m)}
                      className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--surface-soft)]"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeletingModel(m)}
                      className="rounded-lg p-1.5 text-soft hover:text-red-400"
                      title="Delete model"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Model Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-5 shadow-2xl space-y-4 no-scrollbar">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
              <h3 className="text-sm font-bold text-main">
                {editingModel ? "Edit Model Card" : "Add Model to Library"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1 text-soft hover:text-main"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-xl bg-red-500/10 p-2.5 text-xs text-red-400 border border-red-500/20">
                {formError}
              </div>
            )}

            <div className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-main flex items-center gap-1">
                  <span>1. User Display Name</span>
                </label>
                <input
                  value={formLabel}
                  onChange={(e) => setFormLabel(e.target.value)}
                  placeholder="e.g. My Fast Researcher"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2 text-main outline-none focus:border-[var(--accent)] font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-main">2. Select Model or Search</label>
                <div className="relative flex items-center">
                  <Search className="absolute left-3 h-3.5 w-3.5 text-soft/60" />
                  <input
                    value={formSearchQuery}
                    onChange={(e) => setFormSearchQuery(e.target.value)}
                    placeholder="Search by name (e.g. Gemini, GPT, Claude, Llama)..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] py-2 pl-9 pr-3 text-xs text-main outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div className="max-h-36 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface-soft)]/30 p-1.5 space-y-1 no-scrollbar">
                  {filteredPresets.map((preset) => {
                    const isSelected = selectedPresetId === preset.id || formValue === preset.modelId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors",
                          isSelected
                            ? "bg-[var(--accent)] text-white font-bold"
                            : "hover:bg-[var(--surface-soft)] text-main"
                        )}
                      >
                        <div className="truncate">
                          <div>{preset.label}</div>
                          <div className={cn("text-[10px] font-mono", isSelected ? "text-white/80" : "text-soft")}>
                            {preset.provider} • {preset.modelId}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-bold text-main">Model ID Identifier</label>
                  <input
                    value={formValue}
                    onChange={(e) => setFormValue(e.target.value)}
                    placeholder="e.g. google/gemini-flash-1.5:free"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2 text-main outline-none focus:border-[var(--accent)] font-mono text-[11px]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-main">Provider</label>
                  <input
                    value={formProvider}
                    onChange={(e) => setFormProvider(e.target.value)}
                    placeholder="e.g. OpenRouter / Google Gemini"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2 text-main outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-soft hover:bg-[var(--surface-soft)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveModel}
                className="rounded-xl bg-[var(--accent)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:opacity-90"
              >
                Save Model
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingModel && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl border border-red-500/30 bg-[var(--surface)] p-5 shadow-2xl space-y-3">
            <div className="flex items-center gap-2 text-red-400 font-bold text-sm">
              <AlertCircle className="h-5 w-5" />
              <span>Delete Model Configuration?</span>
            </div>
            <p className="text-xs text-soft leading-relaxed">
              Are you sure you want to delete <strong className="text-main">{deletingModel.label}</strong>? This action will remove it from your Model Library.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingModel(null)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-soft hover:bg-[var(--surface-soft)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteModel}
                className="rounded-xl bg-red-500 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-red-600"
              >
                Delete Model
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
