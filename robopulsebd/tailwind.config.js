const c = (v) => `rgb(var(--${v}) / <alpha-value>)`;
module.exports = {
  content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: { bg: c("bg"), surface: c("surface"), raised: c("raised"), line: c("line"), ink: c("text"), muted: c("muted"), accent: c("accent"), accent2: c("accent2") },
      fontFamily: { sans: ['"Sora"', "system-ui", "sans-serif"], display: ['"Chakra Petch"', '"Sora"', "sans-serif"] },
    },
  },
  plugins: [],
};
