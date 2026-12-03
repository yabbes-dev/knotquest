import type { ReactNode } from "react";
import { WeddingHero } from "@/components/wedding-masthead";

const mehndiAccents = [
  { placement: "left-[32%] top-[6%] size-9 rotate-12", delay: "-1s", flower: true },
  { placement: "right-[26%] top-[12%] size-7 rotate-45", delay: "-4s", flower: false },
  { placement: "right-[4%] top-[30%] size-8 -rotate-12", delay: "-2s", flower: true },
  { placement: "left-[4%] top-[56%] size-7 -rotate-45", delay: "-5s", flower: false },
  { placement: "left-[9%] bottom-[16%] size-9 rotate-12", delay: "-3s", flower: true },
  { placement: "left-[29%] bottom-[5%] size-7 rotate-45", delay: "-6s", flower: false },
];

export function EventHome({ reminders, profile }: {
  reminders: ReactNode;
  profile: ReactNode;
}) {
  return (
    <div className="relative isolate flex h-full w-full flex-col items-center justify-center">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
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
      <WeddingHero tall title={<>Anston<br />&amp;<br />Gayathri</>}>
        <p className="mt-2 text-xs tracking-[0.2em] uppercase">30 November 2025</p>
      </WeddingHero>
      {reminders && <div className="absolute inset-x-0 top-[calc(50%+25dvh)] text-center">{reminders}</div>}
    </div>
  );
}
