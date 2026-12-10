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
  { id: "instant-duet", prompt: "New friend, instant duet — Film yourselves singing together.", kind: "video" },
  { id: "final-touch", prompt: "The final touch — Snap a hair fix or makeup touch-up.", kind: "photo" },
  { id: "first-bite", prompt: "First bite, first reaction — Catch someone trying dinner.", kind: "photo" },
  { id: "popcorn-catch", prompt: "Popcorn catch — Capture someone catching popcorn in their mouth.", kind: "photo" },
  { id: "cheek-kiss", prompt: "A little cheek kiss — Snap a kiss on the cheek.", kind: "photo" },
  { id: "childhood-pose", prompt: "Same pose, years later — Recreate a childhood pose with a sibling or cousin.", kind: "photo" },
  { id: "dance-move", prompt: "Show me your move — Film someone teaching you their signature dance move.", kind: "video" },
  { id: "matching-outfits", prompt: "Twins by accident — Snap two guests who accidentally matched outfits.", kind: "photo" },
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
