export type QuestKind = "photo" | "video";

export type Quest = {
  id: string;
  prompt: string;
  kind: QuestKind;
  custom?: boolean;
};

export const SELFIE: Quest = {
  id: "ootd",
  prompt: "A selfie of what you're wearing.",
  kind: "photo",
};

export const QUESTS: readonly Quest[] = [
  { id: "glance", prompt: "Someone you want to remember.", kind: "photo" },
  { id: "hands", prompt: "Hands. Rings, mehndi, or two people holding on.", kind: "photo" },
  { id: "shoes", prompt: "The shoes under the table.", kind: "photo" },
  { id: "toast", prompt: "A toast, or a drink being poured.", kind: "photo" },
  { id: "laugh", prompt: "Someone laughing. No need to pose.", kind: "photo" },
  { id: "custom", prompt: "Your own", kind: "photo", custom: true },
];

export const QUEST_ART: Record<string, string> = {
  glance: "/illustrations/people.svg",
  hands: "/illustrations/ring.svg",
  shoes: "/illustrations/shoe.svg",
  toast: "/illustrations/glasses.svg",
  laugh: "/illustrations/laugh.svg",
  custom: "/illustrations/pencil.svg",
};

export function questById(id: string): Quest | null {
  if (id === SELFIE.id) return SELFIE;
  return QUESTS.find((quest) => quest.id === id) ?? null;
}
