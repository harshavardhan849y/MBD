"use client";

import { useEffect, useState, useTransition } from "react";
import {
  AlertCircle,
  Brain,
  Check,
  Cpu,
  Download,
  FileText,
  Laptop,
  Lock,
  Moon,
  Palette,
  Pipette,
  Plus,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from "lucide-react";

import { ModelLibrary } from "@/components/model-library";
import { getInitialModelLibrary } from "@/lib/models-config";
import { useTheme } from "@/components/theme-root";
import {
  presetAccentColors,
  presetBackgrounds,
  themeOptions,
  type BackgroundCategory,
} from "@/lib/themes";
import type { ModelOption, User } from "@/lib/types";
import { cn } from "@/lib/utils";

export type SettingsTabType = "general" | "memory" | "privacy" | "api" | "appearance";

interface SettingsModalProps {
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onUserUpdate: (updatedUser: User) => void;
  aiConfigured: boolean;
  initialTab?: SettingsTabType;
}

export function SettingsModal({
  user,
  isOpen,
  onClose,
  onUserUpdate,
  aiConfigured,
  initialTab = "general",
}: SettingsModalProps) {
  const {
    theme,
    setTheme,
    customAccent,
    setCustomAccent,
    wallpaper,
    setWallpaperPreset,
    setWallpaperBlur,
    setWallpaperOpacity,
    uploadCustomWallpaper,
    resetWallpaper,
  } = useTheme();
  const [selectedBgCat, setSelectedBgCat] = useState<BackgroundCategory>("all");
  const [isUploadingBg, setIsUploadingBg] = useState(false);

  const [activeTab, setActiveTab] = useState<SettingsTabType>(initialTab);
  const [name, setName] = useState(user.name);
  const [aiName, setAiName] = useState(user.aiName);
  const [bio, setBio] = useState(user.bio || "");

  const [memoryEnabled, setMemoryEnabled] = useState(user.memoryEnabled ?? true);
  const [memories, setMemories] = useState<string[]>(user.memory || []);
  const [newMemory, setNewMemory] = useState("");
  const [memorySearch, setMemorySearch] = useState("");

  // Custom Models
  const [customModels, setCustomModels] = useState<ModelOption[]>(user.customModels || []);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setName(user.name);
      setAiName(user.aiName);
      setBio(user.bio || "");
      setMemoryEnabled(user.memoryEnabled ?? true);
      setMemories(user.memory || []);
      setCustomModels(user.customModels || []);
    }
  }, [isOpen, initialTab, user]);

  if (!isOpen) return null;

  function addMemoryFact() {
    if (!newMemory.trim()) return;
    const updated = [...memories, newMemory.trim()];
    setMemories(updated);
    setNewMemory("");
  }

  function removeMemoryFact(index: number) {
    setMemories(memories.filter((_, i) => i !== index));
  }

  function clearAllMemories() {
    setMemories([]);
    setFeedback("All memory facts cleared! Save changes to apply.");
    setTimeout(() => setFeedback(null), 3000);
  }

  function exportWorkspaceData() {
    try {
      const exportPayload = {
        exportedAt: new Date().toISOString(),
        userProfile: {
          name: user.name,
          email: user.email,
          aiName: user.aiName,
          customInstructions: user.bio,
          memoryEnabled: user.memoryEnabled,
          memories: user.memory,
        },
        customModels: user.customModels || [],
        themePreferences: {
          theme,
          customAccent,
          wallpaper,
        },
      };

      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportPayload, null, 2));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `mbd-workspace-export-${Date.now()}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      setFeedback("Workspace data exported to JSON!");
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      setError("Failed to export workspace data.");
    }
  }

  function saveSettings() {
    setError(null);
    setFeedback(null);

    startTransition(async () => {
      try {
        const response = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            aiName: aiName.trim(),
            bio: bio.trim(),
            memory: memories,
            memoryEnabled,
            customModels,
          }),
        });

        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to save settings.");

        if (payload.user) {
          onUserUpdate(payload.user);
        }
        setFeedback("Settings saved successfully.");
        setTimeout(() => {
          setFeedback(null);
          onClose();
        }, 800);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Failed to save settings.";
        setError(message);
      }
    });
  }

  const tabs = [
    { id: "general", label: "General & Profile", icon: UserIcon },
    { id: "appearance", label: "Appearance & Background", icon: Palette },
    { id: "memory", label: "Personal Intelligence", icon: Brain },
    { id: "api", label: "Model Library", icon: Cpu },
    { id: "privacy", label: "Privacy & Security", icon: Shield },
  ] as const;

  const filteredMemories = memories.filter((fact) =>
    fact.toLowerCase().includes(memorySearch.trim().toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/30 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="flex h-auto min-h-[480px] max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-[26px] border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl backdrop-blur-3xl animate-in zoom-in-95 duration-200">
        {/* Left Vertical Navigation Tabs */}
        <aside className="w-[240px] shrink-0 border-r border-[var(--border)] bg-[var(--surface-soft)]/40 p-4 space-y-1">
          <div className="px-3 pb-3 pt-1">
            <h3 className="text-sm font-bold text-main">Settings</h3>
            <p className="text-[11px] text-soft/80">Configure workspace preferences</p>
          </div>

          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as SettingsTabType)}
                className={cn(
                  "relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all text-left",
                  isActive
                    ? "bg-[var(--surface-soft)] text-main font-bold shadow-xs ring-1 ring-[var(--border-strong)]"
                    : "text-soft hover:bg-[var(--surface-soft)]/60 hover:text-main"
                )}
              >
                {isActive && (
                  <span className="absolute left-1 h-4 w-1 rounded-full bg-[var(--accent)]" />
                )}
                <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-[var(--accent)]" : "text-soft")} />
                <span className="whitespace-normal leading-tight">{tab.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Right Active Tab Content */}
        <div className="flex min-w-0 flex-1 flex-col justify-between p-6">
          <div className="flex items-center justify-between pb-4 border-b border-[var(--border)]">
            <div>
              <h3 className="text-base font-bold text-main">
                {tabs.find((t) => t.id === activeTab)?.label}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-4 space-y-5 no-scrollbar">
            {error && (
              <div className="rounded-xl bg-red-500/10 p-3 text-xs font-medium text-red-400 border border-red-500/20 animate-in fade-in duration-150">
                {error}
              </div>
            )}

            {/* TAB 1: General & Profile Details */}
            {activeTab === "general" && (
              <div className="space-y-4">
                {/* Profile Header Avatar */}
                <div className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)]/30 p-3.5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)] text-lg font-bold text-white shadow-xs">
                    {name ? name.charAt(0).toUpperCase() : "U"}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-main">{name || "User"}</h4>
                    <p className="text-[11px] text-soft">{user.email || "Registered User"}</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-main">Display Name</label>
                  <div className="relative flex items-center">
                    <UserIcon className="absolute left-3.5 h-4 w-4 text-soft/60" />
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] py-2.5 pl-10 pr-3.5 text-xs text-main placeholder:text-soft/60 outline-none focus:border-[var(--accent)] font-semibold"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-main">AI Assistant Persona Name</label>
                  <div className="relative flex items-center">
                    <Sparkles className="absolute left-3.5 h-4 w-4 text-soft/60" />
                    <input
                      value={aiName}
                      onChange={(e) => setAiName(e.target.value)}
                      placeholder="e.g. MBD AI"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] py-2.5 pl-10 pr-3.5 text-xs text-main placeholder:text-soft/60 outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-main">Custom Instructions & Preferences</label>
                  <div className="relative flex items-start">
                    <FileText className="absolute left-3.5 top-3 h-4 w-4 text-soft/60" />
                    <textarea
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Tell the AI assistant how you want it to respond (e.g. 'Write concise TypeScript code without boilerplate')..."
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] py-2.5 pl-10 pr-3.5 text-xs text-main placeholder:text-soft/60 outline-none focus:border-[var(--accent)] resize-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Appearance & Background */}
            {activeTab === "appearance" && (
              <div className="space-y-5">
                {/* Theme Mode Selection */}
                <div className="space-y-2">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-soft">
                    Theme Mode
                  </h4>
                  <div className="grid grid-cols-3 gap-2.5">
                    {themeOptions.map((opt) => {
                      const isSelected = theme === opt.id;
                      const Icon =
                        opt.id === "light" ? Sun : opt.id === "dark" ? Moon : Laptop;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTheme(opt.id)}
                          className={cn(
                            "flex items-center justify-center gap-2.5 rounded-xl border py-3 px-4 text-xs font-bold transition-all",
                            isSelected
                              ? "border-[var(--accent)] bg-[var(--surface-soft)] text-main shadow-xs ring-1 ring-[var(--accent)]/30"
                              : "border-[var(--border)] bg-[var(--surface-soft)]/30 text-soft hover:border-[var(--border-strong)] hover:text-main"
                          )}
                        >
                          <Icon className="h-4 w-4 text-[var(--accent)]" />
                          <span>{opt.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-[var(--border)]" />

                {/* Custom Color Accent */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-soft">
                      Custom Accent Color
                    </h4>
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/20 shadow-xs"
                      style={{ backgroundColor: customAccent }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {presetAccentColors.map((acc) => {
                      const isSelected = customAccent === acc.hex;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setCustomAccent(acc.hex)}
                          title={acc.name}
                          className={cn(
                            "flex h-7 w-7 items-center justify-center rounded-full border border-white/20 transition-transform hover:scale-110 shadow-xs",
                            isSelected && "ring-2 ring-main ring-offset-2 ring-offset-[var(--surface)]"
                          )}
                          style={{ backgroundColor: acc.hex }}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5 text-white stroke-[3]" />}
                        </button>
                      );
                    })}

                    <label
                      title="Pick custom color"
                      className="relative flex h-7 px-3 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] text-[11px] font-semibold text-main transition-colors hover:bg-[var(--surface-muted)]"
                    >
                      <Pipette className="h-3 w-3" />
                      <span>Custom Hex</span>
                      <input
                        type="color"
                        value={customAccent}
                        onChange={(e) => setCustomAccent(e.target.value)}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                    </label>
                  </div>
                </div>

                <div className="border-t border-[var(--border)]" />

                {/* Background Gallery System */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-soft">
                      Workspace Background
                    </h4>
                    {wallpaper.type !== "none" && (
                      <button
                        type="button"
                        onClick={resetWallpaper}
                        className="flex items-center gap-1 text-[11px] font-semibold text-soft hover:text-main"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>

                  {/* Category Pills */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                    {(["all", "minimal", "mesh", "space", "nature"] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedBgCat(cat)}
                        className={cn(
                          "rounded-full px-3 py-1 text-[10.5px] font-bold capitalize transition-colors shrink-0",
                          selectedBgCat === cat
                            ? "bg-main text-[var(--bg-start)]"
                            : "bg-[var(--surface-soft)] text-soft hover:text-main"
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Preset Grid */}
                  <div className="grid grid-cols-3 gap-2.5">
                    {presetBackgrounds
                      .filter((p) => selectedBgCat === "all" || p.category === selectedBgCat)
                      .map((p) => {
                        const isSelected =
                          wallpaper.type === "preset"
                            ? wallpaper.presetId === p.id
                            : p.id === "none" && wallpaper.type === "none";
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setWallpaperPreset(p.id)}
                            className={cn(
                              "group relative flex h-16 items-center justify-center overflow-hidden rounded-xl border text-center transition-all",
                              isSelected
                                ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/40 shadow-xs"
                                : "border-[var(--border)] hover:border-[var(--border-strong)]"
                            )}
                            style={{ background: p.previewGradient }}
                          >
                            <div className="absolute inset-0 bg-black/15 group-hover:bg-black/5 transition-colors" />
                            <span className="relative z-10 text-[11px] font-bold text-white drop-shadow-sm px-2 truncate">
                              {p.name}
                            </span>
                            {isSelected && (
                              <div className="absolute top-1.5 right-1.5 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-xs">
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                  </div>

                  {/* Custom Background Upload Box */}
                  <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-soft)]/20 p-3 text-center">
                    <label className="flex cursor-pointer items-center justify-center gap-2 py-0.5">
                      <Upload className="h-4 w-4 text-[var(--accent)]" />
                      <span className="text-xs font-semibold text-main">
                        {isUploadingBg ? "Processing Image..." : "Upload Custom Background"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            setIsUploadingBg(true);
                            await uploadCustomWallpaper(file);
                            setFeedback("Custom background applied!");
                          } catch (err) {
                            setError("Failed to upload background.");
                          } finally {
                            setIsUploadingBg(false);
                          }
                        }}
                      />
                    </label>
                  </div>

                  {/* Background Controls */}
                  {wallpaper.type !== "none" && (
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)]/30 p-3 space-y-2.5">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-semibold text-soft">
                          <span>Blur Effect</span>
                          <span>{wallpaper.blur}px</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="20"
                          value={wallpaper.blur}
                          onChange={(e) => setWallpaperBlur(Number(e.target.value))}
                          className="w-full accent-[var(--accent)]"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-semibold text-soft">
                          <span>Opacity</span>
                          <span>{wallpaper.opacity}%</span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="100"
                          value={wallpaper.opacity}
                          onChange={(e) => setWallpaperOpacity(Number(e.target.value))}
                          className="w-full accent-[var(--accent)]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Personal Intelligence & Long-Term Memory */}
            {activeTab === "memory" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)]/40 p-3.5">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-main">Personal Memory System</span>
                    <p className="text-[11px] text-soft">
                      Allows MBD AI to recall important facts about your goals and code preferences across chats.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMemoryEnabled(!memoryEnabled)}
                    className={cn(
                      "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none shadow-xs",
                      memoryEnabled ? "bg-[var(--accent)]" : "bg-[var(--surface-soft)] ring-1 ring-[var(--border-strong)]"
                    )}
                  >
                    <span
                      className={cn(
                        "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out",
                        memoryEnabled ? "translate-x-5" : "translate-x-0"
                      )}
                    />
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-main">
                      Saved Memory Facts ({memories.length})
                    </label>
                    {memories.length > 0 && (
                      <button
                        type="button"
                        onClick={clearAllMemories}
                        className="rounded-lg bg-red-500/10 border border-red-500/20 px-2.5 py-1 text-[11px] font-bold text-red-400 hover:bg-red-500/20 transition-colors"
                      >
                        Clear All Facts
                      </button>
                    )}
                  </div>

                  {/* Add Fact */}
                  <div className="flex gap-2">
                    <input
                      value={newMemory}
                      onChange={(e) => setNewMemory(e.target.value)}
                      placeholder="Add a custom fact (e.g. 'Always write Next.js App Router code')"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3.5 py-2 text-xs text-main placeholder:text-soft/60 outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="button"
                      onClick={addMemoryFact}
                      className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-90 shrink-0"
                    >
                      Add Fact
                    </button>
                  </div>

                  {/* Fact List */}
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pt-1 no-scrollbar">
                    {memories.length === 0 ? (
                      <div className="p-4 text-center text-xs text-soft border border-dashed border-[var(--border)] rounded-xl">
                        No saved memory facts yet. Add a fact above.
                      </div>
                    ) : (
                      filteredMemories.map((fact, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-soft)]/30 px-3 py-2 text-xs text-main"
                        >
                          <span>{fact}</span>
                          <button
                            type="button"
                            onClick={() => removeMemoryFact(idx)}
                            className="text-soft hover:text-red-400 p-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Model Library */}
            {activeTab === "api" && (
              <div className="space-y-4">
                <ModelLibrary
                  models={getInitialModelLibrary(customModels)}
                  onModelsChange={setCustomModels}
                />
              </div>
            )}

            {/* TAB 5: Privacy, Security & Data Management */}
            {activeTab === "privacy" && (
              <div className="space-y-4 text-xs text-soft">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)]/40 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-main font-bold text-sm">
                    <ShieldCheck className="h-4.5 w-4.5 text-emerald-400" />
                    <span>Workspace Security & Privacy</span>
                  </div>
                  <p className="leading-relaxed">
                    Your conversations, settings, and configured models are stored locally in your workspace session. MBD AI never trains models on private prompt data.
                  </p>
                </div>

                {/* Data Export Action */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)]/30 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-main">Export Workspace Data</h4>
                      <p className="text-[11px] text-soft">Download your profile, settings, and model configs as JSON.</p>
                    </div>
                    <button
                      type="button"
                      onClick={exportWorkspaceData}
                      className="flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3.5 py-1.5 text-xs font-bold text-main hover:bg-[var(--surface-muted)] transition-colors shadow-2xs"
                    >
                      <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>Export JSON</span>
                    </button>
                  </div>
                </div>

                {/* Account & Data Deletion Action */}
                <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-red-400">Purge Data & Delete Account</h4>
                      <p className="text-[11px] text-soft">Permanently erase chat history, saved memory facts, and model configs.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMemories([]);
                        setCustomModels([]);
                        setFeedback("All workspace data purged. Click Save to apply.");
                        setTimeout(() => setFeedback(null), 3000);
                      }}
                      className="flex items-center gap-1.5 rounded-xl bg-red-500/15 border border-red-500/30 px-3.5 py-1.5 text-xs font-bold text-red-400 hover:bg-red-500/25 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete Data</span>
                    </button>
                  </div>
                </div>

                {/* Data Retention Badges */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="rounded-xl border border-[var(--border)] p-3 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-main">
                      <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>Local Session Isolation</span>
                    </div>
                    <p className="text-[10.5px] text-soft">Strict per-session boundaries.</p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] p-3 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-main">
                      <Shield className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Zero Prompt Retention</span>
                    </div>
                    <p className="text-[10.5px] text-soft">Data remains in your control.</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-between pt-4 border-t border-[var(--border)]">
            <div className="flex items-center gap-2">
              {feedback && (
                <div className="flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-400 border border-emerald-500/20 animate-in fade-in duration-150">
                  <Check className="h-3.5 w-3.5" />
                  <span>{feedback}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-soft hover:bg-[var(--surface-soft)] hover:text-main transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveSettings}
                disabled={isPending}
                className="rounded-xl bg-[var(--accent)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
