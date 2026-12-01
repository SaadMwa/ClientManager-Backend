import type { NextFunction, Request, Response } from "express";
import { getAllowedOrigins } from "../config/env.js";

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
const csrfHeaderName = "x-csrf-protection";

export const isTrustedStateChangingRequest = (origin: string | undefined, csrfHeader: string | undefined) => {
  if (!origin || csrfHeader !== "1") return false;

  const configuredOrigins = getAllowedOrigins();
  const developmentOrigins = process.env.NODE_ENV === "production" ? [] : ["http://localhost:5173", "http://127.0.0.1:5173"];
  return [...configuredOrigins, ...developmentOrigins].includes(origin);
};

export const protectCsrf = (req: Request, res: Response, next: NextFunction) => {
  if (safeMethods.has(req.method)) return next();

  const origin = req.get("origin");
  const csrfHeader = req.get(csrfHeaderName);
  if (!isTrustedStateChangingRequest(origin, csrfHeader)) {
    return res.status(403).json({ message: "CSRF validation failed" });
  }

  return next();
};
