import { NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured yet." }, { status: 503 });
  }

  const { username, password } = await request.json() as { username?: string; password?: string };
  const email = username?.trim().toLowerCase() === "admin" ? process.env.ADMIN_EMAIL : username?.trim();
  if (!email || !password) {
    return NextResponse.json({ error: "Enter your username and password." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return NextResponse.json({ error: "Incorrect username or password." }, { status: 401 });
  }

  const displayName = data.user.user_metadata.display_name || email.split("@")[0];
  const { error: setupError } = await supabase.rpc("initialize_household", {
    display_name: displayName,
    household_name: "Guzzy Home",
  });
  if (setupError) {
    return NextResponse.json({ error: "Signed in, but your household could not be prepared." }, { status: 500 });
  }

  return NextResponse.json({ authenticated: true });
}