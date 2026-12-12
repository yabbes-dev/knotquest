import { connection } from "next/server";
import type { EveningState, Submission } from "@/lib/types";
import { consumeLimit, readEvening, type StoredSubmission } from "@/lib/server/store";

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function atRequest() {
  await connection();
}

export function present(submission: StoredSubmission): Submission {
  return {
    id: submission.id,
    guestId: submission.guestId,
    guestName: submission.guestName,
    questId: submission.questId,
    kind: submission.kind,
    hidden: submission.hidden,
    createdAt: submission.createdAt,
    url: `/api/media/${submission.id}`,
    prompt: submission.prompt,
  };
}

export async function eveningState(host: boolean, viewer: string | null): Promise<EveningState> {
  const db = await readEvening();
  const visibleGuests = new Set(db.submissions.filter((post) => !post.hidden && post.questId !== "ootd").map((post) => post.guestId));
  return {
    photoSeconds: db.photoSeconds,
    submissions: db.submissions
      .filter((post) => host || (!post.hidden && (post.questId !== "ootd" || post.guestId === viewer || visibleGuests.has(post.guestId))))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map(present),
  };
}

export async function readObject(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : null;
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return origin === null || origin === new URL(request.url).origin;
}

export async function limited(scope: string, seconds: number, attempts: number) {
  try {
    if (await consumeLimit(scope, seconds, attempts)) return null;
    return Response.json({ error: "Too many attempts. Try again later." }, {
      status: 429, headers: { "Retry-After": String(seconds), "Cache-Control": "no-store" },
    });
  } catch {
    return json({ error: "This action is temporarily unavailable. Try again later." }, 503);
  }
}
