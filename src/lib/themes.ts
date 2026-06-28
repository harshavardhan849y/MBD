export const themeOptions = [
  {
    id: "white-glass",
    name: "White Glass",
    note: "Pure white, quiet contrast, and crisp edges.",
    swatches: ["#ffffff", "#f3f4f6", "#d1d5db"],
  },
  {
    id: "black-glass",
    name: "Black Glass",
    note: "Deep monochrome with clean premium contrast.",
    swatches: ["#020202", "#111111", "#3f3f46"],
  },
  {
    id: "sand-glass",
    name: "Sand Glass",
    note: "Warm and calm with subtle contrast.",
    swatches: ["#faf7f2", "#d8b28a", "#6b4f3a"],
  },
  {
    id: "sage-glass",
    name: "Sage Glass",
    note: "Muted green-gray with a calm studio feel.",
    swatches: ["#f3f6f1", "#b7c4b2", "#49584c"],
  },
  {
    id: "rose-glass",
    name: "Rose Glass",
    note: "Soft blush neutrals with understated depth.",
    swatches: ["#fbf6f7", "#d9b6bc", "#6f4c56"],
  },
] as const;

export type ThemeId = (typeof themeOptions)[number]["id"];

export const defaultTheme: ThemeId = "white-glass";

export function isThemeId(value: unknown): value is ThemeId {
  return themeOptions.some((theme) => theme.id === value);
}
