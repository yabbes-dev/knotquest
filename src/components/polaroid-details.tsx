import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { captionFont } from "@/lib/caption-font";
import { cn } from "@/lib/utils";

export function PolaroidCredit({ name, selfieUrl, className }: { name: string; selfieUrl?: string; className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/80 via-black/55 to-transparent px-3 pt-3 pb-6 text-white", className)}>
      <Avatar className="shrink-0 ring-1 ring-white/70">
        {selfieUrl && <AvatarImage src={selfieUrl} alt="" />}
        <AvatarFallback>{name.slice(0, 1)}</AvatarFallback>
      </Avatar>
      <p className="font-semibold break-words">{name}</p>
    </div>
  );
}

export function PolaroidCaption({ text, className }: { text: string; className?: string }) {
  return (
    <p className={cn("grid place-items-center text-center leading-none text-primary wrap-anywhere", className)} style={captionFont.style}>
      {text}
    </p>
  );
}
