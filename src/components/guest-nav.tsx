"use client";

import { Camera, House, Images } from "lucide-react";
import { cn } from "@/lib/utils";

export type GuestTab = "home" | "capture" | "gallery";

const ITEMS: { id: GuestTab; label: string; icon: typeof House }[] = [
  { id: "home", label: "Home", icon: House },
  { id: "capture", label: "Capture", icon: Camera },
  { id: "gallery", label: "Gallery", icon: Images },
];

export function GuestNav({ tab, onChange, disabled }: { tab: GuestTab; onChange: (tab: GuestTab) => void; disabled?: boolean }) {
  return (
    <nav aria-label="Guest navigation" className="z-30 w-full shrink-0 border-t bg-card pb-[env(safe-area-inset-bottom)]">
      <div className={cn("grid h-[4.5rem] grid-cols-3", tab === "home" && "[@media(max-height:460px)]:h-14")}>
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={cn(
                "flex flex-col items-center justify-center gap-1 text-xs font-medium",
                active ? "text-primary underline underline-offset-4" : "text-muted-foreground",
              )}
              disabled={disabled}
              aria-current={active ? "page" : undefined}
              onClick={() => onChange(item.id)}
            >
              <span className={cn(
                "grid size-7 place-items-center",
                item.id === "capture" && "size-9 rounded-full border border-primary bg-secondary text-primary",
              )}>
                <Icon aria-hidden="true" className="size-5" />
              </span>
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
