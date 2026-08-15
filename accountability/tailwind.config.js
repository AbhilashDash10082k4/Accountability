/** @type {import('tailwindcss').Config} */
export const content = [
  "./src/app/**/*.{js,jsx,ts,tsx}",
  "./src/components/**/*.{js,jsx,ts,tsx}",
  "./src/features/**/*.{js,jsx,ts,tsx}",
];
export const presets = [require("nativewind/preset")];
export const theme = {
  extend: {
    colors: {
      background: "#051424",
      surface: "#051424",
      "on-surface": "#d4e4fa",
      primary: "#c6c6cc",
      secondary: "#44e2cd",
      tertiary: "#bdc2ff",
      "surface-container": "#122131",
      "surface-variant": "#273647",
      "on-surface-variant": "#c6c6cb",
      "secondary-container": "#03c6b2",
      "on-secondary-fixed": "#00201c",
      "secondary-fixed-dim": "#3cddc7",
    },
    fontFamily: {
      inter: ["Lato"],
      geist: ["Lato"],
      lato: ["Lato"],
      "lato-bold": ["Lato-Bold"],
      "lato-light": ["Lato-Light"],
      "lato-black": ["Lato-Black"],
    },
  },
};
export const plugins = [];
