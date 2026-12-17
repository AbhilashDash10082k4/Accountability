/* global __dirname */
const path = require("node:path");

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    path.resolve(__dirname, "app/**/*.{js,jsx,ts,tsx}"),
    path.resolve(__dirname, "components/**/*.{js,jsx,ts,tsx}"),
    path.resolve(__dirname, "features/**/*.{js,jsx,ts,tsx}"),
  ],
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
};
