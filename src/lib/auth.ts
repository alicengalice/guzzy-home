import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const sessionCookieName = "homebase-admin-session";
const sessionLifetimeSeconds = 60 * 60 * 24 * 7;

function getSessionSecret() {
  return process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || "";
}

function createSignature(payload: string) {
  return createHmac("sha256", getSessionSecret()).update(payload).digest("hex");
}

function valuesMatch(firstValue: string, secondValue: string) {
  const firstBuffer = Buffer.from(firstValue);
  const secondBuffer = Buffer.from(secondValue);

  return firstBuffer.length === secondBuffer.length && timingSafeEqual(firstBuffer, secondBuffer);
}

export function createSessionToken() {
  const payload = `${Date.now()}.${randomBytes(16).toString("hex")}`;
  return `${payload}.${createSignature(payload)}`;
}

export function isValidSessionToken(token: string | undefined) {
  if (!token || !getSessionSecret()) {
    return false;
  }

  const separatorIndex = token.lastIndexOf(".");
  const payload = token.slice(0, separatorIndex);
  const signature = token.slice(separatorIndex + 1);
  const timestamp = Number(payload.split(".")[0]);

  if (!payload || !signature || !Number.isFinite(timestamp)) {
    return false;
  }

  const ageInSeconds = (Date.now() - timestamp) / 1000;
  return ageInSeconds >= 0 && ageInSeconds < sessionLifetimeSeconds && valuesMatch(signature, createSignature(payload));
}

export { sessionLifetimeSeconds };