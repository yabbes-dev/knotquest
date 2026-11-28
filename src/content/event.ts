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
  prompt: string;
  kind: QuestKind;
  custom?: boolean;
  seconds?: number;
};

export const SELFIE: Quest = {
  id: "ootd",
  prompt: "A selfie of what you're wearing.",
  kind: "photo",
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
  { id: "glance", prompt: "Someone you want to remember.", kind: "photo" },
  { id: "hands", prompt: "Hands. Rings, mehndi, or two people holding on.", kind: "photo" },
  { id: "shoes", prompt: "The shoes under the table.", kind: "photo" },
  { id: "toast", prompt: "A toast, or a drink being poured.", kind: "photo" },
  { id: "laugh", prompt: "Someone laughing. No need to pose.", kind: "photo" },
  { id: "custom", prompt: "Your own", kind: "photo", custom: true },
];

export function isPhaseId(value: string): value is PhaseId {
  return (PHASE_IDS as readonly string[]).includes(value);
}

export function phaseById(id: PhaseId): Phase {
  const phase = PHASES.find((item) => item.id === id);
  if (!phase) throw new Error(`Unknown phase ${id}`);
  return phase;
}

export const NUDGES = [
  { id: "dinner", text: "It's dinner time. Take a photo to complete your card." },
  { id: "party", text: "The party has started. Take a photo if you still have one left." },
  { id: "reminder", text: "Your card is still open. Take another photo when you have a moment." },
  { id: "last", text: "Last call for photos. The wall would love one more." },
] as const;

export function nudgeById(id: string) {
  return NUDGES.find((item) => item.id === id) ?? null;
}

export function questById(id: string): Quest | null {
  if (id === SELFIE.id) return SELFIE;
  return QUESTS.find((quest) => quest.id === id) ?? null;
}
