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

// קבצי המנוע שקורא טקסט מתמונות. נטענים רק כשמייבאים תמונה או קובץ סרוק
const OCR_FILES = {
  "worker.min.js": "tesseract.js/dist/worker.min.js",
  "tesseract-core-simd-lstm.wasm.js": "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "heb.traineddata.gz": "@tesseract.js-data/heb/4.0.0_best_int/heb.traineddata.gz",
  "eng.traineddata.gz": "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
};
const ocr = (): Plugin => ({
  name: "ocr",
  apply: "build",
  generateBundle() {
    for (const [name, path] of Object.entries(OCR_FILES))
      this.emitFile({ type: "asset", fileName: `ocr/${name}`, source: readFileSync(`node_modules/${path}`) });
  },
});

// base יחסי: אותו build עובד בכל כתובת אירוח, גם בתוך תיקייה
export default defineConfig({ base: "./", plugins: [react(), ocr(), offline()] });
