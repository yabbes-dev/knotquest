"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PolaroidCaption, PolaroidCredit } from "@/components/polaroid-details";
import { SELFIE } from "@/content/event";
import { PHOTO_DWELL } from "@/lib/dwell";
import { motionAllowed } from "@/lib/guest-motion";
import { useVideoChecks, videoRevision } from "@/lib/video-playback";
import type { EveningState } from "@/lib/types";

const tilts = [-5, 3, -9, 8];

export function WallShow() {
  const [state, setState] = useState<EveningState | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [unplayable, setUnplayable] = useState<Set<string>>(() => new Set());
  const activePrint = useRef<HTMLElement>(null);
  const swipe = useRef<Animation | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function pull() {
      try {
        const response = await fetch("/api/state", { cache: "no-store", signal: controller.signal });
        if (response.ok && !controller.signal.aborted) {
          const next = (await response.json()) as EveningState;
          if (!controller.signal.aborted) setState(next);
        }
      } catch {
        // Keep the current slideshow on a brief network drop.
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(pull, 3000);
      }
    }
    void pull();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, []);

  const submissions = state?.submissions ?? [];
  const selfies = new Map(
    submissions.filter((item) => item.questId === SELFIE.id).map((item) => [item.guestId, item.url]),
  );
  const visible = submissions.filter((item) => !item.hidden && item.questId !== SELFIE.id);
  const videoChecks = useVideoChecks(visible);
  const frames = visible.filter((item) => {
    const revision = videoRevision(item);
    return videoChecks[revision] !== "unplayable" && !unplayable.has(revision);
  });
  const index = Math.max(0, frames.findIndex((item) => item.id === activeId));
  const frame = frames[index];
  const frameKey = frame && `${frame.id}:${frame.createdAt}`;
  const frameKind = frame?.kind;
  const single = frames.length === 1;
  const photoSeconds = state?.photoSeconds ?? PHOTO_DWELL.fallback;

  function advance() {
    if (swipe.current || frames.length < 2) return;
    const next = frames[(index + 1) % frames.length].id;
    const print = activePrint.current;
    if (!print || !window.matchMedia(motionAllowed).matches) {
      setActiveId(next);
      return;
    }

    const side = Math.random() < 0.5 ? -1 : 1;
    const animation = print.animate(
      [{ translate: "0 0" }, { translate: `${side * 100}vw 0` }],
      { duration: 420, easing: "cubic-bezier(0.45,0,0.7,1)", fill: "forwards" },
    );
    swipe.current = animation;
    void animation.finished.then(() => {
      if (swipe.current !== animation) return;
      flushSync(() => setActiveId(next));
      animation.cancel();
      swipe.current = null;
    }, () => {
      if (swipe.current === animation) swipe.current = null;
    });
  }

  useEffect(() => () => {
    swipe.current?.cancel();
    swipe.current = null;
  }, [frameKey]);

  const advanceAfterPhoto = useEffectEvent(advance);
  useEffect(() => {
    if (!frameKey || frameKind !== "photo" || single) return;
    const timer = window.setTimeout(advanceAfterPhoto, photoSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [frameKey, frameKind, photoSeconds, single]);

  return (
    <main className="festive-tv grid h-dvh w-full place-items-center overflow-hidden" aria-label="Wedding Wall">
      {!frame ? (
        <div className="px-6 text-center">
          <h1 className="festive-heading text-[clamp(2rem,7vw,5rem)]">Wedding Wall</h1>
          <p role="status" className="mt-3 text-[clamp(1rem,3vw,2rem)]">
            {state ? "Photos and videos will appear here as guests share them." : "Opening the Wall…"}
          </p>
        </div>
      ) : (
        <div className="isolate grid w-[min(76vw,54dvh)]">
          {Array.from({ length: Math.min(4, frames.length) }, (_, depth) => {
            const position = (index + depth) % frames.length;
            const post = frames[position];
            const active = depth === 0;
            return (
              <figure
                key={`${post.id}:${post.createdAt}`}
                ref={active ? activePrint : undefined}
                aria-hidden={!active || undefined}
                className="festive-print col-start-1 row-start-1 w-full self-start border border-[var(--wedding-gold)] p-[clamp(0.75rem,2vmin,2rem)]"
                style={{ rotate: `${tilts[position % tilts.length]}deg`, zIndex: 4 - depth }}
              >
                <div className="relative aspect-[4/5] overflow-hidden bg-[var(--wedding-deep)]">
                  {post.kind === "photo" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={post.url} alt="" className="absolute inset-0 size-full object-cover" />
                  ) : active ? (
                    <ShowVideo key={frameKey} url={`${post.url}?inline=1`} single={single} advance={advance} onUnplayable={() => {
                      setUnplayable((current) => new Set(current).add(videoRevision(post)));
                      setActiveId(frames[(index + 1) % frames.length]?.id ?? null);
                    }} />
                  ) : null}
                  <PolaroidCredit name={post.guestName} selfieUrl={selfies.get(post.guestId)} className="gap-[1.4vmin] p-[2.4vmin] pb-[4.5vmin] text-[clamp(0.875rem,2.5vmin,2rem)] [&_[data-slot=avatar]]:size-[clamp(2rem,4.2vmin,3.75rem)]" />
                </div>
                <PolaroidCaption text={post.prompt} className="h-[clamp(3.5rem,10vmin,8rem)] px-2 pt-2 text-[clamp(1.4rem,4.3vmin,3.5rem)]" />
              </figure>
            );
          })}
        </div>
      )}
    </main>
  );
}

function ShowVideo({ url, single, advance, onUnplayable }: {
  url: string;
  single: boolean;
  advance: () => void;
  onUnplayable: () => void;
}) {
  const advanceOnFailure = useEffectEvent(advance);
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<"loading" | "playing" | "blocked" | "unavailable">("loading");

  useEffect(() => {
    const element = video.current;
    if (!element) return;

    let timer: number;
    const clearPlaybackTimeout = () => window.clearTimeout(timer);
    const watchPlayback = () => {
      clearPlaybackTimeout();
      timer = window.setTimeout(() => {
        setStatus("unavailable");
        if (!single) advanceOnFailure();
      }, 10000);
    };
    const tryPlayback = () => {
      if (element.paused && !element.ended) {
        void element.play().catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "NotAllowedError") {
            clearPlaybackTimeout();
            setStatus("blocked");
            if (!single) timer = window.setTimeout(advanceOnFailure, 4000);
          }
        });
      }
    };
    element.muted = true;
    element.addEventListener("playing", clearPlaybackTimeout);
    element.addEventListener("waiting", watchPlayback);
    element.addEventListener("loadeddata", tryPlayback);
    element.addEventListener("canplay", tryPlayback);
    watchPlayback();
    const frame = window.requestAnimationFrame(tryPlayback);

    return () => {
      clearPlaybackTimeout();
      window.cancelAnimationFrame(frame);
      element.removeEventListener("playing", clearPlaybackTimeout);
      element.removeEventListener("waiting", watchPlayback);
      element.removeEventListener("loadeddata", tryPlayback);
      element.removeEventListener("canplay", tryPlayback);
      element.pause();
    };
  }, [single]);

  return (
    <>
      <video
        ref={video}
        src={url}
        className="tv-wall-video pointer-events-none absolute inset-0 size-full object-cover"
        preload="auto"
        muted
        playsInline
        autoPlay
        controls={false}
        loop={single}
        onPlaying={() => setStatus("playing")}
        onEnded={single ? undefined : advance}
        onError={(event) => {
          const code = event.currentTarget.error?.code;
          if (code === 3 || code === 4) {
            onUnplayable();
            return;
          }
          setStatus("unavailable");
          if (!single) advance();
        }}
      />
      {status !== "playing" && (
        <p className="absolute inset-0 grid place-items-center px-4 text-center text-lg text-white">
          {status === "loading" ? "Loading video…" : status === "blocked" ? "Autoplay blocked by this browser" : "Video unavailable"}
        </p>
      )}
    </>
  );
}
