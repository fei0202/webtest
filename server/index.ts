import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { isAdminConfigured } from "./auth";
import { errorHandler, registerRoutes } from "./routes";
import { log, serveStatic, setupVite } from "./vite";

const app = express();
app.disable("x-powered-by");
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);

app.use((_req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  });
  next();
});
app.use(express.json({ limit: "1mb" }));

// Log the request line only: bodies contain contact details and session tokens.
app.use("/api", (req, res, next) => {
  const start = Date.now();
  const path = req.baseUrl + req.path;
  res.on("finish", () => log(`${req.method} ${path} ${res.statusCode} in ${Date.now() - start}ms`));
  next();
});

registerRoutes(app);

const server = createServer(app);

if (process.env.NODE_ENV === "production") {
  serveStatic(app);
} else {
  await setupVite(app, server);
}
app.use(errorHandler);

if (!process.env.DATABASE_URL) {
  console.warn("DATABASE_URL is not set: data APIs will return 503.");
}
if (!isAdminConfigured()) {
  console.warn("ADMIN_PASSWORD is not set or shorter than 12 characters: admin login is disabled.");
}

const port = Number(process.env.PORT) || 8000;
server.listen(port, "0.0.0.0", () => log(`serving on http://localhost:${port}`));
