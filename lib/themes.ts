export type ThemeDefinition = {
  id: string;
  label: string;
  group: "yearround" | "festive";
  tokens: {
    brand: string;
    brandDark: string;
    brandSoft: string;
    accent: string;
    onBrand: string;
    onAccent: string;
    surface: string;
    ink: string;
  };
  strip: readonly string[];
  greeting: string | null;
};

export const THEMES = [
  {
    id: "base",
    label: "Magenta and marigold",
    group: "yearround",
    tokens: {
      brand: "#C2185B",
      brandDark: "#5B0F33",
      brandSoft: "#FDE7F0",
      accent: "#FFB300",
      onBrand: "#FFFFFF",
      onAccent: "#3B2300",
      surface: "#FFF9F3",
      ink: "#2A1520",
    },
    strip: ["#FFB300"],
    greeting: null,
  },
  {
    id: "peacock",
    label: "Peacock teal and coral",
    group: "yearround",
    tokens: {
      brand: "#00838F",
      brandDark: "#06383F",
      brandSoft: "#E0F7FA",
      accent: "#FF6F4D",
      onBrand: "#FFFFFF",
      onAccent: "#3B0F05",
      surface: "#FFFBF5",
      ink: "#0E2A2E",
    },
    strip: ["#FF6F4D"],
    greeting: null,
  },
  {
    id: "royal",
    label: "Royal purple and saffron",
    group: "yearround",
    tokens: {
      brand: "#6A1B9A",
      brandDark: "#2E0A47",
      brandSoft: "#F3E5F5",
      accent: "#FF8F00",
      onBrand: "#FFFFFF",
      onAccent: "#2B1600",
      surface: "#FFF8EE",
      ink: "#241031",
    },
    strip: ["#FF8F00"],
    greeting: null,
  },
  {
    id: "emerald",
    label: "Fresh emerald and coral",
    group: "yearround",
    tokens: {
      brand: "#08805A",
      brandDark: "#064E3B",
      brandSoft: "#D1FAE5",
      accent: "#FF6B57",
      onBrand: "#FFFFFF",
      onAccent: "#3A0D07",
      surface: "#F7FFFB",
      ink: "#0B2E22",
    },
    strip: ["#FF6B57"],
    greeting: null,
  },
  {
    id: "deepavali",
    label: "Deepavali glow",
    group: "festive",
    tokens: {
      brand: "#C2410C",
      brandDark: "#1F1147",
      brandSoft: "#FFF1D6",
      accent: "#FFC21A",
      onBrand: "#FFFFFF",
      onAccent: "#2A1405",
      surface: "#FFFAEB",
      ink: "#2A1405",
    },
    strip: ["#FFC21A", "#C2410C", "#1F1147"],
    greeting: "Happy Deepavali! Gifts, jewellery and pooja items",
  },
  {
    id: "navaratri",
    label: "Kumkum and gold",
    group: "festive",
    tokens: {
      brand: "#B71C1C",
      brandDark: "#4A0A0A",
      brandSoft: "#FDECEA",
      accent: "#E0A100",
      onBrand: "#FFFFFF",
      onAccent: "#2B1D00",
      surface: "#FFF8F0",
      ink: "#2A0F0F",
    },
    strip: ["#E0A100", "#B71C1C", "#E0A100"],
    greeting: "Happy Navaratri! Golu and pooja essentials",
  },
  {
    id: "pongal",
    label: "Pongal harvest",
    group: "festive",
    tokens: {
      brand: "#F2A900",
      brandDark: "#3B2A06",
      brandSoft: "#FFF4CC",
      accent: "#2E7D32",
      onBrand: "#2B1A00",
      onAccent: "#FFFFFF",
      surface: "#FFFCF2",
      ink: "#2B1A00",
    },
    strip: ["#2E7D32", "#F2A900", "#2E7D32"],
    greeting: "Happy Pongal! Gifts for the harvest festival",
  },
  {
    id: "holi",
    label: "Holi colours",
    group: "festive",
    tokens: {
      brand: "#6D28D9",
      brandDark: "#2E1065",
      brandSoft: "#F3E8FF",
      accent: "#FFD60A",
      onBrand: "#FFFFFF",
      onAccent: "#2B2200",
      surface: "#FFFBFF",
      ink: "#1E1033",
    },
    strip: ["#E91E63", "#FFD60A", "#22D3EE", "#7CB342"],
    greeting: "Happy Holi! Bright colours, brighter offers",
  },
  {
    id: "christmas",
    label: "Christmas",
    group: "festive",
    tokens: {
      brand: "#C62828",
      brandDark: "#0F3D24",
      brandSoft: "#FDECEC",
      accent: "#F5B301",
      onBrand: "#FFFFFF",
      onAccent: "#2B1D00",
      surface: "#FFFBF5",
      ink: "#14261A",
    },
    strip: ["#C62828", "#F5B301", "#15803D"],
    greeting: "Merry Christmas! Gifts for everyone on your list",
  },
  {
    id: "newyear",
    label: "New Year",
    group: "festive",
    tokens: {
      brand: "#C99700",
      brandDark: "#0B1437",
      brandSoft: "#FBF3D5",
      accent: "#CBD5E1",
      onBrand: "#1A1200",
      onAccent: "#0B1437",
      surface: "#FBFAF7",
      ink: "#0B1437",
    },
    strip: ["#C99700", "#CBD5E1", "#0B1437"],
    greeting: "Happy New Year! Fresh arrivals for a fresh start",
  },
  {
    id: "tricolour",
    label: "Tricolour",
    group: "festive",
    tokens: {
      brand: "#1D4ED8",
      brandDark: "#0B1F5B",
      brandSoft: "#E8EEFF",
      accent: "#FF9933",
      onBrand: "#FFFFFF",
      onAccent: "#2B1600",
      surface: "#FFFFFF",
      ink: "#0B1A3D",
    },
    strip: ["#FF9933", "#FFFFFF", "#138808"],
    greeting: "Happy Republic Day!",
  },
  {
    id: "eid",
    label: "Eid",
    group: "festive",
    tokens: {
      brand: "#0F766E",
      brandDark: "#042F2E",
      brandSoft: "#CCFBF1",
      accent: "#D4AF37",
      onBrand: "#FFFFFF",
      onAccent: "#2A2200",
      surface: "#FAFFFD",
      ink: "#052E2B",
    },
    strip: ["#D4AF37", "#0F766E", "#D4AF37"],
    greeting: "Eid Mubarak! Gifts and festive accessories",
  },
] as const satisfies readonly ThemeDefinition[];

export type ThemeId = (typeof THEMES)[number]["id"];

export type DefaultScheduleEntry = {
  theme: ThemeId;
  start: string;
  end: string;
  greeting?: string;
};

export const DEFAULT_SCHEDULE: readonly DefaultScheduleEntry[] = [
  { theme: "pongal", start: "01-13", end: "01-17" },
  {
    theme: "tricolour",
    start: "01-22",
    end: "01-26",
    greeting: "Happy Republic Day!",
  },
  {
    theme: "tricolour",
    start: "08-10",
    end: "08-15",
    greeting: "Happy Independence Day!",
  },
  { theme: "christmas", start: "12-01", end: "12-25" },
  { theme: "newyear", start: "12-26", end: "01-02" },
];

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && THEMES.some((theme) => theme.id === value);
}
