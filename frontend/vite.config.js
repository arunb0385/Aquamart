import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
    const target = loadEnv(mode, process.cwd(), "").BACKEND_URL || "http://localhost:5001";
    // "npm run dev:admin" opens the admin panel on its own port, so an admin and a customer can be logged in at the same time.
    const isAdmin = mode === "admin";
    return {
        cacheDir: isAdmin ? "node_modules/.vite-admin" : "node_modules/.vite",
        plugins: [react(), tailwindcss()],
        // In development the API and uploaded images are served from the backend.
        server: { port: isAdmin ? 5174 : 5173, strictPort: true, open: isAdmin ? "/admin" : false, proxy: { "/web": target, "/uploads": target } },
    };
});
