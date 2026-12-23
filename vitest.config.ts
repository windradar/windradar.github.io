import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // Modules that import the Supabase client need a URL to load; no test calls it
    env: { VITE_SUPABASE_URL: "http://supabase.test", VITE_SUPABASE_PUBLISHABLE_KEY: "test" },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
