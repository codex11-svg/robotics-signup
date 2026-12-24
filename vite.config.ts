import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { GET as teamPassStatus } from "./app/api/team-pass/status/route";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function teamPassStatusApi(): Plugin {
  const handler = (
    req: { method?: string; url?: string },
    res: {
      statusCode: number;
      setHeader: (name: string, value: string) => void;
      end: (body: Buffer | string) => void;
    },
    next: () => void
  ) => {
    if (req.method !== "GET") {
      next();
      return;
    }

    const url = new URL(req.url ?? "/", "http://localhost");
    teamPassStatus(new Request(url.toString(), { method: "GET" }))
      .then(async (response) => {
        const body = Buffer.from(await response.arrayBuffer());
        res.statusCode = response.status;
        response.headers.forEach((value, key) => res.setHeader(key, value));
        res.end(body);
      })
      .catch(() => {
        res.statusCode = 500;
        res.setHeader("content-type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ error: "Team pass status API error." }));
      });
  };

  return {
    name: "team-pass-status-api",
    configureServer(server) {
      server.middlewares.use("/api/team-pass/status", handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use("/api/team-pass/status", handler);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), teamPassStatusApi()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom")) {
            return "react-vendor";
          }
          if (id.includes("node_modules/@supabase")) {
            return "supabase-vendor";
          }
          if (id.includes("node_modules/html5-qrcode")) {
            return "qr-scanner-vendor";
          }
          if (id.includes("node_modules/qrcode")) {
            return "qr-generator-vendor";
          }
          if (id.includes("node_modules/lucide-react")) {
            return "icons-vendor";
          }
          if (
            id.includes("node_modules/framer-motion") ||
            id.includes("node_modules/gsap") ||
            id.includes("node_modules/lenis")
          ) {
            return "motion-vendor";
          }
          return undefined;
        },
      },
    },
  },
});
