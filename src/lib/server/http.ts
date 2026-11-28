import { connection } from "next/server";
import { phaseById } from "@/content/event";
import type { EveningState, Submission } from "@/lib/types";
import { readEvening, type StoredSubmission } from "@/lib/server/store";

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

export async function eveningState(): Promise<EveningState> {
  const db = await readEvening();
  return {
    phase: db.phase,
    hasAudio: Boolean(db.audioExt),
    photoSeconds: db.photoSeconds,
    nudgeText: db.nudgeText,
    nudgeAt: db.nudgeAt,
    submissions: db.submissions
      .slice()
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map(present),
  };
}

export function phaseTitle(id: EveningState["phase"]) {
  return phaseById(id).title;
}
