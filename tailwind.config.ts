/* ============================================================================
   Lotmark — tailwind.config.ts
   Utilities READ from the CSS variables in app/globals.css, so switching theme
   (light/dark) only swaps :root vars — no hardcoded hex in components.
   See BUILD_AND_DEMO_PLAN.md Part 3 §7 and Part 8.
   ============================================================================ */
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--surface)",
        "surface-2": "var(--surface-2)",
        "surface-sunken": "var(--surface-sunken)",
        ink: "var(--ink)",
        "ink-muted": "var(--ink-muted)",
        "ink-subtle": "var(--ink-subtle)",
        border: "var(--border)",
        "border-strong": "var(--border-strong)",
        focus: "var(--focus)",
        brand: {
          50: "var(--brand-50)", 100: "var(--brand-100)", 200: "var(--brand-200)",
          300: "var(--brand-300)", 400: "var(--brand-400)", 500: "var(--brand-500)",
          600: "var(--brand-600)", 700: "var(--brand-700)", 800: "var(--brand-800)",
          900: "var(--brand-900)",
        },
        good: "var(--good)", "good-fill": "var(--good-fill)",
        warning: "var(--warning)", "warning-fill": "var(--warning-fill)",
        critical: "var(--critical)", "critical-fill": "var(--critical-fill)",
        info: "var(--info)", "info-fill": "var(--info-fill)",
        "on-brand": "var(--on-brand)", "on-crit": "var(--on-crit)", "on-solid": "var(--on-solid)",
      },
      borderRadius: {
        none: "var(--radius-0)", sm: "var(--radius-sm)", DEFAULT: "var(--radius-sm)",
        md: "var(--radius-md)", lg: "var(--radius-lg)", pill: "var(--radius-pill)",
      },
      fontFamily: {
        display: ["var(--font-display)"],
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
      fontSize: {
        "display-xl": ["2.5rem", { lineHeight: "1.1", letterSpacing: "-0.02em" }],
        "display-l": ["2rem", { lineHeight: "1.15", letterSpacing: "-0.02em" }],
        h1: ["1.5rem", { lineHeight: "1.25", letterSpacing: "-0.01em" }],
        h2: ["1.25rem", { lineHeight: "1.3", letterSpacing: "-0.005em" }],
        h3: ["1rem", { lineHeight: "1.4" }],
        body: ["0.875rem", { lineHeight: "1.5" }],
        "body-sm": ["0.8125rem", { lineHeight: "1.45" }],
        label: ["0.75rem", { lineHeight: "1.3", letterSpacing: "0.04em" }],
        caption: ["0.6875rem", { lineHeight: "1.35", letterSpacing: "0.01em" }],
        mono: ["0.8125rem", { lineHeight: "1.45" }],
      },
      boxShadow: { 1: "var(--shadow-1)", 2: "var(--shadow-2)", 3: "var(--shadow-3)" },
      transitionTimingFunction: {
        standard: "cubic-bezier(.2,0,0,1)",
        out: "cubic-bezier(.2,.7,.2,1)",
      },
    },
  },
  plugins: [],
};

export default config;
