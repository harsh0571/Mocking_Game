import crypto from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "autopsy_admin_session";

function getAdminSecret(): string {
  return (process.env.ADMIN_SECRET ?? "").trim();
}

export function isAdminSecretConfigured(): boolean {
  return getAdminSecret().length > 0;
}

function deriveSessionToken(secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update("autopsy-admin-studio-v2")
    .digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyAdminPassword(candidate: string): boolean {
  const secret = getAdminSecret();
  if (!secret) return false;
  return safeEqual(candidate.trim(), secret);
}

export function createAdminSessionToken(): string | null {
  const secret = getAdminSecret();
  if (!secret) return null;
  return deriveSessionToken(secret);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const secret = getAdminSecret();
  if (!secret) return false;
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value ?? "";
  if (!token) return false;
  return safeEqual(token, deriveSessionToken(secret));
}
