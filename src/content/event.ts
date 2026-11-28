export const PHASE_IDS = [
  "arrival",
  "ceremony",
  "meal",
  "speeches",
  "party",
  "premiere",
] as const;

export type PhaseId = (typeof PHASE_IDS)[number];
export type ChapterId = "arrival" | "meal" | "party";
export type QuestKind = "photo" | "video";

export type Phase = {
  id: PhaseId;
  title: string;
  chapter: ChapterId | null;
  locked: boolean;
  note: string;
};

export type Quest = {
  id: string;
  chapter: ChapterId;
  prompt: string;
  kind: QuestKind;
  seconds?: number;
};

export const PHASES: readonly Phase[] = [
  {
    id: "arrival",
    title: "Find your people",
    chapter: "arrival",
    locked: false,
    note: "",
  },
  {
    id: "ceremony",
    title: "The ceremony",
    chapter: null,
    locked: true,
    note: "This part is for watching.",
  },
  {
    id: "meal",
    title: "The table",
    chapter: "meal",
    locked: false,
    note: "",
  },
  {
    id: "speeches",
    title: "The speeches",
    chapter: null,
    locked: true,
    note: "This part is for watching.",
  },
  {
    id: "party",
    title: "The room wakes up",
    chapter: "party",
    locked: false,
    note: "",
  },
  {
    id: "premiere",
    title: "The premiere",
    chapter: null,
    locked: true,
    note: "The film is playing in the room.",
  },
];

export const QUESTS: readonly Quest[] = [
  {
    id: "glance",
    chapter: "arrival",
    prompt: "The first person who catches your eye.",
    kind: "photo",
  },
  {
    id: "hands",
    chapter: "arrival",
    prompt: "Hands. Rings, mehndi, or two people holding on.",
    kind: "photo",
  },
  {
    id: "arrival-room",
    chapter: "arrival",
    prompt: "The room, as you walk in.",
    kind: "video",
    seconds: 4,
  },
  {
    id: "shoes",
    chapter: "meal",
    prompt: "The shoes under the table.",
    kind: "photo",
  },
  {
    id: "glass",
    chapter: "meal",
    prompt: "A glass raised, or the pour.",
    kind: "photo",
  },
  {
    id: "laugh",
    chapter: "meal",
    prompt: "Someone laughing, not posing.",
    kind: "photo",
  },
  {
    id: "dance-edge",
    chapter: "party",
    prompt: "The dance floor, from the edge.",
    kind: "video",
    seconds: 6,
  },
  {
    id: "detail",
    chapter: "party",
    prompt: "One detail only you would have noticed.",
    kind: "photo",
  },
];

export function isPhaseId(value: string): value is PhaseId {
  return (PHASE_IDS as readonly string[]).includes(value);
}

export function phaseById(id: PhaseId): Phase {
  const phase = PHASES.find((item) => item.id === id);
  if (!phase) throw new Error(`Unknown phase ${id}`);
  return phase;
}

export function questById(id: string): Quest | null {
  return QUESTS.find((quest) => quest.id === id) ?? null;
}
