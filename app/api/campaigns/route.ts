import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/server/account";
import { createClient } from "@/lib/supabase/server";

const MAX_BYTES = 300_000;

const putSchema = z.object({
  id: z.string().uuid(),
  videoId: z.string().max(40).default(""),
  videoTitle: z.string().max(300).default(""),
}).passthrough();

/** List the signed-in user's saved campaigns. Row level security scopes the query to them. */
export async function GET() {
  const account = await getAccount();
  if (!account.userId) return NextResponse.json({ campaigns: [] });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("campaigns")
    .select("data")
    .order("updated_at", { ascending: false })
    .limit(50);
  if (error) return NextResponse.json({ error: "Couldn't load saved posts." }, { status: 500 });

  return NextResponse.json({ campaigns: (data ?? []).map((row) => row.data) });
}

export async function PUT(req: Request) {
  const account = await getAccount();
  if (!account.userId) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return NextResponse.json({ error: "That is too large to save." }, { status: 413 });

  const parsed = putSchema.safeParse(JSON.parse(raw || "null"));
  if (!parsed.success) return NextResponse.json({ error: "Invalid campaign." }, { status: 400 });
  const campaign = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("campaigns").upsert({
    id: campaign.id,
    user_id: account.userId,
    video_id: campaign.videoId,
    title: campaign.videoTitle,
    data: campaign,
    updated_at: new Date().toISOString(),
  });
  if (error) return NextResponse.json({ error: "Couldn't save." }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const account = await getAccount();
  if (!account.userId) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Invalid id." }, { status: 400 });

  const supabase = await createClient();
  const { error } = await supabase.from("campaigns").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Couldn't delete." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
