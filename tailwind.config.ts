import type { Config } from "tailwindcss";

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

// Each shade resolves to a CSS variable (see globals.css) so the palette can switch with the theme.
const themed = (name: string, shades: readonly number[] = SHADES) =>
  Object.fromEntries(shades.map(s => [s, `rgb(var(--${name}-${s}) / <alpha-value>)`]));

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: "rgb(var(--surface) / <alpha-value>)",
        gray: themed("gray"),
        red: themed("red"),
        green: themed("green"),
        amber: themed("amber"),
        yellow: themed("yellow"),
        blue: themed("blue"),
        purple: themed("purple"),
        primary: {
          DEFAULT: "rgb(var(--primary-600) / <alpha-value>)",
          ...themed("primary", [50, 100, 500, 600, 700]),
        },
        warning: "#f59e0b",
        income: "#16a34a",
        expense: "#dc2626",
      },
    },
  },
  plugins: [],
};

export default config;
