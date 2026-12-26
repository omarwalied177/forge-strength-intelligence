import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { one, query } from "./db";

const COOKIE = "forge_session";
const SESSION_DAYS = 30;

export type User = {
  id: string;
  email: string;
  name: string;
  onboarded_at: string | null;
  units: string;
};

function hashToken(token: string) {
  return createHash("sha256").update(token + (process.env.AUTH_SECRET ?? "")).digest("hex");
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 11);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await query(
    "insert into sessions (user_id, token_hash, expires_at) values ($1, $2, $3)",
    [userId, hashToken(token), expires],
  );
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await query("delete from sessions where token_hash = $1", [hashToken(token)]);
  jar.delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  return one<User>(
    `select u.id, u.email, u.name, p.onboarded_at, coalesce(p.units,'kg') as units
       from sessions s
       join users u on u.id = s.user_id
       left join profiles p on p.user_id = u.id
      where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)],
  );
}

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  return user;
}
