export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ['"IBM Plex Sans"', "system-ui", "sans-serif"] },
      colors: {
        ink: { DEFAULT: "#1c2530", soft: "#566273", faint: "#8a95a5" },
        paper: { DEFAULT: "#f5f6f4", card: "#ffffff", line: "#e2e5e1" },
        brand: { DEFAULT: "#0f766e", dark: "#0b5b55", tint: "#e3f1ef" },
      },
    },
  },
  plugins: [],
};
