/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],

  theme: {
    extend: {
      colors: {
        brand: {
          50: "#fff4ed",
          100: "#ffe5d5",
          200: "#ffc9ab",
          300: "#ffa575",
          400: "#fa824d",
          500: "#f36b36",
          600: "#df5928",
          700: "#b84b22",
          800: "#943d20",
          900: "#79351f",
        },

        surface: "#f7f7f7",
        heading: "#171717",
        muted: "#737373",
        border: "#e5e5e5",

        success: "#16a34a",
        warning: "#ca8a04",
        danger: "#dc2626",
        info: "#2563eb",
      },

      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },

      borderRadius: {
        input: "10px",
        button: "12px",
        card: "16px",
        panel: "20px",
      },

      boxShadow: {
        card: "0 4px 20px rgba(0, 0, 0, 0.05)",
        panel: "0 8px 32px rgba(0, 0, 0, 0.08)",
        brand: "0 4px 12px rgba(243, 107, 54, 0.18)",
      },

      keyframes: {
        fadeIn: {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },

        slideUp: {
          from: {
            opacity: "0",
            transform: "translateY(10px)",
          },
          to: {
            opacity: "1",
            transform: "translateY(0)",
          },
        },
      },

      animation: {
        "fade-in": "fadeIn 250ms ease-out",
        "slide-up": "slideUp 350ms ease-out",
      },
    },
  },

  // Keep existing pages safe during the Tailwind migration.
  corePlugins: {
    preflight: false,
  },

  plugins: [],
};