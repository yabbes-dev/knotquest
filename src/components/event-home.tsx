import { Camera, Images } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { WeddingHero } from "@/components/wedding-masthead";

export function EventHome({ onCapture, onGallery, reminders, profile }: {
  onCapture: () => void;
  onGallery: () => void;
  reminders: ReactNode;
  profile: ReactNode;
}) {
  return (
    <div className="relative flex h-full w-full flex-col">
      <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-5 z-20">
        {profile}
      </div>
      <WeddingHero tall title={<>Anston<br />&amp;<br />Gayathri</>}>
        <p className="mt-3 text-xs tracking-[0.2em] uppercase">30 November 2025</p>
        <div className="mx-auto mt-[clamp(0.5rem,2.5dvh,1.5rem)] flex w-fit flex-col gap-2">
          <Button type="button" className="h-11 bg-card px-6 text-primary hover:bg-secondary" onClick={onCapture}>
            <Camera /> Open camera
          </Button>
          <Button type="button" className="wedding-film-action h-11 px-6" onClick={onGallery}>
            <Images /> Gallery
          </Button>
        </div>
        {reminders}
      </WeddingHero>
    </div>
  );
}
