"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function GuestProfile({
  name,
  selfieUrl,
  onLogout,
}: {
  name: string;
  selfieUrl?: string;
  onLogout: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-[var(--wedding-gold)]"
        aria-label={name}
      >
        <Avatar size="lg" className="ring-2 ring-[var(--wedding-gold)]">
          {selfieUrl ? <AvatarImage src={selfieUrl} alt="" /> : null}
          <AvatarFallback>{name.slice(0, 1)}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="festive-panel rounded-none">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{name}</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onLogout}>Forget this device</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
