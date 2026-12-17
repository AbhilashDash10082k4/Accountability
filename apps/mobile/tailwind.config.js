/** @type {import('tailwindcss').Config} */
module.exports = {
  // NOTE: Update this to include the paths to all files that contain Nativewind classes.
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}", "./features/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        background: "#0b1018",
        surface: "#0b1018",
        "on-surface": "#e9edf5",
        primary: "#9ba8bb",
        secondary: "#5b91e8",
        tertiary: "#8eb8f2",
        "surface-container": "#172333",
        "surface-variant": "#253143",
        "on-surface-variant": "#9ba8bb",
        "secondary-container": "#5b91e8",
        "on-secondary-fixed": "#ffffff",
        "secondary-fixed-dim": "#8eb8f2",
      },
      fontFamily: {
        inter: ["Inter"],
        geist: ["Geist"],
      },
    },
  },
  plugins: [],
}