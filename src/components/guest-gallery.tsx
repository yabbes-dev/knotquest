"use client";

import { useEffect, useRef, useState, type ReactNode, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import { Images, Pause, Play } from "lucide-react";
import { captionFont } from "@/lib/caption-font";
import { motionAllowed } from "@/lib/guest-motion";
import { SELFIE } from "@/content/event";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { Submission } from "@/lib/types";

function GalleryPrint({ id, index, children }: { id: string; index: number; children: ReactNode }) {
  const tilt = 2 + [...id].reduce((sum, character) => sum + character.charCodeAt(0), 0) % 4;
  const right = index % 2 === 1;
  return (
    <li
      className="relative focus-within:z-10"
      style={{
        alignSelf: right ? "flex-end" : "flex-start",
        width: "88%",
        marginTop: index === 0 ? 0 : "-0.85rem",
        padding: "0.85rem 0.85rem 1.1rem",
        background: "#fffefa",
        boxShadow: "0 1px 3px rgb(48 57 42 / 15%), 0 8px 18px rgb(48 57 42 / 16%)",
        rotate: `${right ? tilt : -tilt}deg`,
      }}
    >
      {children}
    </li>
  );
}

function WallVideo({ post, active }: { post: Submission; active: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const manuallyPaused = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const element = video.current;
    if (!active || !element || !("IntersectionObserver" in window)) return;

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
  }, [active]);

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
        preload={active ? "none" : "metadata"}
        aria-label={post.prompt || `Video by ${post.guestName}`}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      {active && <button
        type="button"
        aria-label={playing ? "Pause video" : "Play video"}
        onClick={togglePlayback}
        className="absolute top-1/2 left-1/2 grid size-12 -translate-1/2 place-items-center rounded-full bg-black/60 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {playing ? <Pause aria-hidden="true" className="size-5 fill-current" /> : <Play aria-hidden="true" className="size-5 fill-current" />}
      </button>}
    </div>
  );
}

export type WallView = "feed" | "stack";

const stackTilts = [-4, 10, -11, 3];
const dragFollow = 0.9;

function stackTilt(post: Submission, position: number) {
  const hash = [...post.id].reduce((value, character) => Math.imul(value, 31) + character.charCodeAt(0), 0) >>> 0;
  return stackTilts[position % stackTilts.length] + ((hash % 9) - 4) / 4;
}

function PolaroidStack({ posts, renderPost }: {
  posts: Submission[];
  renderPost: (post: Submission, active: boolean) => ReactNode;
}) {
  const [frontId, setFrontId] = useState<string | null>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const swiped = useRef(false);
  const frontPrint = useRef<HTMLLIElement>(null);
  const exit = useRef<Animation | null>(null);
  const previousPrint = useRef<HTMLLIElement>(null);
  const index = Math.max(0, posts.findIndex((post) => post.id === frontId));

  useEffect(() => () => exit.current?.cancel(), []);

  function offsetOf(card: HTMLElement) {
    return Number.parseFloat(card.style.translate) || 0;
  }

  function leftEdge(card: HTMLElement) {
    return offsetOf(card) - card.getBoundingClientRect().right - 24;
  }

  function move(direction: -1 | 1, commit = true) {
    if (exit.current) return;
    const next = commit ? posts[index + direction] : undefined;
    const incoming = direction === -1;
    const card = incoming ? previousPrint.current : frontPrint.current;
    if (!card || !window.matchMedia(motionAllowed).matches) {
      if (next) setFrontId(next.id);
      return;
    }
    if (incoming && !next && !card.style.translate) return;

    const edge = leftEdge(card);
    const offset = incoming && !card.style.translate ? edge : offsetOf(card);
    const destination = incoming ? (next ? 0 : edge) : (next ? edge : 0);
    if (incoming) card.style.opacity = "1";

    const animation = card.animate(
      [{ translate: `${offset}px 0` }, { translate: `${destination}px 0` }],
      { duration: next ? 264 : 160, easing: "ease-out", fill: "forwards" },
    );
    exit.current = animation;
    void animation.finished.then(() => {
      if (next) flushSync(() => setFrontId(next.id));
      card.style.removeProperty("translate");
      card.style.removeProperty("opacity");
      animation.cancel();
      exit.current = null;
    }, () => {
      exit.current = null;
    });
  }

  function beginSwipe(event: PointerEvent<HTMLUListElement>) {
    if (!event.isPrimary || event.button !== 0 || exit.current) return;
    swiped.current = false;
    start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
  }

  function dragSwipe(event: PointerEvent<HTMLUListElement>) {
    const origin = start.current;
    if (!origin || origin.id !== event.pointerId) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (!swiped.current && (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy))) return;
    swiped.current = true;
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (!window.matchMedia(motionAllowed).matches) return;
    const front = frontPrint.current;
    const previous = previousPrint.current;
    if (dx > 0) {
      front?.style.removeProperty("translate");
      if (previous) {
        previous.style.translate = `${Math.min(0, leftEdge(previous) + dx * dragFollow)}px 0`;
        previous.style.opacity = "1";
      }
    } else {
      previous?.style.removeProperty("translate");
      previous?.style.removeProperty("opacity");
      if (front) front.style.translate = `${dx * dragFollow}px 0`;
    }
  }

  function endSwipe(event: PointerEvent<HTMLUListElement>) {
    const origin = start.current;
    if (!origin || origin.id !== event.pointerId) return;
    start.current = null;
    if (!swiped.current) return;
    const dx = event.clientX - origin.x;
    const commit = event.type !== "pointercancel" && Math.abs(dx) >= 40;
    const direction = commit ? (dx < 0 ? 1 : -1) : previousPrint.current?.style.translate ? -1 : 1;
    if (direction === -1) frontPrint.current?.style.removeProperty("translate");
    else {
      previousPrint.current?.style.removeProperty("translate");
      previousPrint.current?.style.removeProperty("opacity");
    }
    move(direction, commit);
  }

  const previous = posts[index - 1];
  const printStyle = "bg-[#fffefa] p-3 shadow-[0_1px_3px_#30392a26,0_8px_18px_#30392a29] [&>p]:h-24 [&>p]:overflow-y-auto [&>p]:overscroll-none [&>p]:text-[1.4rem]";

  return (
    <div className="grid w-full justify-items-center px-6 py-6">
      <ul
        aria-label="Polaroid stack"
        className="relative isolate grid w-full max-w-[min(18rem,51dvh)] touch-pan-y select-none"
        onPointerDown={beginSwipe}
        tabIndex={0}
        onPointerMove={dragSwipe}
        onPointerUp={endSwipe}
        onPointerCancel={endSwipe}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }}
        onClickCapture={(event) => {
          if (!swiped.current || event.detail === 0) return;
          event.stopPropagation();
          event.preventDefault();
          swiped.current = false;
        }}
      >
        {posts.slice(index, index + 4).map((post, depth) => (
          <li
            key={post.id}
            ref={depth === 0 ? frontPrint : undefined}
            inert={depth > 0}
            className={`col-start-1 row-start-1 self-start ${printStyle}`}
            style={{
              rotate: `${stackTilt(post, posts.length - 1 - index - depth)}deg`,
              zIndex: 4 - depth,
            }}
          >
            {renderPost(post, depth === 0)}
          </li>
        ))}
        {previous && (
          <li
            key={previous.id}
            ref={previousPrint}
            inert
            className={`absolute inset-x-0 top-0 z-[5] opacity-0 ${printStyle}`}
            style={{ rotate: `${stackTilt(previous, posts.length - index)}deg` }}
          >
            {renderPost(previous, false)}
          </li>
        )}
      </ul>
    </div>
  );
}

export function GuestGallery({ submissions, postedId, view }: {
  submissions: Submission[];
  postedId: string | null;
  view: WallView;
}) {
  const selfies = new Map(
    submissions.filter((item) => item.questId === SELFIE.id).map((item) => [item.guestId, item.url]),
  );
  const posts = submissions
    .filter((item) => !item.hidden && item.questId !== SELFIE.id)
    .sort((a, b) => Number(b.id === postedId) - Number(a.id === postedId) || b.createdAt.localeCompare(a.createdAt));

  function renderPost(post: Submission, active: boolean) {
    const selfie = selfies.get(post.guestId);
    return (
      <>
        <div className="relative overflow-hidden">
          {post.kind === "video" ? (
            <WallVideo key={post.createdAt} post={post} active={active} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="block aspect-[4/5] w-full object-cover" src={post.url} alt={post.prompt || `Photo by ${post.guestName}`} draggable={false} decoding="async" />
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
      </>
    );
  }

  return (
    <section aria-label="Wall" className={view === "stack" && posts.length ? "grid min-h-full w-full place-items-center" : "w-full"}>
      {posts.length === 0 ? (
        <div className="grid justify-items-center gap-3 px-5 py-16 text-center text-muted-foreground">
          <Images aria-hidden="true" className="size-8 text-primary" />
          <p>Shared photos and clips will appear here.</p>
        </div>
      ) : (
        view === "stack" ? (
          <PolaroidStack key={postedId} posts={posts} renderPost={renderPost} />
        ) : (
          <ul className="flex flex-col px-6 pt-4 pb-10">
            {posts.map((post, index) => (
              <GalleryPrint key={post.id} id={post.id} index={index}>
                {renderPost(post, true)}
              </GalleryPrint>
            ))}
          </ul>
        )
      )}
    </section>
  );
}
