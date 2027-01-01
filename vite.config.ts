import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base יחסי: אותו build עובד בכל כתובת אירוח, גם בתוך תיקייה
export default defineConfig({ base: "./", plugins: [react()] });
