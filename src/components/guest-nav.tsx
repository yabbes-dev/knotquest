"use client";

import { CalendarDays, Images, ListChecks } from "lucide-react";
import { cn } from "@/lib/utils";

export type GuestTab = "event" | "quest" | "wall";

const tabs = [
  { id: "event", label: "Event", Icon: CalendarDays },
  { id: "quest", label: "Quest", Icon: ListChecks },
  { id: "wall", label: "Wall", Icon: Images },
] as const;

export function GuestNav({ tab, onChange }: { tab: GuestTab; onChange: (tab: GuestTab) => void }) {
  return (
    <nav aria-label="Wedding navigation" className="z-20 grid shrink-0 grid-cols-3 border-t border-[var(--wedding-gold)]/55 bg-[var(--wedding-deep)] px-3">
      {tabs.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          aria-current={tab === id ? "page" : undefined}
          onClick={() => onChange(id)}
          className={cn(
            "grid min-h-14 content-center justify-items-center gap-1 text-xs focus-visible:outline-2",
            tab === id ? "font-semibold text-[var(--wedding-marigold)]" : "text-[var(--wedding-cream)]",
          )}
        >
          <Icon aria-hidden="true" className="size-5" />
          <span className={tab === id ? "underline underline-offset-4" : undefined}>{label}</span>
        </button>
      ))}
    </nav>
  );
}
