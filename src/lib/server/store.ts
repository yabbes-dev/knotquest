import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  isPhaseId,
  phaseById,
  questById,
  type PhaseId,
  type QuestKind,
} from "@/content/event";

const root = path.join(process.cwd(), ".data");
const dbPath = path.join(root, "db.json");
const mediaDir = path.join(root, "media");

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
};

type Database = {
  phase: PhaseId;
  guests: StoredGuest[];
  submissions: StoredSubmission[];
  audioExt: string | null;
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

const AUDIO_EXT: Record<string, string> = {
  "audio/mpeg": ".mp3",
  "audio/mp4": ".m4a",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/aac": ".aac",
};

const CONTENT_TYPE: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".aac": "audio/aac",
};

let chain: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(task, task);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function empty(): Database {
  return { phase: "arrival", guests: [], submissions: [], audioExt: null };
}

async function readDb(): Promise<Database> {
  try {
    const parsed = JSON.parse(await readFile(dbPath, "utf8")) as Database;
    if (!parsed || !isPhaseId(parsed.phase)) return empty();
    return {
      phase: parsed.phase,
      guests: Array.isArray(parsed.guests) ? parsed.guests : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      audioExt: typeof parsed.audioExt === "string" ? parsed.audioExt : null,
    };
  } catch {
    return empty();
  }
}

async function writeDb(db: Database) {
  await mkdir(root, { recursive: true });
  await writeFile(dbPath, JSON.stringify(db));
}

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

export function contentTypeFor(ext: string): string {
  return CONTENT_TYPE[ext] ?? "application/octet-stream";
}

export async function readEvening() {
  const db = await readDb();
  return db;
}

export async function createGuest(name: string): Promise<StoredGuest> {
  return locked(async () => {
    const db = await readDb();
    const guest = { id: randomUUID(), name };
    db.guests.push(guest);
    await writeDb(db);
    return guest;
  });
}

export async function setPhase(phase: PhaseId) {
  await locked(async () => {
    const db = await readDb();
    db.phase = phase;
    await writeDb(db);
  });
}

export async function setHidden(id: string, hidden: boolean): Promise<boolean> {
  return locked(async () => {
    const db = await readDb();
    const submission = db.submissions.find((item) => item.id === id);
    if (!submission) return false;
    submission.hidden = hidden;
    await writeDb(db);
    return true;
  });
}

const MAX_BYTES = 18 * 1024 * 1024;

export async function saveSubmission(input: {
  guestId: string;
  questId: string;
  type: string;
  bytes: Buffer;
}): Promise<{ ok: true; submission: StoredSubmission } | { ok: false; error: string; status: number }> {
  if (!isUuid(input.guestId)) {
    return { ok: false, error: "Unknown guest.", status: 400 };
  }
  const quest = questById(input.questId);
  if (!quest) return { ok: false, error: "Unknown quest.", status: 400 };
  if (input.bytes.length === 0 || input.bytes.length > MAX_BYTES) {
    return { ok: false, error: "That file is too large to send.", status: 413 };
  }

  const table = quest.kind === "photo" ? PHOTO_EXT : VIDEO_EXT;
  const ext = table[input.type] ?? (quest.kind === "photo" ? ".jpg" : ".webm");

  return locked(async () => {
    const db = await readDb();
    const guest = db.guests.find((item) => item.id === input.guestId);
    if (!guest) return { ok: false, error: "Unknown guest.", status: 400 };

    const current = phaseById(db.phase);
    if (current.locked || current.chapter !== quest.chapter) {
      return { ok: false, error: "This chapter is closed.", status: 409 };
    }

    await mkdir(mediaDir, { recursive: true });

    const existing = db.submissions.find(
      (item) => item.guestId === guest.id && item.questId === quest.id,
    );
    const id = existing?.id ?? randomUUID();
    if (existing && existing.ext !== ext) {
      await rm(path.join(mediaDir, `${existing.id}${existing.ext}`), { force: true });
    }

    await writeFile(path.join(mediaDir, `${id}${ext}`), input.bytes);

    const submission: StoredSubmission = {
      id,
      guestId: guest.id,
      guestName: guest.name,
      questId: quest.id,
      kind: quest.kind,
      ext,
      hidden: existing?.hidden ?? false,
      createdAt: new Date().toISOString(),
    };

    if (existing) {
      Object.assign(existing, submission);
    } else {
      db.submissions.push(submission);
    }
    await writeDb(db);
    return { ok: true, submission };
  });
}

export async function mediaFile(id: string): Promise<{ filePath: string; ext: string } | null> {
  if (!isUuid(id)) return null;
  const db = await readDb();
  const submission = db.submissions.find((item) => item.id === id);
  if (!submission) return null;
  const filePath = path.join(mediaDir, `${submission.id}${submission.ext}`);
  try {
    await stat(filePath);
  } catch {
    return null;
  }
  return { filePath, ext: submission.ext };
}

export async function saveAudio(type: string, bytes: Buffer): Promise<boolean> {
  const ext = AUDIO_EXT[type];
  if (!ext || bytes.length === 0 || bytes.length > 20 * 1024 * 1024) return false;
  return locked(async () => {
    const db = await readDb();
    await mkdir(mediaDir, { recursive: true });
    if (db.audioExt && db.audioExt !== ext) {
      await rm(path.join(mediaDir, `premiere${db.audioExt}`), { force: true });
    }
    await writeFile(path.join(mediaDir, `premiere${ext}`), bytes);
    db.audioExt = ext;
    await writeDb(db);
    return true;
  });
}

export async function audioFile(): Promise<{ filePath: string; ext: string } | null> {
  const db = await readDb();
  if (!db.audioExt) return null;
  const filePath = path.join(mediaDir, `premiere${db.audioExt}`);
  try {
    await stat(filePath);
  } catch {
    return null;
  }
  return { filePath, ext: db.audioExt };
}
