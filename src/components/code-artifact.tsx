// src/components/code-artifact.tsx
"use client";

import { useState, useMemo } from "react";
import {
  Check,
  Code,
  Copy,
  Eye,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCcw,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CodeArtifactProps {
  code: string;
  language: string;
  filename?: string;
}

export function CodeArtifact({ code, language, filename }: CodeArtifactProps) {
  const [activeTab, setActiveTab] = useState<"code" | "preview">("code");
  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewportSize, setViewportSize] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [iframeKey, setIframeKey] = useState(0);

  const isPreviewable = useMemo(() => {
    const lang = (language || "").toLowerCase();
    return (
      lang === "html" ||
      lang === "svg" ||
      lang === "jsx" ||
      lang === "tsx" ||
      lang === "javascript" ||
      lang === "js" ||
      lang === "css" ||
      lang === "react"
    );
  }, [language]);

  const iframeSrcDoc = useMemo(() => {
    const lang = (language || "").toLowerCase();

    if (lang === "svg") {
      return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8"/>
    <style>
      body { margin: 0; padding: 24px; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; }
      svg { max-width: 100%; height: auto; }
    </style>
  </head>
  <body>${code}</body>
</html>`;
    }

    if (code.includes("<html") || code.includes("<!DOCTYPE") || code.includes("<body")) {
      return code;
    }

    // Default HTML wrapper with Tailwind CSS CDN & standard reset
    return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8"/>
    <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
      body { background-color: #0f172a; color: #f8fafc; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; margin: 0; padding: 16px; }
    </style>
  </head>
  <body>
    ${code}
  </body>
</html>`;
  }, [code, language]);

  function handleCopy() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  const lineCount = useMemo(() => code.split("\n").length, [code]);

  return (
    <div
      className={cn(
        "my-4 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--panel)] shadow-xl transition-all font-sans",
        isFullscreen ? "fixed inset-4 z-[9999] my-0 flex flex-col backdrop-blur-3xl bg-[var(--surface)]" : "w-full"
      )}
    >
      {/* Artifact Header Toolbar */}
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--surface-soft)]/90 px-3 text-xs">
        <div className="flex items-center gap-2">
          {/* Code / Preview Tab Switcher */}
          {isPreviewable && (
            <div className="flex items-center rounded-xl bg-[var(--surface)] p-0.5 border border-[var(--border)]">
              <button
                type="button"
                onClick={() => setActiveTab("code")}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition-all",
                  activeTab === "code"
                    ? "bg-[var(--accent)] text-white shadow-2xs"
                    : "text-soft hover:text-main"
                )}
              >
                <Code className="h-3.5 w-3.5" />
                <span>Code</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("preview")}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition-all",
                  activeTab === "preview"
                    ? "bg-[var(--accent)] text-white shadow-2xs"
                    : "text-soft hover:text-main"
                )}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Preview Artifact</span>
              </button>
            </div>
          )}

          {!isPreviewable && (
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-soft">
              {filename || language} <span className="opacity-40">•</span> {lineCount} lines
            </span>
          )}
        </div>

        {/* Right Toolbar Controls */}
        <div className="flex items-center gap-1.5">
          {activeTab === "preview" && (
            <>
              {/* Responsive Viewport Controls */}
              <div className="hidden sm:flex items-center gap-0.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewportSize("desktop")}
                  className={cn("p-1 rounded-lg text-soft hover:text-main transition-colors", viewportSize === "desktop" && "text-purple-500 bg-purple-500/10")}
                  title="Desktop View"
                >
                  <Monitor className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewportSize("tablet")}
                  className={cn("p-1 rounded-lg text-soft hover:text-main transition-colors", viewportSize === "tablet" && "text-purple-500 bg-purple-500/10")}
                  title="Tablet View"
                >
                  <Tablet className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewportSize("mobile")}
                  className={cn("p-1 rounded-lg text-soft hover:text-main transition-colors", viewportSize === "mobile" && "text-purple-500 bg-purple-500/10")}
                  title="Mobile View"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIframeKey((prev) => prev + 1)}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-soft hover:bg-[var(--surface)] hover:text-main transition-colors"
                title="Reload Preview"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-soft hover:bg-[var(--surface)] hover:text-main transition-colors"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-soft hover:bg-[var(--surface)] hover:text-main transition-colors"
            title={isFullscreen ? "Exit Fullscreen" : "Full Screen Artifact"}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>

          {isFullscreen && (
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-soft hover:bg-red-500/10 hover:text-red-400 transition-colors"
              title="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Artifact Body Area */}
      <div className={cn("relative min-h-[160px]", isFullscreen ? "flex-1 overflow-hidden" : "max-h-[500px] overflow-auto")}>
        {activeTab === "code" || !isPreviewable ? (
          <pre className="p-4 font-mono text-[13px] leading-relaxed text-main/90 overflow-x-auto no-scrollbar selection:bg-purple-500/30">
            <code>{code}</code>
          </pre>
        ) : (
          <div className={cn("flex items-center justify-center h-full w-full bg-[#0b0f17] p-2 overflow-auto", isFullscreen && "h-full")}>
            <div
              className={cn(
                "transition-all duration-300 shadow-2xl rounded-xl overflow-hidden border border-slate-800 bg-slate-900 w-full",
                viewportSize === "desktop" && "w-full min-h-[340px]",
                viewportSize === "tablet" && "max-w-[768px] min-h-[440px]",
                viewportSize === "mobile" && "max-w-[375px] min-h-[520px]"
              )}
            >
              <iframe
                key={iframeKey}
                srcDoc={iframeSrcDoc}
                title="Artifact Live Preview"
                sandbox="allow-scripts allow-modals"
                className="w-full h-full min-h-[340px] border-0"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
