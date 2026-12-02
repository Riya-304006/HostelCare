import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        heading: ["var(--font-heading)", "'Space Grotesk'", "sans-serif"],
        body: ["var(--font-body)", "'DM Sans'", "sans-serif"],
        sans: ["var(--font-body)", "'DM Sans'", "sans-serif"],
      },
      colors: {
        // Charcoal x Burnt Orange Palette Tokens
        charcoal: {
          50: "#F5F5F5",
          100: "#E5E5E5",
          200: "#CCCCCC",
          300: "#A3A3A3",
          400: "#737373",
          500: "#525252",
          600: "#404040", // Dark mode border
          700: "#262626", // Dark mode card / Light mode sidebar
          800: "#1F1F1F", // Dark elevated / input
          900: "#171717", // Dark mode main bg
          950: "#101010", // Dark mode sidebar
        },
        burnt: {
          50: "#FFF7F0",  // Light mode main bg
          100: "#FFEDD5", // Light mode nav active bg
          200: "#FED7AA",
          300: "#FDBA74", // Soft amber / Secondary accent
          400: "#FB923C",
          500: "#F97316", // Burnt orange primary accent (dark mode button)
          600: "#EA580C", // Light mode primary button
          700: "#C2410C",
          800: "#9A3412", // Light mode nav active text
          900: "#7C2D12",
          950: "#42210F", // Dark mode nav active bg
        },
        cream: {
          50: "#FFFDFB",
          100: "#FFF7F0",
          200: "#FFF1E6", // Warm highlight
        },
        theme: {
          main: "var(--bg-main)",
          sidebar: "var(--bg-sidebar)",
          card: "var(--bg-card)",
          secondary: "var(--bg-secondary)",
          elevated: "var(--bg-elevated)",
          accent: "var(--primary-accent)",
          accentSecondary: "var(--secondary-accent)",
          textPrimary: "var(--text-primary)",
          textSecondary: "var(--text-secondary)",
          border: "var(--border-color)",
          navSelectedBg: "var(--nav-selected-bg)",
          navSelectedText: "var(--nav-selected-text)",
        },
      },
    },
  },
  plugins: [],
};

export default config;
