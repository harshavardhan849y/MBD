"use client";

import type { CSSProperties, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Palette } from "lucide-react";

import { defaultTheme, isThemeId, themeOptions, type ThemeId } from "@/lib/themes";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "mdb-theme";

function getSwatchStyle(swatches: readonly string[]): CSSProperties {
  return {
    background: `linear-gradient(135deg, ${swatches[0]} 0%, ${swatches[1]} 58%, ${swatches[2]} 100%)`,
  };
}

interface ThemeRootProps {
  children: ReactNode;
}

export function ThemeRoot({ children }: ThemeRootProps) {
  const [theme, setTheme] = useState<ThemeId>(() => {
    if (typeof window === "undefined") {
      return defaultTheme;
    }

    try {
      const savedTheme = window.localStorage.getItem(STORAGE_KEY);
      return isThemeId(savedTheme) ? savedTheme : defaultTheme;
    } catch {
      return defaultTheme;
    }
  });
  const [open, setOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors so theme changes never block the UI.
    }
  }, [theme]);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (dockRef.current && !dockRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const activeTheme = useMemo(
    () => themeOptions.find((option) => option.id === theme) ?? themeOptions[0],
    [theme],
  );

  return (
    <>
      {children}

      <div className="theme-dock-lane">
        <div ref={dockRef} className="pointer-events-auto">
          <button type="button" onClick={() => setOpen((current) => !current)} className="theme-dock-button">
            <span className="theme-dock-swatch" style={getSwatchStyle(activeTheme.swatches)} />
            <Palette className="h-4 w-4" />
            <span className="hidden text-sm font-medium sm:inline">Theme</span>
            <span className="sr-only">Theme</span>
            <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} />
          </button>

          {open ? (
            <div className="theme-dock-panel mt-3">
              <p className="eyebrow">Themes</p>
              <div className="mt-3 space-y-2">
                {themeOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      setTheme(option.id);
                      setOpen(false);
                    }}
                    className={cn("theme-option", theme === option.id && "theme-option-active")}
                  >
                    <span className="theme-swatch" style={getSwatchStyle(option.swatches)} />
                    <span className="min-w-0 text-left">
                      <span className="block text-sm font-medium text-main">{option.name}</span>
                      <span className="block text-xs text-soft">{option.note}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
