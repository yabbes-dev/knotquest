import { isMp4Video, isWebmVideo } from "@/lib/server/video-format";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { QUESTS, questById, type QuestKind } from "@/content/event";
import { PHOTO_DWELL, photoSeconds } from "@/lib/dwell";

const BUCKET = "knotquest";
const SIGNED_URL_SECONDS = 60;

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
  const quest = questById(row.quest_id);
  return {
    id: row.id,
    guestId: row.guest_id,
    guestName: row.guest_name,
    questId: row.quest_id,
    kind: row.kind,
    ext: extensionOf(row.storage_path) ?? "",
    hidden: row.hidden,
    createdAt: row.created_at,
    prompt: quest?.description ? quest.prompt : row.prompt?.trim() || quest?.prompt || "",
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
    .select("photo_seconds")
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

export async function consumeLimit(scope: string, seconds: number, attempts: number) {
  const { data, error } = await supabase().rpc("consume_request_limit", {
    scope_key: scope, window_seconds: seconds, max_attempts: attempts,
  });
  fail(error);
  return data === true;
}

export async function guestAccount(id: string) {
  const { data, error } = await supabase().from("guests").select("id, name").eq("id", id).maybeSingle();
  fail(error);
  return data as StoredGuest | null;
}

export async function createGuest(name: string): Promise<StoredGuest | null> {
  const guest = { id: randomUUID(), name };
  const { error } = await supabase().from("guests").insert(guest);
  if (error?.code === "23505") return null;
  fail(error);
  return guest;
}

export async function renameGuest(id: string, name: string): Promise<StoredGuest | null> {
  const db = supabase();
  const guest = await db.from("guests").update({ name }).eq("id", id).select("id, name").maybeSingle();
  if (guest.error?.code === "23505") return null;
  fail(guest.error);
  if (!guest.data) return null;
  return guest.data as StoredGuest;
}

export async function setPhotoSeconds(seconds: number) {
  const { error } = await supabase().from("evening").update({ photo_seconds: seconds }).eq("id", 1);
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

export async function deleteSubmission(id: string, ownerId?: string): Promise<boolean> {
  const db = supabase();
  const deletion = db.from("submissions").delete().eq("id", id);
  if (ownerId) {
    deletion.eq("guest_id", ownerId).in("quest_id", QUESTS.filter((quest) => !quest.custom).map((quest) => quest.id));
  }
  const removed = await deletion.select("storage_path").maybeSingle();
  fail(removed.error);
  if (!removed.data) return false;
  if (removed.data.storage_path) {
    await db.storage.from(BUCKET).remove([removed.data.storage_path]);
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
  const photoExt = Object.hasOwn(PHOTO_EXT, mime) ? PHOTO_EXT[mime] : undefined;
  const videoExt = mime === "video/webm" && isMp4Video(input.bytes) ? ".mp4"
    : Object.hasOwn(VIDEO_EXT, mime) ? VIDEO_EXT[mime] : undefined;
  if (photoExt) {
    const bytes = Buffer.from(input.bytes);
    const valid = photoExt === ".jpg" ? bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
      : photoExt === ".png" ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
    if (!valid) return { ok: false, error: "This photo format couldn’t be verified.", status: 400 };
  }
  if (!photoExt && !videoExt) {
    return { ok: false, error: "That file isn't a photo or a video.", status: 400 };
  }
  if (((videoExt === ".mp4" || videoExt === ".mov") && !isMp4Video(input.bytes)) || (videoExt === ".webm" && !isWebmVideo(input.bytes))) {
    return { ok: false, error: "This video file can’t be read. Try recording it again.", status: 400 };
  }
  const ext = photoExt ?? videoExt ?? ".jpg";
  const kind: QuestKind = photoExt ? "photo" : "video";
  if (quest.kind === "video" && kind !== "video") {
    return { ok: false, error: "Record a video for this Bingo card.", status: 400 };
  }
  if (quest.id === "ootd" && kind !== "photo") {
    return { ok: false, error: "Take a photo for your outfit selfie.", status: 400 };
  }
  const db = supabase();

  const guest = await db.from("guests").select("id, name").eq("id", input.guestId).maybeSingle();
  fail(guest.error);
  if (!guest.data) return { ok: false, error: "We don't have your name. Go back and enter it again.", status: 400 };

  let prompt = quest.prompt;
  if (quest.custom) {
    prompt = (input.prompt ?? "").trim().replace(/\s+/g, " ");
    if (prompt.length < 1 || prompt.length > 80) {
      return { ok: false, error: "Enter a caption of up to 80 characters.", status: 400 };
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
  const storagePath = `${randomUUID()}${ext}`;
  const uploaded = await db.storage.from(BUCKET).upload(storagePath, new Uint8Array(input.bytes), {
    contentType: contentTypeFor(ext),
    upsert: false,
  });
  fail(uploaded.error);

  const row = {
    id,
    guest_id: guest.data.id,
    guest_name: guest.data.name,
    quest_id: quest.id,
    kind,
    storage_path: storagePath,
    prompt,
    created_at: new Date().toISOString(),
  };
  const saved = existing.data
    ? await db.from("submissions").update(row).eq("id", id).eq("storage_path", existing.data.storage_path).select().maybeSingle()
    : await db.from("submissions").insert(row).select().single();
  if (saved.error || !saved.data) {
    await db.storage.from(BUCKET).remove([storagePath]);
    if (saved.error && saved.error.code !== "23505") fail(saved.error);
    return { ok: false, error: "This post changed while uploading. Try again.", status: 409 };
  }

  const previous = existing.data?.storage_path;
  if (previous && previous !== storagePath) {
    await db.storage.from(BUCKET).remove([previous]);
  }

  return { ok: true, submission: toSubmission(saved.data as SubmissionRow) };
}

async function signedUrl(storagePath: string): Promise<string | null> {
  const { data, error } = await supabase()
    .storage.from(BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function mediaUrl(id: string, host: boolean, viewer: string | null): Promise<string | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await supabase()
    .from("submissions")
    .select("storage_path, hidden, quest_id, guest_id")
    .eq("id", id)
    .maybeSingle();
  fail(error);
  if (!data?.storage_path) return null;
  if (!host && data.hidden) return null;
  if (!host && data.quest_id === "ootd" && data.guest_id !== viewer) {
    const { data: visible, error: lookupError } = await supabase().from("submissions")
      .select("id").eq("guest_id", data.guest_id).eq("hidden", false).neq("quest_id", "ootd").limit(1);
    fail(lookupError);
    if (!visible?.length) return null;
  }
  return signedUrl(data.storage_path);
}
