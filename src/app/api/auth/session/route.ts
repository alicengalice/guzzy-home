import { NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ authenticated: false, configured: false });
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  return NextResponse.json({ authenticated: Boolean(data?.claims?.sub), configured: true });
}