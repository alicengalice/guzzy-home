import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createSessionToken, sessionCookieName, sessionLifetimeSeconds } from "@/lib/auth";

export async function POST(request: Request) {
  const { username, password } = await request.json() as { username?: string; password?: string };
  const expectedUsername = process.env.ADMIN_USERNAME || "admin";
  const expectedPassword = process.env.ADMIN_PASSWORD;

  if (!expectedPassword || username !== expectedUsername || password !== expectedPassword) {
    return NextResponse.json({ error: "Incorrect username or password." }, { status: 401 });
  }

  const cookieStore = await cookies();
  cookieStore.set(sessionCookieName, createSessionToken(), {
    httpOnly: true,
    maxAge: sessionLifetimeSeconds,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  return NextResponse.json({ authenticated: true });
}