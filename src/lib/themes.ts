export const themeOptions = [
  {
    id: "light",
    name: "Light",
    note: "Clean, bright white interface with crisp contrast.",
    swatches: ["#ffffff", "#f3f4f6", "#3b82f6"],
  },
  {
    id: "dark",
    name: "Dark",
    note: "Sleek dark glass mode with subtle ambient contrast.",
    swatches: ["#0f172a", "#1e293b", "#3b82f6"],
  },
  {
    id: "system",
    name: "System",
    note: "Automatically matches your device system appearance.",
    swatches: ["#0f172a", "#ffffff", "#3b82f6"],
  },
] as const;

export type ThemeId = (typeof themeOptions)[number]["id"];
export const defaultTheme: ThemeId = "light";

export function isThemeId(value: unknown): value is ThemeId {
  return themeOptions.some((theme) => theme.id === value);
}

export interface AccentColorOption {
  id: string;
  name: string;
  hex: string;
}

export const presetAccentColors: AccentColorOption[] = [
  { id: "sky", name: "Sky Blue", hex: "#38bdf8" },
  { id: "indigo", name: "Indigo", hex: "#6366f1" },
  { id: "emerald", name: "Emerald", hex: "#10b981" },
  { id: "amber", name: "Amber Gold", hex: "#f59e0b" },
  { id: "rose", name: "Rose Pink", hex: "#f43f5e" },
  { id: "purple", name: "Violet", hex: "#a855f7" },
  { id: "cyan", name: "Cyan Teal", hex: "#06b6d4" },
];

export const defaultAccentColor = "#38bdf8";

/* ==========================================
   BACKGROUND SYSTEM
   ========================================== */

export type BackgroundCategory = "all" | "minimal" | "mesh" | "space" | "nature";

export interface PresetBackground {
  id: string;
  name: string;
  category: BackgroundCategory;
  gradientOrUrl: string;
  previewGradient: string;
}

export const presetBackgrounds: PresetBackground[] = [
  {
    id: "none",
    name: "Default Solid Surface",
    category: "minimal",
    gradientOrUrl: "none",
    previewGradient: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)",
  },
  {
    id: "aurora-mesh",
    name: "Aurora Glow",
    category: "mesh",
    gradientOrUrl: "radial-gradient(circle at 10% 10%, rgba(99, 102, 241, 0.35) 0%, transparent 60%), radial-gradient(circle at 90% 90%, rgba(168, 85, 247, 0.35) 0%, transparent 60%), radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0.25) 0%, transparent 60%)",
    previewGradient: "radial-gradient(circle at 30% 30%, #6366f1, #a855f7, #38bdf8)",
  },
  {
    id: "emerald-mist",
    name: "Emerald Mist",
    category: "nature",
    gradientOrUrl: "radial-gradient(circle at 20% 20%, rgba(16, 185, 129, 0.3) 0%, transparent 60%), radial-gradient(circle at 80% 80%, rgba(20, 83, 45, 0.4) 0%, transparent 60%)",
    previewGradient: "radial-gradient(circle at 50% 50%, #10b981, #15803d, #064e3b)",
  },
  {
    id: "amber-dusk",
    name: "Amber Dusk",
    category: "minimal",
    gradientOrUrl: "radial-gradient(circle at 10% 90%, rgba(245, 158, 11, 0.3) 0%, transparent 60%), radial-gradient(circle at 90% 10%, rgba(225, 29, 72, 0.3) 0%, transparent 60%)",
    previewGradient: "linear-gradient(135deg, #f59e0b 0%, #e11d48 100%)",
  },
  {
    id: "cosmic-nebula",
    name: "Deep Cosmic Nebula",
    category: "space",
    gradientOrUrl: "radial-gradient(circle at 80% 20%, rgba(147, 51, 234, 0.4) 0%, transparent 65%), radial-gradient(circle at 20% 80%, rgba(59, 130, 246, 0.35) 0%, transparent 65%)",
    previewGradient: "linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #0f172a 100%)",
  },
  {
    id: "rose-quartz",
    name: "Blush Quartz",
    category: "minimal",
    gradientOrUrl: "radial-gradient(circle at 50% 10%, rgba(244, 114, 182, 0.3) 0%, transparent 60%), radial-gradient(circle at 50% 90%, rgba(251, 113, 133, 0.25) 0%, transparent 60%)",
    previewGradient: "linear-gradient(135deg, #f472b6 0%, #fb7185 100%)",
  },
];

export interface BackgroundConfig {
  type: "none" | "preset" | "custom";
  presetId: string;
  customDataUrl?: string;
  blur: number; // 0 to 20 px
  opacity: number; // 10 to 100 %
}

export const defaultBackgroundConfig: BackgroundConfig = {
  type: "none",
  presetId: "none",
  blur: 0,
  opacity: 70,
};

/* Backward compatibility aliases */
export type WallpaperCategory = BackgroundCategory;
export type WallpaperConfig = BackgroundConfig;
export const presetWallpapers = presetBackgrounds;
export const defaultWallpaperConfig = defaultBackgroundConfig;

/* ==========================================
   INDEXED DB HELPERS FOR IMAGE STORAGE
   ========================================== */
const DB_NAME = "MBD_Background_DB";
const STORE_NAME = "backgrounds";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject("IndexedDB not supported");
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveCustomWallpaperDB(dataUrl: string): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(dataUrl, "activeCustomBackground");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.error("Failed to save background to IndexedDB:", err);
  }
}

export async function getCustomWallpaperDB(): Promise<string | null> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get("activeCustomBackground");
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteCustomWallpaperDB(): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete("activeCustomBackground");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.error("Failed to delete background from IndexedDB:", err);
  }
}

export function compressImageToWebP(file: File, maxDim = 1920, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject("Canvas context unavailable");
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const webpDataUrl = canvas.toDataURL("image/webp", quality);
        resolve(webpDataUrl);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}