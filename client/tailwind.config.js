export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"]
      },
      boxShadow: {
        card: "0 1px 3px 0 rgb(15 23 42 / 0.05), 0 1px 2px -1px rgb(15 23 42 / 0.04)",
        "card-hover": "0 14px 30px -8px rgb(15 23 42 / 0.1), 0 4px 10px -4px rgb(136 19 55 / 0.06)",
        glow: "0 0 0 1px rgb(190 18 60 / 0.12), 0 10px 28px -6px rgb(190 18 60 / 0.18)"
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" }
        },
        "pulse-beacon": {
          "0%, 100%": { transform: "scale(1)", opacity: "0.85" },
          "50%": { transform: "scale(1.65)", opacity: "0" }
        },
        "ecg-flow": {
          "0%": { strokeDashoffset: "520" },
          "100%": { strokeDashoffset: "0" }
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" }
        }
      },
      animation: {
        "fade-up": "fade-up 0.45s cubic-bezier(0.22, 1, 0.36, 1) both",
        "fade-in": "fade-in 0.35s ease-out both",
        "pulse-beacon": "pulse-beacon 1.8s cubic-bezier(0, 0, 0.2, 1) infinite",
        "ecg-flow": "ecg-flow 3.4s linear infinite",
        float: "float 5s ease-in-out infinite"
      }
    }
  },
  plugins: []
};
