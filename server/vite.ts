import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import type { Server } from "http";

// Works from both server/ (development) and dist/ (bundled)
const projectRoot = path.resolve(import.meta.dirname, "..");

export function log(message: string) {
  console.log(`${new Date().toLocaleTimeString("en-US")} [server] ${message}`);
}

export async function setupVite(app: Express, server: Server) {
  // Loaded on demand: Vite is a dev dependency and absent in production
  const { createServer } = await import("vite");
  const vite = await createServer({
    configFile: path.join(projectRoot, "vite.config.ts"),
    server: { middlewareMode: true, hmr: { server } },
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    try {
      const template = await fs.promises.readFile(
        path.join(projectRoot, "client", "index.html"),
        "utf-8",
      );
      const page = await vite.transformIndexHtml(req.originalUrl, template);
      res.status(200).type("html").end(page);
    } catch (error) {
      vite.ssrFixStacktrace(error as Error);
      next(error);
    }
  });
}

export function serveStatic(app: Express) {
  const distPath = path.join(projectRoot, "dist", "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(`Could not find ${distPath}. Run "npm run build" first.`);
  }

  app.use(express.static(distPath));
  // Client-side routes such as /admin
  app.use("*", (_req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}
