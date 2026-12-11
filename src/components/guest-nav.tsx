"use client";

import { CalendarDays, Images, ListChecks } from "lucide-react";

export type GuestTab = "event" | "quest" | "wall";

const tabs = [
  { id: "event", label: "Event", Icon: CalendarDays },
  { id: "quest", label: "Bingo!", Icon: ListChecks },
  { id: "wall", label: "Wall", Icon: Images },
] as const;

export function GuestNav({ tab, onChange }: { tab: GuestTab; onChange: (tab: GuestTab) => void }) {
  return (
    <nav aria-label="Wedding navigation" className="album-nav z-20 grid shrink-0 grid-cols-3">
      {tabs.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          aria-current={tab === id ? "page" : undefined}
          onClick={() => onChange(id)}
          className="album-nav__tab"
        >
          <span className="album-nav__ticket">
            <Icon aria-hidden="true" size={18} strokeWidth={2.25} />
            {label}
          </span>
        </button>
      ))}
    </nav>
  );
}
