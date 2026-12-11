import { useRef, useState, type ReactNode } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ChevronDown, ChevronUp } from "lucide-react";
import { WeddingHero } from "@/components/wedding-masthead";
import { guestCardStage, guestCardViewport } from "@/lib/guest-card-layout";
import { gsap, motionAllowed, useGSAP } from "@/lib/guest-motion";

gsap.registerPlugin(ScrollTrigger);

export function EventHome({ profile, onOpenCamera }: { profile: ReactNode; onOpenCamera: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const schedule = useRef<HTMLElement>(null);
  const invitation = useRef<HTMLDivElement>(null);
  const [showingSchedule, setShowingSchedule] = useState(false);

  useGSAP(() => {
    const element = scroller.current;
    const scheduleCard = schedule.current;
    const invitationCard = invitation.current;
    if (!element || !scheduleCard || !invitationCard) return;

    const media = gsap.matchMedia();
    media.add({ all: "all", motion: motionAllowed }, (context) => {
      const animated = context.conditions?.motion;
      let visible = false;
      const timeline = gsap.timeline({
        scrollTrigger: {
          scroller: element,
          start: 0,
          end: () => Math.max(1, element.scrollHeight - element.clientHeight),
          scrub: animated ? 0.16 : true,
        },
        onUpdate() {
          const next = timeline.progress() >= 0.5;
          if (next === visible) return;
          visible = next;
          setShowingSchedule(next);
        },
      });
      timeline.fromTo(scheduleCard, { yPercent: 100, y: "5.5rem" }, {
        yPercent: 0,
        y: "0rem",
        duration: 1,
        ease: animated ? "none" : (progress: number) => Number(progress >= 0.5),
      });
      if (animated) {
        timeline.fromTo(invitationCard, { scale: 1, filter: "blur(0px)" }, {
          scale: 0.9,
          filter: "blur(8px)",
          duration: 1,
          ease: "none",
        }, 0);
      }

      const observer = new ResizeObserver(() => timeline.scrollTrigger?.refresh());
      observer.observe(element);
      return () => observer.disconnect();
    });
    return () => media.revert();
  }, { scope: scroller });

  return (
    <div ref={scroller} className="h-full overflow-y-auto overscroll-none [scrollbar-width:none]">
      <div className="sticky top-0 isolate h-full w-full overflow-clip" style={guestCardStage}>
        <div className="absolute top-[calc(max(1.5rem,env(safe-area-inset-top))+0.75rem)] right-9 z-20">
          {profile}
        </div>
        <div data-guest-home-frame className="relative isolate" style={guestCardViewport}>
          <div ref={invitation} className="relative size-full overflow-hidden rounded-[inherit]">
            <WeddingHero tall title={<>Anston<br />&amp;<br />Gayathri</>}>
              <p className="mt-2 text-xs tracking-[0.2em] uppercase">30 November 2025</p>
              <button
                type="button"
                onClick={onOpenCamera}
                tabIndex={showingSchedule ? -1 : undefined}
                className="mt-3 min-h-11 rounded-md border border-white/60 bg-black/40 px-4 text-sm font-medium text-white hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Click a picture
              </button>
            </WeddingHero>

          </div>
          <section
            ref={schedule}
            id="event-schedule"
            className="wedding-hero wedding-hero--tall inset-0 rounded-[inherit] after:hidden"
            style={{ position: "absolute", transform: "translateY(calc(100% + 5.5rem))", padding: "clamp(0.5rem, 3dvh, 1.5rem) 0.75rem" }}
            aria-labelledby="event-schedule-title"
          >
            <div className="w-full max-w-56">
              <h2 id="event-schedule-title" className="font-script text-[clamp(1.75rem,9vw,3rem)] leading-none">Event schedule</h2>
              <ol className="mt-4 divide-y divide-white/30 border-y border-white/30 text-sm">
                <li className="py-2">Wedding ceremony</li>
                <li className="py-2">Reception</li>
              </ol>
              <p className="mt-3 text-sm text-white/90">Timings to be confirmed</p>
            </div>
          </section>
        </div>
        <button
          type="button"
          className="flex min-h-11 items-center gap-1 self-start justify-self-center px-3 text-sm text-primary"
          onClick={() => {
            const element = scroller.current;
            if (!element) return;
            element.scrollTo({
              top: showingSchedule ? 0 : element.scrollHeight - element.clientHeight,
              behavior: window.matchMedia(motionAllowed).matches ? "smooth" : "instant",
            });
          }}
        >
          {showingSchedule ? "Back to invitation" : "Event schedule"}
          {showingSchedule ? <ChevronUp aria-hidden="true" size={16} /> : <ChevronDown aria-hidden="true" size={16} />}
        </button>
      </div>
      <div aria-hidden="true" className="h-1/2" />
    </div>
  );
}
