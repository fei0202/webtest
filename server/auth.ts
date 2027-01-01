import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import type { RequestHandler } from "express";

const SESSION_HOURS = 8;
const MIN_PASSWORD_LENGTH = 12;

// Without SESSION_SECRET, sessions simply stop being valid when the server restarts.
const fallbackSecret = randomBytes(32).toString("hex");

const sha256 = (value: string) => createHash("sha256").update(value).digest();

function adminPassword(): string | undefined {
  const password = process.env.ADMIN_PASSWORD;
  return password && password.length >= MIN_PASSWORD_LENGTH ? password : undefined;
}

export const isAdminConfigured = () => adminPassword() !== undefined;

export function checkPassword(candidate: unknown): boolean {
  const password = adminPassword();
  if (!password || typeof candidate !== "string") return false;
  return timingSafeEqual(sha256(candidate), sha256(password));
}

// The password is part of the key, so changing it invalidates existing sessions.
function sign(payload: string): string {
  const key = `${process.env.SESSION_SECRET || fallbackSecret}:${adminPassword()}`;
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function createToken(now = Date.now()): string {
  const expires = String(now + SESSION_HOURS * 60 * 60 * 1000);
  return `${expires}.${sign(expires)}`;
}

export function verifyToken(token: string, now = Date.now()): boolean {
  if (!isAdminConfigured()) return false;
  const [expires, signature, ...rest] = token.split(".");
  if (!expires || !signature || rest.length > 0) return false;
  if (!timingSafeEqual(sha256(signature), sha256(sign(expires)))) return false;
  return Number(expires) > now;
}

export function isAdminRequest(authorization: string | undefined): boolean {
  return !!authorization?.startsWith("Bearer ") && verifyToken(authorization.slice(7));
}

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (isAdminRequest(req.headers.authorization)) return next();
  res.status(401).json({ error: "Authentication required" });
};
