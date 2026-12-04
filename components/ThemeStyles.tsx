import { THEMES, type ThemeId, type ThemeDefinition } from "@/lib/themes";

const CSS_TOKEN_NAMES: Record<keyof ThemeDefinition["tokens"], string> = {
  brand: "brand",
  brandDark: "brand-dark",
  brandSoft: "brand-soft",
  accent: "accent",
  onBrand: "on-brand",
  onAccent: "on-accent",
  surface: "surface",
  ink: "ink",
};

function hexToRgbChannels(hex: string): string {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) {
    throw new Error(`Invalid theme color: ${hex}`);
  }

  return `${parseInt(match[1], 16)} ${parseInt(match[2], 16)} ${parseInt(match[3], 16)}`;
}

function tokenDeclarations(theme: ThemeDefinition): string {
  return Object.entries(theme.tokens)
    .map(([key, value]) => {
      const name = CSS_TOKEN_NAMES[key as keyof ThemeDefinition["tokens"]];
      return `--${name}: ${hexToRgbChannels(value)};`;
    })
    .join("\n");
}

export default function ThemeStyles({ baseTheme }: { baseTheme: ThemeId }) {
  const base = THEMES.find((theme) => theme.id === baseTheme) ?? THEMES[0];
  const css = [
    `:root {\n${tokenDeclarations(base)}\n}`,
    `.admin-theme.admin-theme {\n${tokenDeclarations(THEMES[0])}\n}`,
    ...THEMES.map(
      (theme) =>
        `[data-theme="${theme.id}"] {\n${tokenDeclarations(theme)}\n}`
    ),
  ].join("\n");

  return <style>{css}</style>;
}
