import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // All colors are CSS vars resolved at runtime so dark/light flip is one line.
        bg: "var(--bg)",
        surface: "var(--surface)",
        "surface-2": "var(--surface-2)",
        border: "var(--border)",
        "border-soft": "var(--border-soft)",
        text: "var(--text)",
        "text-muted": "var(--text-muted)",
        "text-faint": "var(--text-faint)",
        accent: "var(--accent)",
        "accent-soft": "var(--accent-soft)",
        "accent-ring": "var(--accent-ring)",

        // Status hues (used as inline indicators only, never on surfaces).
        status: {
          backlog: "var(--status-backlog)",
          todo: "var(--status-todo)",
          progress: "var(--status-progress)",
          review: "var(--status-review)",
          done: "var(--status-done)",
        },
        priority: {
          low: "var(--priority-low)",
          medium: "var(--priority-medium)",
          high: "var(--priority-high)",
          urgent: "var(--priority-urgent)",
        },
      },
      borderRadius: {
        sm: "4px",
        DEFAULT: "6px",
        md: "6px",
        lg: "10px",
        xl: "14px",
      },
      spacing: {
        "px-half": "0.5px",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        // 5-step scale, 1.25 ratio. Fixed rem (per typography.md app-UI rule).
        "2xs": ["0.6875rem", { lineHeight: "1rem", letterSpacing: "0.01em" }], // 11px
        xs: ["0.75rem", { lineHeight: "1.1rem", letterSpacing: "0.01em" }],   // 12px
        sm: ["0.8125rem", { lineHeight: "1.2rem" }],                           // 13px
        base: ["0.875rem", { lineHeight: "1.4rem" }],                          // 14px (body)
        lg: ["1rem", { lineHeight: "1.5rem" }],                                // 16px
        xl: ["1.0625rem", { lineHeight: "1.5rem" }],                           // 17px (title)
        "2xl": ["1.375rem", { lineHeight: "1.7rem" }],                         // 22px (headline)
        "3xl": ["1.75rem", { lineHeight: "2rem" }],                            // 28px (display)
      },
      transitionTimingFunction: {
        "out-quart": "cubic-bezier(0.25, 1, 0.5, 1)",
        "out-expo": "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      transitionDuration: {
        120: "120ms",
        180: "180ms",
        200: "200ms",
      },
      boxShadow: {
        // Restrained, ambient. Never used on resting surfaces.
        ambient: "0 4px 16px -4px rgb(0 0 0 / 0.18), 0 2px 6px -2px rgb(0 0 0 / 0.12)",
        "ambient-lg": "0 12px 40px -8px rgb(0 0 0 / 0.32), 0 4px 12px -2px rgb(0 0 0 / 0.18)",
        "drag": "0 8px 24px -4px rgb(0 0 0 / 0.28), 0 2px 6px -2px rgb(0 0 0 / 0.16)",
      },
      keyframes: {
        "panel-in": {
          from: { transform: "translateX(100%)" },
          to: { transform: "translateX(0)" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      },
      animation: {
        "panel-in": "panel-in 200ms cubic-bezier(0.25, 1, 0.5, 1)",
        "fade-in": "fade-in 120ms cubic-bezier(0.25, 1, 0.5, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
