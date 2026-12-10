import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { animate, createScope, stagger } from "animejs";
import { createDrawable } from "animejs/svg";
import { ChevronDown, ChevronUp } from "lucide-react";
import { WeddingHero } from "@/components/wedding-masthead";
import { guestCardStage, guestCardViewport } from "@/lib/guest-card-layout";
import { motionAllowed } from "@/lib/guest-motion";

const mehndiAccents = [
  { placement: "left-[32%] top-[6%] size-9 rotate-12", delay: "-1s", flower: true },
  { placement: "right-[26%] top-[12%] size-7 rotate-45", delay: "-4s", flower: false },
  { placement: "right-[4%] top-[30%] size-8 -rotate-12", delay: "-2s", flower: true },
  { placement: "left-[4%] top-[56%] size-7 -rotate-45", delay: "-5s", flower: false },
  { placement: "left-[9%] bottom-[16%] size-9 rotate-12", delay: "-3s", flower: true },
  { placement: "left-[29%] bottom-[5%] size-7 rotate-45", delay: "-6s", flower: false },
];
const MEHNDI_DRAWN = "card-mehndi-drawn";

export function EventHome({ profile, onOpenCamera }: { profile: ReactNode; onOpenCamera: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const schedule = useRef<HTMLElement>(null);
  const invitation = useRef<HTMLDivElement>(null);
  const artwork = useRef<HTMLDivElement>(null);
  const [showingSchedule, setShowingSchedule] = useState(false);

  useLayoutEffect(() => {
    const root = artwork.current;
    if (!root || sessionStorage.getItem(MEHNDI_DRAWN)) return;

    const scope = createScope({
      root,
      mediaQueries: { motion: motionAllowed },
    }).add((scope) => {
      if (!scope?.matches.motion || sessionStorage.getItem(MEHNDI_DRAWN)) return;
      animate(createDrawable(".mehndi-accent :is(circle, path:not([stroke-width]))"), {
        draw: ["0 0", "0 1"],
        duration: 460,
        delay: stagger(22),
        ease: "out(2)",
        onComplete: () => sessionStorage.setItem(MEHNDI_DRAWN, "1"),
      });
    });

    return () => { scope.revert(); };
  }, []);

  return (
    <div
      ref={scroller}
      className="h-full overflow-y-auto overscroll-contain [scrollbar-width:none]"
      onScroll={(event) => {
        const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
        const distance = Math.max(1, scrollHeight - clientHeight);
        const progress = distance - scrollTop <= 1 ? 1 : Math.max(0, scrollTop / distance);
        const visible = progress >= 0.5;
        const animated = window.matchMedia(motionAllowed).matches;
        const remaining = animated ? 1 - progress : visible ? 0 : 1;
        if (schedule.current) {
          schedule.current.style.translate = `0 calc(${remaining * 100}% + ${remaining * 5.5}rem)`;
        }
        if (invitation.current) {
          const retreat = animated ? progress : 0;
          invitation.current.style.scale = String(1 - retreat * 0.1);
          invitation.current.style.setProperty("--invitation-blur", `${retreat * 8}px`);
        }
        setShowingSchedule(visible);
      }}
    >
      <div className="sticky top-0 isolate h-full w-full overflow-clip" style={guestCardStage}>
        <div ref={artwork} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -left-[9%] top-[7%] aspect-square w-[68%] max-w-80 -rotate-12 bg-[url('/illustrations/mehndi.svg')] bg-contain bg-no-repeat opacity-50" />
          <div className="absolute -right-[9%] bottom-[3%] aspect-square w-[62%] max-w-72 rotate-[168deg] bg-[url('/illustrations/mehndi.svg')] bg-contain bg-no-repeat opacity-50" />
          {mehndiAccents.map(({ placement, delay, flower }) => (
            <svg
              key={placement}
              className={`mehndi-accent absolute text-[#895c40] opacity-50 ${placement}`}
              style={{ animationDelay: delay }}
              viewBox="0 0 32 32"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.15"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {flower ? (
                <>
                  <circle cx="16" cy="16" r="2" />
                  <path d="M16 13C5 6 16 1 16 7c0-6 11-1 0 6ZM19 16c7-11 12 0 6 0 6 0 1 11-6 0ZM16 19c11 7 0 12 0 6 0 6-11 1 0-6ZM13 16c-7 11-12 0-6 0-6 0-1-11 6 0Z" />
                  <path d="M8 8h.1m15.9 0h.1m-.1 16h.1M8 24h.1" strokeWidth="2" />
                </>
              ) : (
                <path d="M6 27C12 23 19 14 25 5M13 21c-6-2-7-7-5-11 4 2 6 6 5 11Zm4-5c0-6 4-10 8-11-1 5-4 9-8 11Zm-3 5c5-5 10-5 14-3-3 4-8 5-14 3Z" />
              )}
            </svg>
          ))}
        </div>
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
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ backdropFilter: "blur(var(--invitation-blur, 0px))" }}
            />
          </div>
          <section
            ref={schedule}
            id="event-schedule"
            className="wedding-hero wedding-hero--tall inset-0 rounded-[inherit] after:hidden"
            style={{ position: "absolute", translate: "0 calc(100% + 5.5rem)", padding: "clamp(0.5rem, 3dvh, 1.5rem) 0.75rem" }}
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
