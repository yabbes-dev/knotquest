"use client";

import { useEffect, useRef, useState } from "react";
import { Images, X } from "lucide-react";
import { SELFIE } from "@/content/event";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { Submission } from "@/lib/types";

export function GuestGallery({ submissions }: { submissions: Submission[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const selfies = new Map(
    submissions.filter((item) => item.questId === SELFIE.id).map((item) => [item.guestId, item.url]),
  );
  const posts = submissions
    .filter((item) => !item.hidden && item.questId !== SELFIE.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const selected = posts.find((post) => post.id === selectedId);

  useEffect(() => {
    const dialog = viewer.current;
    if (selected && dialog && !dialog.open) dialog.showModal();
    if (!selected && dialog?.open) dialog.close();
  }, [selected]);

  return (
    <section className="mx-auto w-full max-w-lg">
      <h1 className="px-5 pt-8 pb-6 text-center font-script text-6xl text-primary">Gallery</h1>
      {posts.length === 0 ? (
        <div className="grid justify-items-center gap-3 px-5 py-16 text-center text-muted-foreground">
          <Images aria-hidden="true" className="size-8 text-primary" />
          <p>Shared photos and clips will appear here.</p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {posts.map((post) => {
            const selfie = selfies.get(post.guestId);
            return (
              <li key={post.id} className="px-4 pb-5 sm:px-7">
                <div className="flex items-center gap-3 py-3">
                  <Avatar>
                    {selfie ? <AvatarImage src={selfie} alt="" /> : null}
                    <AvatarFallback>{post.guestName.slice(0, 1)}</AvatarFallback>
                  </Avatar>
                  <p className="text-sm font-semibold">{post.guestName}</p>
                </div>
                {post.kind === "video" ? (
                  <video className="block max-h-[68dvh] w-full bg-black object-contain" src={post.url} controls playsInline preload="none" aria-label={post.prompt || `Video by ${post.guestName}`} />
                ) : (
                  <button type="button" className="wedding-print block w-full bg-card" onClick={() => setSelectedId(post.id)} aria-label={`Open photo by ${post.guestName}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="block aspect-[4/5] w-full object-cover" src={post.url} alt={post.prompt || `Photo by ${post.guestName}`} loading="lazy" decoding="async" />
                  </button>
                )}
                {post.prompt ? <p className="pt-3 font-heading text-xl leading-tight break-words">{post.prompt}</p> : null}
              </li>
            );
          })}
        </ul>
      )}
      <dialog ref={viewer} aria-label="Full-size photo" onClose={() => setSelectedId(null)} className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-black p-5 text-white backdrop:bg-black">
        {selected ? (
          <div className="flex h-full flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold">{selected.guestName}</p>
              <button type="button" aria-label="Close photo" className="grid size-11 shrink-0 place-items-center rounded-full bg-white/15" onClick={() => viewer.current?.close()}>
                <X aria-hidden="true" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="min-h-0 w-full flex-1 object-contain" src={selected.url} alt={selected.prompt || `Photo by ${selected.guestName}`} />
            {selected.prompt ? <p className="pb-[env(safe-area-inset-bottom)] text-center text-sm break-words">{selected.prompt}</p> : null}
          </div>
        ) : null}
      </dialog>
    </section>
  );
}
