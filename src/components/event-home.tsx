import { useState, type ReactNode } from "react";
import Image from "next/image";
import { Camera, RotateCw } from "lucide-react";

export function EventHome({ profile, onOpenCamera }: { profile: ReactNode; onOpenCamera: () => void }) {
  const [showingSchedule, setShowingSchedule] = useState(false);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-none px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
      <div className="flex shrink-0 justify-end">{profile}</div>
      <div className="my-auto grid shrink-0 place-items-center gap-6 py-5">
        <button
          type="button"
          data-guest-home-frame
          data-flipped={showingSchedule}
          className="event-polaroid"
          aria-label={showingSchedule ? "Show wedding photo" : "Show event schedule"}
          aria-describedby={showingSchedule ? "event-schedule-details" : "event-couple-names"}
          onClick={() => setShowingSchedule((current) => !current)}
        >
          <span className="event-polaroid__print">
            <span className="event-polaroid__face event-polaroid__front" aria-hidden={showingSchedule}>
              <span className="relative block min-h-0 overflow-hidden bg-[var(--wedding-plum)]">
                <Image
                  src="/illustrations/anston-and-gayathri.jpg"
                  alt=""
                  fill
                  sizes="(max-width: 448px) 85vw, 320px"
                  className="object-cover object-[center_48%]"
                  loading="eager"
                />
              </span>
              <span className="grid min-h-12 place-items-center px-2 py-2">
                <span id="event-couple-names" className="festive-heading text-[clamp(1.15rem,5vw,1.7rem)] leading-tight">
                  Anston &amp; Gayathri
                </span>
              </span>
            </span>
            <span className="event-polaroid__face event-polaroid__back" aria-hidden={!showingSchedule}>
              <span className="block w-full max-w-56">
                <span className="festive-heading block text-[clamp(1.4rem,6vw,2rem)] leading-tight">Event schedule</span>
                <span id="event-schedule-details" className="block">
                  <time dateTime="2025-11-30" className="mt-2 block text-sm font-semibold">30 November 2025</time>
                  <span className="mt-4 block divide-y divide-current/25 border-y border-current/25 text-sm">
                    <span className="block py-2">Wedding ceremony</span>
                    <span className="block py-2">Reception</span>
                  </span>
                  <span className="mt-3 block text-xs">Timings to be confirmed</span>
                </span>
              </span>
            </span>
          </span>
        </button>
        <span aria-hidden="true" className="flex items-center gap-1.5 text-xs">
          <RotateCw size={14} /> {showingSchedule ? "Tap to see the photo" : "Tap for the schedule"}
        </span>
      </div>
      <button
        type="button"
        onClick={onOpenCamera}
        className="grid shrink-0 justify-items-center gap-1.5 self-center rounded-lg px-3 text-center text-sm font-medium focus-visible:outline-2"
      >
        <span className="festive-action grid size-11 place-items-center rounded-full">
          <Camera aria-hidden="true" size={20} />
        </span>
        <span>Take a photo and add it to the stack</span>
      </button>
    </div>
  );
}
