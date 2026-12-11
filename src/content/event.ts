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
  { id: "instant-duet", prompt: "Film a duet with a new friend", kind: "video" },
  { id: "final-touch", prompt: "Snap a hair or makeup touch-up", kind: "photo" },
  { id: "first-bite", prompt: "Snap someone’s first bite", kind: "photo" },
  { id: "popcorn-catch", prompt: "Snap a popcorn mouth catch", kind: "photo" },
  { id: "cheek-kiss", prompt: "Snap a kiss on the cheek", kind: "photo" },
  { id: "childhood-pose", prompt: "Recreate a childhood pose", kind: "photo" },
  { id: "dance-move", prompt: "Film a guest teaching you a dance move", kind: "video" },
  { id: "matching-outfits", prompt: "Snap two guests who dressed alike", kind: "photo" },
  { id: "custom", prompt: "Your own", kind: "photo", custom: true },
];

export const QUEST_ART: Record<string, string> = {
  "instant-duet": "/illustrations/people.svg",
  "final-touch": "/illustrations/ring.svg",
  "first-bite": "/illustrations/glasses.svg",
  "popcorn-catch": "/illustrations/laugh.svg",
  "cheek-kiss": "/illustrations/people.svg",
  "childhood-pose": "/illustrations/people.svg",
  "dance-move": "/illustrations/shoe.svg",
  "matching-outfits": "/illustrations/people.svg",
};

export function questById(id: string): Quest | null {
  if (id === SELFIE.id) return SELFIE;
  return QUESTS.find((quest) => quest.id === id) ?? null;
}
