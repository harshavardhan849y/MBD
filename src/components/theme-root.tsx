"use client";

import type { CSSProperties, ReactNode } from "react";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

import {
  compressImageToWebP,
  defaultAccentColor,
  defaultBackgroundConfig,
  defaultTheme,
  deleteCustomWallpaperDB,
  getCustomWallpaperDB,
  saveCustomWallpaperDB,
  isThemeId,
  presetBackgrounds,
  themeOptions,
  type BackgroundConfig,
  type ThemeId,
} from "@/lib/themes";

const STORAGE_KEY = "mdb-theme";
const ACCENT_KEY = "mdb-custom-accent";
const BACKGROUND_KEY = "mdb-background-config";

interface ThemeContextType {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  activeTheme: (typeof themeOptions)[number];
  /* Custom Accent Color */
  customAccent: string;
  setCustomAccent: (color: string) => void;
  /* Background Engine */
  wallpaper: BackgroundConfig;
  setWallpaperPreset: (presetId: string) => void;
  setWallpaperBlur: (blur: number) => void;
  setWallpaperOpacity: (opacity: number) => void;
  uploadCustomWallpaper: (file: File) => Promise<void>;
  resetWallpaper: () => void;
  activeWallpaperStyle: CSSProperties;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: defaultTheme,
  setTheme: () => {},
  activeTheme: themeOptions[0],
  customAccent: defaultAccentColor,
  setCustomAccent: () => {},
  wallpaper: defaultBackgroundConfig,
  setWallpaperPreset: () => {},
  setWallpaperBlur: () => {},
  setWallpaperOpacity: () => {},
  uploadCustomWallpaper: async () => {},
  resetWallpaper: () => {},
  activeWallpaperStyle: {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

export function getSwatchStyle(swatches: readonly string[]): CSSProperties {
  return {
    background: `linear-gradient(135deg, ${swatches[0]} 0%, ${swatches[1]} 58%, ${swatches[2]} 100%)`,
  };
}

export function ThemeRoot({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<ThemeId>(() => {
    if (typeof window !== "undefined") {
      try {
        const savedTheme = window.localStorage.getItem(STORAGE_KEY);
        if (isThemeId(savedTheme)) return savedTheme;
      } catch {}
    }
    return defaultTheme;
  });

  const [customAccent, setCustomAccentState] = useState<string>(() => {
    if (typeof window !== "undefined") {
      try {
        const savedAccent = window.localStorage.getItem(ACCENT_KEY);
        if (savedAccent) return savedAccent;
      } catch {}
    }
    return defaultAccentColor;
  });

  const [wallpaper, setWallpaper] = useState<BackgroundConfig>(() => {
    if (typeof window !== "undefined") {
      try {
        const savedBgMeta = window.localStorage.getItem(BACKGROUND_KEY);
        if (savedBgMeta) return JSON.parse(savedBgMeta) as BackgroundConfig;
      } catch {}
    }
    return defaultBackgroundConfig;
  });

  // Hydration Effect for custom wallpaper DB
  useEffect(() => {
    setMounted(true);
    if (wallpaper.type === "custom") {
      getCustomWallpaperDB().then((customUrl) => {
        if (customUrl) {
          setWallpaper((prev) => ({ ...prev, customDataUrl: customUrl }));
        }
      });
    }
  }, []);

  // System Theme Listener & Theme Dataset Update
  useEffect(() => {
    function applyTheme() {
      let resolvedTheme = theme;
      if (theme === "system") {
        const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        resolvedTheme = isDark ? "dark" : "light";
      }
      document.documentElement.dataset.theme = resolvedTheme;
    }

    applyTheme();

    if (theme === "system") {
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      const handler = () => applyTheme();
      mediaQuery.addEventListener("change", handler);
      return () => mediaQuery.removeEventListener("change", handler);
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme, mounted]);

  // Apply Custom Accent Color to CSS Variables
  const setCustomAccent = (colorHex: string) => {
    setCustomAccentState(colorHex);
    try {
      window.localStorage.setItem(ACCENT_KEY, colorHex);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    if (!mounted) return;
    document.documentElement.style.setProperty("--accent-custom", customAccent);
  }, [customAccent, mounted]);

  // Sync Background Metadata
  useEffect(() => {
    if (!mounted) return;
    try {
      const metaToSave: BackgroundConfig = {
        type: wallpaper.type,
        presetId: wallpaper.presetId,
        blur: wallpaper.blur,
        opacity: wallpaper.opacity,
      };
      window.localStorage.setItem(BACKGROUND_KEY, JSON.stringify(metaToSave));
    } catch {
      // Ignore
    }
  }, [wallpaper, mounted]);

  const activeTheme = useMemo(
    () => themeOptions.find((option) => option.id === theme) ?? themeOptions[0],
    [theme]
  );

  const setWallpaperPreset = (presetId: string) => {
    if (presetId === "none") {
      setWallpaper((prev) => ({
        ...prev,
        type: "none",
        presetId: "none",
        customDataUrl: undefined,
      }));
      deleteCustomWallpaperDB();
      return;
    }
    setWallpaper((prev) => ({
      ...prev,
      type: "preset",
      presetId,
      customDataUrl: undefined,
    }));
  };

  const setWallpaperBlur = (blur: number) => {
    setWallpaper((prev) => ({ ...prev, blur }));
  };

  const setWallpaperOpacity = (opacity: number) => {
    setWallpaper((prev) => ({ ...prev, opacity }));
  };

  const uploadCustomWallpaper = async (file: File) => {
    try {
      const compressedUrl = await compressImageToWebP(file, 1920, 0.85);
      await saveCustomWallpaperDB(compressedUrl);
      setWallpaper((prev) => ({
        ...prev,
        type: "custom",
        presetId: "custom",
        customDataUrl: compressedUrl,
      }));
    } catch (err) {
      console.error("Failed to upload background image:", err);
      throw err;
    }
  };

  const resetWallpaper = () => {
    setWallpaper(defaultBackgroundConfig);
    deleteCustomWallpaperDB();
  };

  // Compute active background style for smooth canvas overlay rendering
  const activeWallpaperStyle = useMemo<CSSProperties>(() => {
    if (!mounted || wallpaper.type === "none") {
      return {};
    }

    let bgStyle = "";
    if (wallpaper.type === "custom" && wallpaper.customDataUrl) {
      bgStyle = `url("${wallpaper.customDataUrl}") center/cover no-repeat fixed`;
    } else if (wallpaper.type === "preset") {
      const preset = presetBackgrounds.find((p) => p.id === wallpaper.presetId);
      if (preset && preset.gradientOrUrl !== "none") {
        bgStyle = preset.gradientOrUrl;
      }
    }

    if (!bgStyle) return {};

    return {
      background: bgStyle,
      backdropFilter: wallpaper.blur > 0 ? `blur(${wallpaper.blur}px)` : undefined,
      opacity: wallpaper.opacity / 100,
    };
  }, [wallpaper]);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      activeTheme,
      customAccent,
      setCustomAccent,
      wallpaper,
      setWallpaperPreset,
      setWallpaperBlur,
      setWallpaperOpacity,
      uploadCustomWallpaper,
      resetWallpaper,
      activeWallpaperStyle,
    }),
    [theme, activeTheme, customAccent, wallpaper, activeWallpaperStyle]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}