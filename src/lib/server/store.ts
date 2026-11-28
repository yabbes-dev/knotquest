import { randomUUID } from "node:crypto";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { questById, type QuestKind } from "@/content/event";
import { PHOTO_DWELL, photoSeconds } from "@/lib/dwell";

const BUCKET = "knotquest";
const SIGNED_URL_SECONDS = 60 * 60 * 2;

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type StoredGuest = { id: string; name: string };

export type StoredSubmission = {
  id: string;
  guestId: string;
  guestName: string;
  questId: string;
  kind: QuestKind;
  ext: string;
  hidden: boolean;
  createdAt: string;
  prompt: string;
};

type EveningRow = {
  photo_seconds: number | null;
  nudge_text: string | null;
  nudge_at: string | null;
};

type SubmissionRow = {
  id: string;
  guest_id: string;
  guest_name: string;
  quest_id: string;
  kind: QuestKind;
  storage_path: string;
  hidden: boolean;
  prompt: string | null;
  created_at: string;
};

type Database = {
  guests: StoredGuest[];
  submissions: StoredSubmission[];
  photoSeconds: number;
  nudgeText: string | null;
  nudgeAt: string | null;
};

const PHOTO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const VIDEO_EXT: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};

const CONTENT_TYPE: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

let client: SupabaseClient | null = null;

function supabase() {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured.");
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

function fail(error: { message: string } | null): asserts error is null {
  if (error) throw new Error(error.message);
}

function extensionOf(storagePath: string | null): string | null {
  if (!storagePath) return null;
  const ext = path.extname(storagePath);
  return ext || null;
}

function toSubmission(row: SubmissionRow): StoredSubmission {
  return {
    id: row.id,
    guestId: row.guest_id,
    guestName: row.guest_name,
    questId: row.quest_id,
    kind: row.kind,
    ext: extensionOf(row.storage_path) ?? "",
    hidden: row.hidden,
    createdAt: row.created_at,
    prompt: row.prompt?.trim() || questById(row.quest_id)?.prompt || "",
  };
}

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

export function contentTypeFor(ext: string): string {
  return CONTENT_TYPE[ext] ?? "application/octet-stream";
}

export async function readEvening(): Promise<Database> {
  const db = supabase();
  const evening = await db
    .from("evening")
    .select("photo_seconds, nudge_text, nudge_at")
    .eq("id", 1)
    .maybeSingle();
  fail(evening.error);
  const guests = await db.from("guests").select("id, name");
  fail(guests.error);
  const submissions = await db
    .from("submissions")
    .select("id, guest_id, guest_name, quest_id, kind, storage_path, hidden, prompt, created_at");
  fail(submissions.error);

  const row = evening.data as EveningRow | null;
  return {
    guests: (guests.data ?? []) as StoredGuest[],
    submissions: ((submissions.data ?? []) as SubmissionRow[]).map(toSubmission),
    photoSeconds: photoSeconds(row?.photo_seconds) ?? PHOTO_DWELL.fallback,
    nudgeText: row?.nudge_text?.trim() || null,
    nudgeAt: row?.nudge_at ?? null,
  };
}

export async function findGuestByName(name: string): Promise<StoredGuest | null> {
  const { data, error } = await supabase().from("guests").select("id, name").ilike("name", name);
  fail(error);
  const match = (data ?? []).find(
    (row) => row.name.localeCompare(name, undefined, { sensitivity: "accent" }) === 0,
  );
  return match ? { id: match.id, name: match.name } : null;
}

export async function createGuest(name: string): Promise<StoredGuest> {
  const guest = { id: randomUUID(), name };
  const { error } = await supabase().from("guests").insert(guest);
  fail(error);
  return guest;
}

export async function renameGuest(id: string, name: string): Promise<StoredGuest | null> {
  const db = supabase();
  const guest = await db.from("guests").update({ name }).eq("id", id).select("id, name").maybeSingle();
  fail(guest.error);
  if (!guest.data) return null;
  const submissions = await db.from("submissions").update({ guest_name: name }).eq("guest_id", id);
  fail(submissions.error);
  return guest.data as StoredGuest;
}

export async function setPhotoSeconds(seconds: number) {
  const { error } = await supabase().from("evening").update({ photo_seconds: seconds }).eq("id", 1);
  fail(error);
}

export async function setNudge(text: string) {
  const { error } = await supabase()
    .from("evening")
    .update({ nudge_text: text, nudge_at: new Date().toISOString() })
    .eq("id", 1);
  fail(error);
}

export type StoredPushSubscription = { endpoint: string; p256dh: string; auth: string };

export async function savePushSubscription(input: StoredPushSubscription) {
  const { error } = await supabase().from("push_subscriptions").upsert({
    endpoint: input.endpoint,
    p256dh: input.p256dh,
    auth: input.auth,
  });
  fail(error);
}

export async function listPushSubscriptions(): Promise<StoredPushSubscription[]> {
  const { data, error } = await supabase().from("push_subscriptions").select("endpoint, p256dh, auth");
  fail(error);
  return (data ?? []) as StoredPushSubscription[];
}

export async function deletePushSubscription(endpoint: string) {
  const { error } = await supabase().from("push_subscriptions").delete().eq("endpoint", endpoint);
  fail(error);
}

export async function setHidden(id: string, hidden: boolean): Promise<boolean> {
  const { data, error } = await supabase()
    .from("submissions")
    .update({ hidden })
    .eq("id", id)
    .select("id");
  fail(error);
  return (data ?? []).length > 0;
}

export async function deleteSubmission(id: string): Promise<boolean> {
  const db = supabase();
  const existing = await db.from("submissions").select("id, storage_path").eq("id", id).maybeSingle();
  fail(existing.error);
  if (!existing.data) return false;
  const removed = await db.from("submissions").delete().eq("id", id).select("id");
  fail(removed.error);
  if ((removed.data ?? []).length === 0) return false;
  if (existing.data.storage_path) {
    await db.storage.from(BUCKET).remove([existing.data.storage_path]);
  }
  return true;
}

const MAX_BYTES = 18 * 1024 * 1024;

export async function saveSubmission(input: {
  guestId: string;
  questId: string;
  type: string;
  bytes: Buffer;
  prompt?: string;
}): Promise<{ ok: true; submission: StoredSubmission } | { ok: false; error: string; status: number }> {
  if (!isUuid(input.guestId)) {
    return { ok: false, error: "We don't have your name. Go back and enter it again.", status: 400 };
  }
  const quest = questById(input.questId);
  if (!quest) return { ok: false, error: "That one isn't part of tonight.", status: 400 };
  if (input.bytes.length === 0 || input.bytes.length > MAX_BYTES) {
    return { ok: false, error: "That file is too big to send.", status: 413 };
  }

  const mime = input.type.split(";")[0]?.trim().toLowerCase() ?? "";
  const photoExt = PHOTO_EXT[mime];
  const videoExt = VIDEO_EXT[mime];
  if (!photoExt && !videoExt) {
    return { ok: false, error: "That file isn't a photo or a video.", status: 400 };
  }
  const ext = photoExt ?? videoExt ?? ".jpg";
  const kind: QuestKind = photoExt ? "photo" : "video";
  const db = supabase();

  const guest = await db.from("guests").select("id, name").eq("id", input.guestId).maybeSingle();
  fail(guest.error);
  if (!guest.data) return { ok: false, error: "We don't have your name. Go back and enter it again.", status: 400 };

  let prompt = quest.prompt;
  if (quest.custom) {
    prompt = (input.prompt ?? "").trim().replace(/\s+/g, " ");
    if (prompt.length < 1 || prompt.length > 80) {
      return { ok: false, error: "Write a short prompt, up to 80 letters.", status: 400 };
    }
  }

  const existing = await db
    .from("submissions")
    .select("id, storage_path, hidden")
    .eq("guest_id", input.guestId)
    .eq("quest_id", quest.id)
    .maybeSingle();
  fail(existing.error);

  const id = existing.data?.id ?? randomUUID();
  const storagePath = `${id}${ext}`;
  const uploaded = await db.storage.from(BUCKET).upload(storagePath, new Uint8Array(input.bytes), {
    contentType: contentTypeFor(ext),
    upsert: true,
  });
  fail(uploaded.error);

  const row = {
    id,
    guest_id: guest.data.id,
    guest_name: guest.data.name,
    quest_id: quest.id,
    kind,
    storage_path: storagePath,
    hidden: existing.data?.hidden ?? false,
    prompt,
    created_at: new Date().toISOString(),
  };
  const saved = existing.data
    ? await db.from("submissions").update(row).eq("id", id)
    : await db.from("submissions").insert(row);
  fail(saved.error);

  const previous = existing.data?.storage_path;
  if (previous && previous !== storagePath) {
    await db.storage.from(BUCKET).remove([previous]);
  }

  return { ok: true, submission: toSubmission(row) };
}

async function signedUrl(storagePath: string): Promise<string | null> {
  const { data, error } = await supabase()
    .storage.from(BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function mediaUrl(id: string): Promise<string | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await supabase()
    .from("submissions")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();
  fail(error);
  if (!data?.storage_path) return null;
  return signedUrl(data.storage_path);
}
