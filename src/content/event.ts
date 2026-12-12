export type QuestKind = "photo" | "video";

export type Quest = {
  id: string;
  prompt: string;
  description?: string;
  kind: QuestKind;
  custom?: boolean;
};

export const SNAP: Quest = { id: "snap", prompt: "", kind: "photo" };

export const SELFIE: Quest = {
  id: "ootd",
  prompt: "Take a selfie in your wedding outfit.",
  kind: "photo",
};

export const QUESTS: readonly Quest[] = [
  { id: "instant-duet", prompt: "Puthiyamugooi!", description: "Film a duet with someone you met today.", kind: "video" },
  { id: "final-touch", prompt: "Makeup kooduthalano chetta?", description: "Snap someone fixing their hair or makeup.", kind: "photo" },
  { id: "first-bite", prompt: "Chetta, kurachu choru?", description: "Catch someone’s first bite on camera.", kind: "photo" },
  { id: "mundu-adjustment", prompt: "Mathayichetta, mundu!", description: "Snap someone adjusting their mundu before posing.", kind: "photo" },
  { id: "cheek-kiss", prompt: "Mudhugauv!", description: "Catch a cheek kiss on camera. Bonus points for the blush!", kind: "photo" },
  { id: "crack-a-smile", prompt: "Shoba, chirikkunnille?", description: "Get your most serious friend to crack a smile and catch it on camera.", kind: "photo" },
  { id: "dance-move", prompt: "Simple steps only!", description: "Film a guest teaching you their signature dance move.", kind: "video" },
  { id: "matching-outfits", prompt: "Appo randu koyao?", description: "Snap two guests who accidentally matched.", kind: "photo" },
  { id: "custom", prompt: "Your own", kind: "photo", custom: true },
];

export const QUEST_ART: Record<string, string> = {
  "instant-duet": "/illustrations/people.svg",
  "final-touch": "/illustrations/ring.svg",
  "first-bite": "/illustrations/glasses.svg",
  "cheek-kiss": "/illustrations/people.svg",
  "crack-a-smile": "/illustrations/people.svg",
  "dance-move": "/illustrations/shoe.svg",
  "matching-outfits": "/illustrations/people.svg",
};

export function questById(id: string): Quest | null {
  if (id === SNAP.id) return SNAP;
  if (id === SELFIE.id) return SELFIE;
  return QUESTS.find((quest) => quest.id === id) ?? null;
}
