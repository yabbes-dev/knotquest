"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Images, Pause, Play, X } from "lucide-react";
import { captionFont } from "@/lib/caption-font";
import { gsap, motionAllowed, useGSAP } from "@/lib/guest-motion";
import { SELFIE } from "@/content/event";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { Submission } from "@/lib/types";

function GalleryPrint({ id, index, children }: { id: string; index: number; children: ReactNode }) {
  const print = useRef<HTMLLIElement>(null);
  const tilt = 2 + [...id].reduce((sum, character) => sum + character.charCodeAt(0), 0) % 4;

  useGSAP(() => {
    const element = print.current;
    if (!element || !("IntersectionObserver" in window)) return;
    const root = element.closest("[data-gallery-scroll]");
    if (!root) return;

    const media = gsap.matchMedia();
    media.add(motionAllowed, () => {
      const revealThreshold = 0.08;
      const entrance = gsap.fromTo(
        element,
        { opacity: 0, "--print-reveal-y": "22px" },
        { opacity: 1, "--print-reveal-y": "0px", duration: 0.44, ease: "power3.out", paused: true, immediateRender: false },
      );

      const reveal = () => {
        observer.disconnect();
        element.removeEventListener("focusin", reveal);
        element.style.removeProperty("pointer-events");
        entrance.play(0);
      };

      const observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= revealThreshold) reveal();
      }, { root, threshold: revealThreshold });

      element.style.opacity = "0";
      element.style.pointerEvents = "none";
      element.addEventListener("focusin", reveal);
      observer.observe(element);
      return () => {
        observer.disconnect();
        element.removeEventListener("focusin", reveal);
        element.style.removeProperty("opacity");
        element.style.removeProperty("pointer-events");
      };
    });
    return () => media.revert();
  });

  const right = index % 2 === 1;
  return (
    <li
      ref={print}
      className="relative focus-within:z-10"
      style={{
        alignSelf: right ? "flex-end" : "flex-start",
        width: "88%",
        marginTop: index === 0 ? 0 : "-0.85rem",
        padding: "0.85rem 0.85rem 1.1rem",
        background: "#fffefa",
        boxShadow: "0 1px 3px rgb(48 57 42 / 15%), 0 8px 18px rgb(48 57 42 / 16%)",
        rotate: `${right ? tilt : -tilt}deg`,
        translate: "0 var(--print-reveal-y, 0px)",
      }}
    >
      {children}
    </li>
  );
}

function WallVideo({ post }: { post: Submission }) {
  const video = useRef<HTMLVideoElement>(null);
  const manuallyPaused = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const element = video.current;
    if (!element || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.5) {
        element.pause();
      } else if (!manuallyPaused.current) {
        void element.play().catch(() => undefined);
      }
    }, { threshold: 0.5 });

    observer.observe(element);
    return () => {
      observer.disconnect();
      element.pause();
    };
  }, []);

  function togglePlayback() {
    const element = video.current;
    if (!element) return;
    manuallyPaused.current = !element.paused;
    if (manuallyPaused.current) element.pause();
    else void element.play().catch(() => undefined);
  }

  return (
    <div className="relative">
      <video
        ref={video}
        className="block aspect-[4/5] w-full bg-black object-cover"
        src={post.url}
        muted
        playsInline
        preload="none"
        aria-label={post.prompt || `Video by ${post.guestName}`}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <button
        type="button"
        aria-label={playing ? "Pause video" : "Play video"}
        onClick={togglePlayback}
        className="absolute top-1/2 left-1/2 grid size-12 -translate-1/2 place-items-center rounded-full bg-black/60 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {playing ? <Pause aria-hidden="true" className="size-5 fill-current" /> : <Play aria-hidden="true" className="size-5 fill-current" />}
      </button>
    </div>
  );
}

export function GuestGallery({ submissions, postedId }: { submissions: Submission[]; postedId: string | null }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const selfies = new Map(
    submissions.filter((item) => item.questId === SELFIE.id).map((item) => [item.guestId, item.url]),
  );
  const posts = submissions
    .filter((item) => !item.hidden && item.questId !== SELFIE.id)
    .sort((a, b) => Number(b.id === postedId) - Number(a.id === postedId) || b.createdAt.localeCompare(a.createdAt));
  const selected = posts.find((post) => post.id === selectedId);

  useEffect(() => {
    const dialog = viewer.current;
    if (selected && dialog && !dialog.open) dialog.showModal();
    if (!selected && dialog?.open) dialog.close();
  }, [selected]);

  return (
    <section aria-label="Wall" className="w-full">
      {posts.length === 0 ? (
        <div className="grid justify-items-center gap-3 px-5 py-16 text-center text-muted-foreground">
          <Images aria-hidden="true" className="size-8 text-primary" />
          <p>Shared photos and clips will appear here.</p>
        </div>
      ) : (
        <ul className="flex flex-col px-6 pt-4 pb-10">
          {posts.map((post, index) => {
            const selfie = selfies.get(post.guestId);
            return (
              <GalleryPrint key={post.id} id={post.id} index={index}>
                <div className="relative overflow-hidden">
                  {post.kind === "video" ? (
                    <WallVideo key={post.createdAt} post={post} />
                  ) : (
                    <button type="button" className="block w-full bg-card" onClick={() => setSelectedId(post.id)} aria-label={`Open photo by ${post.guestName}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="block aspect-[4/5] w-full object-cover" src={post.url} alt={post.prompt || `Photo by ${post.guestName}`} loading="lazy" decoding="async" />
                    </button>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/80 via-black/55 to-transparent px-3 pt-3 pb-6 text-white">
                    <Avatar className="shrink-0 ring-1 ring-white/70">
                      {selfie ? <AvatarImage src={selfie} alt="" /> : null}
                      <AvatarFallback>{post.guestName.slice(0, 1)}</AvatarFallback>
                    </Avatar>
                    <p className="text-sm font-semibold break-words">{post.guestName}</p>
                  </div>
                </div>
                <p className="grid min-h-13 place-items-center px-2 pt-2.5 text-center text-[1.65rem] leading-none text-primary wrap-anywhere" style={captionFont.style}>{post.prompt}</p>
              </GalleryPrint>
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
