import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { APP_VERSION } from "./src/news";

// יוצר את sw.js (עבודה בלי אינטרנט) ואת version.json (בדיקה אם יש גרסה חדשה)
const offline = (): Plugin => ({
  name: "offline",
  apply: "build",
  enforce: "post",
  generateBundle(_, bundle) {
    const built = Object.keys(bundle).filter((f) => f.startsWith("assets/"));
    const files = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", ...built];
    const hash = built.join("").replace(/[^\w]/g, "").slice(-40);
    const source = readFileSync("src/sw.template.js", "utf8")
      .replace("__VERSION__", `${APP_VERSION}-${hash}`)
      .replace("__FILES__", JSON.stringify(files));
    this.emitFile({ type: "asset", fileName: "sw.js", source });
    this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ version: APP_VERSION }) });
  },
});

// base יחסי: אותו build עובד בכל כתובת אירוח, גם בתוך תיקייה
export default defineConfig({ base: "./", plugins: [react(), offline()] });
