import type { PhaseId, QuestKind } from "@/content/event";

export type Submission = {
  id: string;
  guestId: string;
  guestName: string;
  questId: string;
  kind: QuestKind;
  hidden: boolean;
  createdAt: string;
  url: string;
};

export type EveningState = {
  phase: PhaseId;
  hasAudio: boolean;
  submissions: Submission[];
};

export type GuestSession = {
  id: string;
  name: string;
};
