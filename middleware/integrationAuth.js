import crypto from "node:crypto";
import { config } from "../config/env.js";

const bearerToken = (req) => {
  const value = req.get("authorization") || "";
  const match = value.match(/^Bearer\s+(.+)$/i);
  return match?.[1] || "";
};

const matches = (provided, expected) => {
  if (!provided || !expected) return false;
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return providedBuffer.length === expectedBuffer.length
    && crypto.timingSafeEqual(providedBuffer, expectedBuffer);
};

export const requireResolveReferralAuth = (req, res, next) => {
  if (!matches(bearerToken(req), config.integration.resolveToCheckToken)) {
    return res.status(401).json({ error: "unauthenticated", message: "A valid bearer token is required." });
  }
  next();
};

export const requireResolveLinkAuth = (req, res, next) => {
  if (!matches(bearerToken(req), config.integration.checkToResolveToken)) {
    return res.status(401).json({ error: "unauthenticated", message: "A valid bearer token is required." });
  }
  next();
};
