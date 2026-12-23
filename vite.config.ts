import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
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
  plugins: [react(), tailwindcss(), viteSingleFile(), teamPassStatusApi()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
