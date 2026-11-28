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
    title: "Arrival",
    chapter: "arrival",
    locked: false,
    note: "",
  },
  {
    id: "ceremony",
    title: "Ceremony",
    chapter: null,
    locked: true,
    note: "Phones down for the ceremony.",
  },
  {
    id: "meal",
    title: "Dinner",
    chapter: "meal",
    locked: false,
    note: "",
  },
  {
    id: "speeches",
    title: "Speeches",
    chapter: null,
    locked: true,
    note: "Phones down for the speeches.",
  },
  {
    id: "party",
    title: "Party",
    chapter: "party",
    locked: false,
    note: "",
  },
  {
    id: "premiere",
    title: "The film",
    chapter: null,
    locked: true,
    note: "The film is playing on the screen.",
  },
];

export const QUESTS: readonly Quest[] = [
  {
    id: "glance",
    chapter: "arrival",
    prompt: "Someone you want to remember.",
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
    prompt: "A short clip of the room as you come in.",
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
    prompt: "A toast, or a drink being poured.",
    kind: "photo",
  },
  {
    id: "laugh",
    chapter: "meal",
    prompt: "Someone laughing. No need to pose.",
    kind: "photo",
  },
  {
    id: "dance-edge",
    chapter: "party",
    prompt: "A short clip from beside the dance floor.",
    kind: "video",
    seconds: 6,
  },
  {
    id: "detail",
    chapter: "party",
    prompt: "A small detail from the party.",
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
