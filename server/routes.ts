import express, { type ErrorRequestHandler, type Express, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { randomUUID } from "crypto";
import fs from "fs";
import multer from "multer";
import path from "path";
import { ZodError } from "zod";
import {
  insertAwardSchema,
  insertContactSchema,
  insertMediaSchema,
  insertNewsSchema,
  insertRobotSchema,
  insertTeamMemberSchema,
} from "@shared/schema";
import { checkPassword, createToken, isAdminConfigured, isAdminRequest, requireAdmin } from "./auth";
import { DatabaseUnavailableError } from "./db";
import { storage } from "./storage";

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// Express 4 does not forward rejected promises to the error handler by itself
const handle =
  (fn: RequestHandler): RequestHandler =>
  async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      next(error);
    }
  };

function parseId(value: string): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw new HttpError(400, "Invalid id");
  return id;
}

const limiter = (minutes: number, limit: number, skipSuccessfulRequests = false) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    skipSuccessfulRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again later" },
  });

const uploadDir = path.resolve("uploads");

// The stored extension comes from this list, never from the client's file name.
// SVG is left out on purpose because it can carry scripts.
const uploadExtensions: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => cb(null, randomUUID() + uploadExtensions[file.mimetype]),
  }),
  fileFilter: (_req, file, cb) => {
    if (Object.hasOwn(uploadExtensions, file.mimetype)) cb(null, true);
    else cb(new HttpError(400, "只允許上傳 JPG、PNG、GIF、WebP 圖片或 MP4、WebM、MOV 影片"));
  },
  limits: { fileSize: 50 * 1024 * 1024, files: 1 },
});

export function registerRoutes(app: Express) {
  fs.mkdirSync(uploadDir, { recursive: true });
  app.use("/uploads", express.static(uploadDir));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "healthy", timestamp: new Date().toISOString() });
  });

  app.post("/api/admin/login", limiter(15, 10, true), (req, res) => {
    if (!isAdminConfigured()) throw new HttpError(503, "Admin login is not configured");
    if (!checkPassword(req.body?.password)) throw new HttpError(401, "Invalid password");
    res.json({ success: true, token: createToken() });
  });

  // Contact form
  app.post(
    "/api/contact",
    limiter(15, 5),
    handle(async (req, res) => {
      const contact = await storage.createContact(insertContactSchema.parse(req.body));
      res.json({ success: true, id: contact.id });
    }),
  );
  app.get(
    "/api/contacts",
    requireAdmin,
    handle(async (_req, res) => {
      res.json(await storage.getContacts());
    }),
  );

  // News
  app.get(
    "/api/news",
    handle(async (_req, res) => {
      res.json(await storage.getNews());
    }),
  );
  app.post(
    "/api/news",
    requireAdmin,
    handle(async (req, res) => {
      res.json({ success: true, news: await storage.createNews(insertNewsSchema.parse(req.body)) });
    }),
  );
  app.delete(
    "/api/news/:id",
    requireAdmin,
    handle(async (req, res) => {
      await storage.deleteNews(parseId(req.params.id));
      res.json({ success: true });
    }),
  );

  // Media: hidden items are only listed for admins
  app.get(
    "/api/media",
    handle(async (req, res) => {
      const category = typeof req.query.category === "string" ? req.query.category : undefined;
      const includeHidden = isAdminRequest(req.headers.authorization);
      res.json(await storage.getMedia({ category, includeHidden }));
    }),
  );
  app.post(
    "/api/media",
    requireAdmin,
    handle(async (req, res) => {
      const media = await storage.createMedia(insertMediaSchema.parse(req.body));
      res.json({ success: true, media });
    }),
  );
  app.put(
    "/api/media/:id",
    requireAdmin,
    handle(async (req, res) => {
      const changes = insertMediaSchema.partial().parse(req.body);
      if (Object.keys(changes).length === 0) throw new HttpError(400, "Nothing to update");
      const media = await storage.updateMedia(parseId(req.params.id), changes);
      if (!media) throw new HttpError(404, "Media not found");
      res.json({ success: true, media });
    }),
  );
  app.delete(
    "/api/media/:id",
    requireAdmin,
    handle(async (req, res) => {
      await storage.deleteMedia(parseId(req.params.id));
      res.json({ success: true });
    }),
  );

  // Robots
  app.get(
    "/api/robots",
    handle(async (_req, res) => {
      res.json(await storage.getRobots());
    }),
  );
  app.post(
    "/api/robots",
    requireAdmin,
    handle(async (req, res) => {
      const robot = await storage.createRobot(insertRobotSchema.parse(req.body));
      res.json({ success: true, robot });
    }),
  );
  app.delete(
    "/api/robots/:id",
    requireAdmin,
    handle(async (req, res) => {
      await storage.deleteRobot(parseId(req.params.id));
      res.json({ success: true });
    }),
  );

  // Team members
  app.get(
    "/api/team-members",
    handle(async (_req, res) => {
      res.json(await storage.getTeamMembers());
    }),
  );
  app.post(
    "/api/team-members",
    requireAdmin,
    handle(async (req, res) => {
      const member = await storage.createTeamMember(insertTeamMemberSchema.parse(req.body));
      res.json({ success: true, member });
    }),
  );
  app.delete(
    "/api/team-members/:id",
    requireAdmin,
    handle(async (req, res) => {
      await storage.deleteTeamMember(parseId(req.params.id));
      res.json({ success: true });
    }),
  );

  // Awards
  app.get(
    "/api/awards",
    handle(async (_req, res) => {
      res.json(await storage.getAwards());
    }),
  );
  app.post(
    "/api/awards",
    requireAdmin,
    handle(async (req, res) => {
      const award = await storage.createAward(insertAwardSchema.parse(req.body));
      res.json({ success: true, award });
    }),
  );
  app.delete(
    "/api/awards/:id",
    requireAdmin,
    handle(async (req, res) => {
      await storage.deleteAward(parseId(req.params.id));
      res.json({ success: true });
    }),
  );

  app.post("/api/upload", requireAdmin, upload.single("file"), (req, res) => {
    if (!req.file) throw new HttpError(400, "未選擇檔案");
    res.json({ success: true, url: `/uploads/${req.file.filename}` });
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);

  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    res.status(400).json({ error: details.join("; ") });
  } else if (error instanceof DatabaseUnavailableError) {
    res.status(503).json({ error: error.message });
  } else if (error instanceof multer.MulterError) {
    res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ error: error.message });
  } else if (typeof error?.status === "number" && error.status < 500) {
    res.status(error.status).json({ error: error.message });
  } else if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
  } else {
    // Details stay in the server log. Drizzle puts query parameters (personal data) in
    // error.message, so prefer the underlying database error.
    const cause = error?.cause ?? error;
    console.error("Unhandled error:", cause?.stack || cause?.message || "unknown");
    res.status(500).json({ error: "Internal Server Error" });
  }
};
