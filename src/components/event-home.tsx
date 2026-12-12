import { useState } from "react";
import Image from "next/image";
import { Sparkle } from "lucide-react";

import { Button } from "@/components/ui/button";

export function EventHome({ onEnter }: { onEnter: () => void }) {
  const [showingSchedule, setShowingSchedule] = useState(false);

  const [hasSeenSchedule, setHasSeenSchedule] = useState(false);

  return (
    <div className="event-stage relative isolate flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-none px-5 pb-3">
      <h1 className="guest-page-title shrink-0">Welcome</h1>
      <div className="event-stage__album relative mx-auto my-auto grid shrink-0 place-items-center py-5">
        <span className="event-sparkles" aria-hidden="true">
          <Sparkle className="absolute left-0 top-1 size-4" />
          <Sparkle className="absolute -left-2 top-5 size-2" />
          <Sparkle className="absolute -right-2 bottom-6 size-3" />
        </span>
        <button
          type="button"
          data-guest-home-frame
          data-flipped={showingSchedule}
          className="event-polaroid"
          aria-label={showingSchedule ? "Show wedding photo" : "Show event schedule"}
          aria-describedby={showingSchedule ? "event-schedule-details" : "event-couple-names"}
          onClick={() => {
            setShowingSchedule((current) => !current);
            setHasSeenSchedule(true);
          }}
        >
          <span className="event-polaroid__print">
            <span className="event-polaroid__face event-polaroid__front" aria-hidden={showingSchedule}>
              <span className="relative block min-h-0 overflow-hidden bg-[var(--wedding-maroon)]">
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
                <span className="mt-2 block text-xs">Ellathinum athintethaaya samayamundu, Daasa.</span>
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
        {!hasSeenSchedule && <p className="relative mt-3 text-center text-sm">Tap the photo for the schedule</p>}
      </div>
      <Button type="button" onClick={onEnter} className="shrink-0 self-center">
        Let’s go
      </Button>
    </div>
  );
}
