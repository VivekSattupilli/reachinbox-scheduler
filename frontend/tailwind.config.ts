import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f0f5ff",
          100: "#dbe6ff",
          500: "#4f6bff",
          600: "#3d54e0",
          700: "#2f42b3",
        },
      },
    },
  },
  plugins: [],
};
export default config;
