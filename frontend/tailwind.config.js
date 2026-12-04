/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        canvas: "var(--canvas)",
        inset: "var(--inset)",
        panel: "var(--panel)",
        foam: "var(--foam)",
        mist: "var(--mist)",
        faint: "var(--faint)",
        line: "var(--line)",
        brand: { DEFAULT: "var(--brand)", dark: "var(--brand-dark)" },
        navy: "var(--navy)",
      },
      fontFamily: {
        sans: ["Source Sans 3", "Salesforce Sans", "Segoe UI", "Arial", "sans-serif"],
        display: ["Source Sans 3", "Salesforce Sans", "Segoe UI", "Arial", "sans-serif"],
        mono: ["Roboto Mono", "Consolas", "monospace"],
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        sm: "0.125rem",
        md: "0.25rem",
        lg: "0.25rem",
        xl: "0.25rem",
        "2xl": "0.25rem",
        "3xl": "0.25rem",
        badge: "9999px",
      },
      boxShadow: {
        card: "0 2px 2px 0 rgba(0,0,0,0.1)",
        lift: "0 2px 3px 0 rgba(0,0,0,0.16)",
      },
    },
  },
  plugins: [],
};
