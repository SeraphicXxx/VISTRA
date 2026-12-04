import "@/global.css";

const tailwindConfig = require("../../../tailwind.config.js");

export const brand = tailwindConfig.theme.extend.colors as Record<string, string>;
