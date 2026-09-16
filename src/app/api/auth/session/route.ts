import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isValidSessionToken, sessionCookieName } from "@/lib/auth";

export async function GET() {
  const cookieStore = await cookies();
  const authenticated = isValidSessionToken(cookieStore.get(sessionCookieName)?.value);
  return NextResponse.json({ authenticated });
}