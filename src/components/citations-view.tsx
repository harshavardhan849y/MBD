// src/components/citations-view.tsx
"use client";

import { ExternalLink, Globe, Search } from "lucide-react";

export interface CitationSource {
  id: number;
  title: string;
  url: string;
  domain?: string;
  snippet?: string;
}

interface CitationsViewProps {
  sources: CitationSource[];
}

function extractDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, "");
  } catch (err) {
    return url;
  }
}

export function CitationsView({ sources }: CitationsViewProps) {
  if (!sources || sources.length === 0) return null;

  return (
    <div className="my-3 space-y-2 font-sans animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-soft uppercase tracking-wider">
        <Search className="h-3.5 w-3.5 text-purple-500" />
        <span>Web Sources ({sources.length})</span>
      </div>

      {/* Grid of Source Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
        {sources.map((src) => {
          const domain = src.domain || extractDomain(src.url);
          const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;

          return (
            <a
              key={src.id}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between p-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)]/60 hover:bg-[var(--surface)] hover:border-purple-500/40 transition-all shadow-xs"
            >
              <div className="flex items-start gap-2 mb-1.5">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--surface)] border border-[var(--border)] overflow-hidden">
                  <img
                    src={faviconUrl}
                    alt={domain}
                    className="h-3.5 w-3.5 object-contain"
                    onError={(e) => {
                      // Fallback icon if favicon fails to load
                      (e.target as HTMLElement).style.display = "none";
                    }}
                  />
                  <Globe className="h-3 w-3 text-soft shrink-0" style={{ display: "none" }} />
                </div>
                <span className="text-xs font-semibold text-main group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors line-clamp-2 leading-tight">
                  {src.title}
                </span>
              </div>

              <div className="flex items-center justify-between text-[10.5px] text-soft/80 pt-1 border-t border-[var(--border)]/40">
                <span className="truncate max-w-[140px] font-mono">{domain}</span>
                <span className="flex items-center gap-1 text-purple-600 dark:text-purple-400 font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                  <span>[{src.id}]</span>
                  <ExternalLink className="h-3 w-3" />
                </span>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}
