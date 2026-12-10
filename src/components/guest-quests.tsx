"use client";

import { useRef, useState } from "react";
import { Camera, Check, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QUEST_ART, QUESTS, type Quest } from "@/content/event";
import { captionFont } from "@/lib/caption-font";
import type { Submission } from "@/lib/types";

export function GuestQuests({ mine, onCapture }: {
  mine: ReadonlyMap<string, Submission>;
  onCapture: (quest: Quest) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<Quest | null>(null);
  const preview = selected && mine.get(selected.id);

  return (
    <>
      <ul className="grid gap-3 px-5 pt-1 pb-6">
        {QUESTS.filter((quest) => !quest.custom).map((quest) => {
          const post = mine.get(quest.id);
          return (
            <li key={quest.id}>
              <button
                type="button"
                aria-haspopup={post ? "dialog" : undefined}
                onClick={() => {
                  if (!post) {
                    onCapture(quest);
                    return;
                  }
                  setSelected(quest);
                  dialog.current?.showModal();
                }}
                className="flex min-h-24 w-full items-center gap-4 rounded-2xl bg-card p-3 text-left shadow-sm ring-1 ring-border focus-visible:outline-2"
              >
                <span className="relative grid size-18 shrink-0 place-items-center overflow-hidden rounded-xl bg-secondary">
                  {post?.kind === "video" ? (
                    <>
                      <video aria-hidden="true" className="pointer-events-none absolute inset-0 size-full object-cover" src={post.url + "#t=0.1"} muted playsInline preload="metadata" />
                      <Play aria-hidden="true" className="z-10 size-7 rounded-full bg-black/60 p-1.5 text-white" />
                    </>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img alt="" className={post ? "size-full object-cover" : "size-9 object-contain"} src={post?.url ?? QUEST_ART[quest.id]} loading="lazy" />
                  )}
                </span>
                <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
                  <span className="font-medium">{quest.prompt}</span>
                  {post && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-primary">
                      <Check aria-hidden="true" className="size-3" /> Done
                    </span>
                  )}
                </span>
                {!post && <Camera aria-hidden="true" className="mr-1 size-4 shrink-0 text-primary" />}
              </button>
            </li>
          );
        })}
      </ul>
      <dialog
        ref={dialog}
        aria-label="Completed quest preview"
        onClose={() => setSelected(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2.5rem)] max-w-sm overflow-y-auto overscroll-none rounded-xl bg-transparent text-foreground backdrop:bg-black/70"
      >
        {preview && selected && (
          <div className="grid gap-3 p-1">
            <button type="button" aria-label="Close preview" onClick={() => dialog.current?.close()} className="grid size-11 place-items-center justify-self-end rounded-full bg-black/70 text-white focus-visible:outline-2">
              <X aria-hidden="true" className="size-5" />
            </button>
            <figure className="bg-[#fffefa] p-3 shadow-xl">
              {preview.kind === "video" ? (
                <video className="block max-h-[58dvh] w-full bg-black object-contain" src={preview.url} controls playsInline aria-label={preview.prompt} />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img alt={preview.prompt} className="block max-h-[58dvh] w-full object-contain" src={preview.url} />
              )}
              <figcaption className="px-2 pt-3 pb-2 text-center text-[1.65rem] leading-none text-primary" style={captionFont.style}>
                {preview.prompt}
              </figcaption>
            </figure>
            <Button className="min-h-11 justify-self-center rounded-full" onClick={() => {
              dialog.current?.close();
              onCapture(selected);
            }}>
              <Camera aria-hidden="true" /> Capture again
            </Button>
          </div>
        )}
      </dialog>
    </>
  );
}
