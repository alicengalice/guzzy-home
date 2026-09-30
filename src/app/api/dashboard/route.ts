import { NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

async function getContext() {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured yet.", status: 503 as const };
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getClaims();
  const userId = authData?.claims?.sub;
  if (!userId) return { error: "You must sign in first.", status: 401 as const };
  const { data: membership, error } = await supabase.from("household_members").select("household_id").eq("user_id", userId).maybeSingle();
  if (error || !membership) return { error: "Your account is not connected to a household yet.", status: 403 as const };
  return { householdId: membership.household_id, supabase };
}

export async function GET() {
  const context = await getContext();
  if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
  const { data: media, error: mediaError } = await context.supabase.from("media_items").select("id, external_id, title, status, release_year, media_type, poster_url, description").eq("household_id", context.householdId).order("created_at");
  const { data: tasks, error: taskError } = await context.supabase.from("tasks").select("id, title, due_date, category, completed").eq("household_id", context.householdId).order("due_date");
  const { data: notes, error: noteError } = await context.supabase.from("notes").select("id, body, created_at").eq("household_id", context.householdId).order("created_at", { ascending: false });
  if (mediaError || taskError || noteError) return NextResponse.json({ error: "Could not load your household data." }, { status: 500 });
  return NextResponse.json({ media: media?.map((item) => ({ id: item.external_id, recordId: item.id, title: item.title, status: item.status, year: item.release_year, type: item.media_type, poster: item.poster_url, description: item.description })), tasks: tasks?.map((item) => ({ id: item.id, title: item.title, date: item.due_date, category: item.category, completed: item.completed })), notes: notes?.map((item) => ({ id: item.id, text: item.body, createdAt: item.created_at })) });
}

export async function POST(request: Request) {
  const context = await getContext();
  if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
  const body = await request.json() as { type?: string; item?: Record<string, unknown> };
  if (body.type === "media" && body.item) {
    const { id, title, status, year, type, poster, description } = body.item;
    const { error } = await context.supabase.from("media_items").insert({ household_id: context.householdId, external_id: id, title, status, release_year: year || null, media_type: type, poster_url: poster || null, description: description || null });
    if (!error) return NextResponse.json({ ok: true });
  }
  if (body.type === "task" && body.item) {
    const { title, date, category } = body.item;
    const { error } = await context.supabase.from("tasks").insert({ household_id: context.householdId, title, due_date: date, category });
    if (!error) return NextResponse.json({ ok: true });
  }
  if (body.type === "note" && body.item) {
    const { text } = body.item;
    const { error } = await context.supabase.from("notes").insert({ household_id: context.householdId, body: text });
    if (!error) return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Could not save that item." }, { status: 400 });
}

export async function PATCH(request: Request) {
  const context = await getContext();
  if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
  const { type, id, changes } = await request.json() as { type?: "media" | "task"; id?: string; changes?: Record<string, unknown> };
  const table = type === "media" ? "media_items" : type === "task" ? "tasks" : null;
  if (!table || !id || !changes) return NextResponse.json({ error: "Invalid update." }, { status: 400 });
  const mappedChanges = type === "media" ? { status: changes.status } : { completed: changes.completed };
  const { error } = await context.supabase.from(table).update(mappedChanges).eq("id", id).eq("household_id", context.householdId);
  return error ? NextResponse.json({ error: "Could not update that item." }, { status: 400 }) : NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const context = await getContext();
  if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const id = searchParams.get("id");
  const table = type === "media" ? "media_items" : type === "task" ? "tasks" : type === "note" ? "notes" : null;
  if (!table || !id) return NextResponse.json({ error: "Invalid delete." }, { status: 400 });
  const { error } = await context.supabase.from(table).delete().eq("id", id).eq("household_id", context.householdId);
  return error ? NextResponse.json({ error: "Could not remove that item." }, { status: 400 }) : NextResponse.json({ ok: true });
}