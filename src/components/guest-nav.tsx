"use client";

import { ArrowLeft } from "lucide-react";
import { guestHeaderSpace } from "@/lib/guest-card-layout";
import { cn } from "@/lib/utils";

export type GuestTab = "home" | "capture" | "gallery";

const views = [
  { id: "capture", label: "Camera" },
  { id: "gallery", label: "Gallery" },
] as const;

export function GuestNav({ tab, onChange, disabled }: { tab: Exclude<GuestTab, "home">; onChange: (tab: GuestTab) => void; disabled?: boolean }) {
  return (
    <nav
      aria-label="Camera and gallery navigation"
      className="relative z-30 grid shrink-0 place-items-center bg-background pt-[env(safe-area-inset-top)]"
      style={{ height: guestHeaderSpace }}
    >
      <button
        type="button"
        aria-label="Back to Home"
        className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-primary hover:bg-secondary focus-visible:outline-2 disabled:opacity-50"
        style={{ marginTop: "calc(env(safe-area-inset-top) / 2)" }}
        disabled={disabled}
        onClick={() => onChange("home")}
      >
        <ArrowLeft aria-hidden="true" className="size-5" />
      </button>
      <div className="flex rounded-full bg-secondary p-1">
        {views.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? "page" : undefined}
            disabled={disabled}
            onClick={() => onChange(id)}
            className={cn(
              "min-h-10 rounded-full px-4 text-sm font-medium focus-visible:outline-2 disabled:opacity-50",
              tab === id ? "bg-primary text-primary-foreground" : "text-primary hover:bg-primary/10",
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
}
