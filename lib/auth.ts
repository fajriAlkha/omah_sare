import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { RowDataPacket } from "mysql2";
import { getDb } from "@/lib/db";

const scrypt = promisify(scryptCallback);
export const SESSION_COOKIE = "omah_sare_session";
const SESSION_DAYS = 7;

export type AuthSession = {
  userId: number | null;
  role: "GUEST" | "ADMIN";
  name: string;
  email: string;
  phone: string;
};

export function hashToken(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, "hex");
  const actual = (await scrypt(password, salt, expected.length)) as Buffer;
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function makeDemoCode() {
  return String(randomBytes(4).readUInt32BE(0) % 1_000_000).padStart(6, "0");
}

export function hashCode(code: string) {
  return hashToken(`${process.env.AUTH_CODE_SECRET || "omah-sare-demo-change-me"}:${code}`);
}

export function safeEqual(left: string, right: string) {
  const a = createHash("sha256").update(left).digest();
  const b = createHash("sha256").update(right).digest();
  return timingSafeEqual(a, b);
}

export async function createSession(response: NextResponse, userId: number | null, role: "GUEST" | "ADMIN") {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await getDb().execute(
    "INSERT INTO hotel_sessions (user_id, role, token_hash, expires_at) VALUES (?, ?, ?, ?)",
    [userId, role, hashToken(token), expiresAt],
  );
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function getAuthSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [rows] = await getDb().query<(RowDataPacket & {
    user_id: number | null; role: "GUEST" | "ADMIN"; name: string | null;
    email: string | null; phone: string | null; expires_at: Date | string;
  })[]>(
    `SELECT s.user_id, s.role, u.name, u.email, u.phone, s.expires_at
     FROM hotel_sessions s LEFT JOIN hotel_users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > CURRENT_TIMESTAMP LIMIT 1`,
    [hashToken(token)],
  );
  const session = rows[0];
  if (!session) return null;
  if (session.role === "GUEST" && !session.user_id) return null;
  return {
    userId: session.user_id === null ? null : Number(session.user_id),
    role: session.role,
    name: session.name || "Administrator",
    email: session.email || process.env.ADMIN_EMAIL || "",
    phone: session.phone || "",
  };
}

export async function deleteCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) await getDb().execute("DELETE FROM hotel_sessions WHERE token_hash = ?", [hashToken(token)]);
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });
}

export async function requireGuest() {
  const session = await getAuthSession();
  if (!session || session.role !== "GUEST" || !session.userId) return null;
  return session;
}

export async function requireAdmin() {
  const session = await getAuthSession();
  if (!session || session.role !== "ADMIN") return null;
  return session;
}
