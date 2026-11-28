"use client";

import { Camera, House, Images } from "lucide-react";
import { cn } from "@/lib/utils";

export type GuestTab = "home" | "capture" | "gallery";

const ITEMS: { id: GuestTab; label: string; icon: typeof House }[] = [
  { id: "home", label: "Home", icon: House },
  { id: "capture", label: "Capture", icon: Camera },
  { id: "gallery", label: "Gallery", icon: Images },
];

export function GuestNav({ tab, onChange }: { tab: GuestTab; onChange: (tab: GuestTab) => void }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid h-16 max-w-md grid-cols-3">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={cn(
                "flex flex-col items-center justify-center gap-1 text-xs font-medium",
                active ? "text-foreground" : "text-muted-foreground",
              )}
              aria-current={active ? "page" : undefined}
              onClick={() => onChange(item.id)}
            >
              <Icon className="size-5" />
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
