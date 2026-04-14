import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import path from "node:path"

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) {
            return undefined
          }

          if (id.includes("react") || id.includes("scheduler")) {
            return "react-vendor"
          }

          if (id.includes("@tanstack/react-query")) {
            return "query-vendor"
          }

          if (id.includes("@tanstack")) {
            return "router-vendor"
          }

          if (id.includes("@radix-ui")) {
            return "radix-vendor"
          }

          if (id.includes("lucide-react") || id.includes("class-variance-authority") || id.includes("clsx") || id.includes("tailwind-merge")) {
            return "ui-vendor"
          }

          if (id.includes("zod")) {
            return "validation-vendor"
          }

          if (id.includes("emoji-mart") || id.includes("@emoji-mart")) {
            return "emoji-vendor"
          }

          if (id.includes("date-fns")) {
            return "date-vendor"
          }

          return "vendor"
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
})
