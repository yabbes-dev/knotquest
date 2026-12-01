import { ArrowRight, Camera } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { WeddingHero } from "@/components/wedding-masthead";
import { SELFIE } from "@/content/event";
import type { Submission } from "@/lib/types";

export function EventHome({ submissions, onCapture, onGallery, reminders }: {
  submissions: Submission[];
  onCapture: () => void;
  onGallery: () => void;
  reminders: ReactNode;
}) {
  const recent = submissions
    .filter((item) => !item.hidden && item.questId !== SELFIE.id && item.kind === "photo")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <WeddingHero title="Dheeraj & Sandra">
        <p className="mt-3 text-xs tracking-[0.2em] uppercase">30 November 2025</p>
        <Button type="button" className="wedding-film-action mt-6 h-12 px-6" onClick={onCapture}>
          <Camera /> Open camera
        </Button>
      </WeddingHero>
      <p className="px-6 pt-5 text-center font-heading text-2xl italic">Today we choose each other forever</p>
      <section className="space-y-4 px-5 py-7">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-heading text-3xl font-semibold">From the gallery</h2>
          <Button type="button" variant="ghost" onClick={onGallery} className="h-11 shrink-0">
            View all <ArrowRight />
          </Button>
        </div>
        {recent.length ? (
          <button type="button" aria-label="Open gallery" className="grid w-full grid-cols-3 gap-1 overflow-hidden rounded-sm" onClick={onGallery}>
            {recent.map((post) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={post.id} src={post.url} alt={post.prompt || `By ${post.guestName}`} className="aspect-square size-full object-cover" />
            ))}
          </button>
        ) : <p className="text-sm text-muted-foreground">Take a photo to start the wedding album.</p>}
        {reminders}
      </section>
    </div>
  );
}
