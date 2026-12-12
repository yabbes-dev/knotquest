"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate } from "animejs";
import "./quest-album.css";
import { Camera, Check, Flower, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QUESTS, type Quest } from "@/content/event";
import { polaroidMaxWidth } from "@/lib/guest-card-layout";
import { captionFont } from "@/lib/caption-font";
import type { Submission } from "@/lib/types";

const placements = [
  [-5, 0, 3], [2, -2, 15], [6, 2, 8], [3, 0, 0],
  [-2, -2, 12], [-6, 2, 2], [4, 2, 0], [-4, -2, 9],
];

const bingoGoal = 5;
const albumQuests = QUESTS.filter((quest) => !quest.custom);
const colours: Record<string, string> = {
  "instant-duet": "var(--wedding-marigold)", "final-touch": "var(--wedding-hibiscus)",
  "first-bite": "var(--wedding-leaf)", "mundu-adjustment": "#ffd074",
  "cheek-kiss": "#ffacb7", "crack-a-smile": "#acdabb",
  "dance-move": "#ffbf5b", "matching-outfits": "#f7a6ce",
};

export function GuestQuests({ mine, onCapture, onDeleted, postedId, profile }: {
  postedId: string | null;
  profile: ReactNode;
  mine: ReadonlyMap<string, Submission>;
  onDeleted: (id: string) => void;
  onCapture: (quest: Quest) => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const stamp = useRef<HTMLSpanElement>(null);
  const completedCards = albumQuests.filter((quest) => mine.has(quest.id)).length;

  useEffect(() => {
    if (!stamp.current || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    const animation = animate(stamp.current, {
      scale: [1.35, 1], rotate: [-14, -5], duration: 240, ease: "outCubic",
    });
    return () => { animation.revert(); };
  }, [postedId]);

  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<Quest | null>(null);
  const preview = selected && mine.get(selected.id);
  const previewTilt = placements[QUESTS.findIndex((quest) => quest.id === selected?.id)]?.[0] ?? 0;

  useEffect(() => {
    const element = dialog.current;
    if (preview && element && !element.open) element.showModal();
    if (!preview && element?.open) element.close();
  }, [preview]);

  async function deleteEntry(id: string) {
    if (deleting || !window.confirm("Delete this entry from Bingo and the Wall?")) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const response = await fetch(`/api/submissions/${id}`, { method: "DELETE" });
      if (!response.ok && response.status !== 404) throw new Error();
      dialog.current?.close();
      onDeleted(id);
    } catch {
      setDeleteError("Couldn’t delete this entry. Try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <section className="quest-album" aria-labelledby="bingo-title">
      <header className="guest-page-title">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center">
          <h1 id="bingo-title" className="col-start-2">Bingo!</h1>
          <div className="col-start-3 flex justify-end">{profile}</div>
        </div>
        <p className="mt-2 font-sans text-xs font-medium tracking-normal">Complete any 5 prompts to win a personalised gift.</p>
        <div
          className="bingo-progress"
          role="progressbar"
          aria-label="Bingo progress"
          aria-valuemin={0}
          aria-valuemax={bingoGoal}
          aria-valuenow={Math.min(completedCards, bingoGoal)}
          aria-valuetext={completedCards >= bingoGoal ? "Bingo complete" : `${completedCards} of ${bingoGoal} cards completed`}
        >
          {Array.from({ length: bingoGoal }, (_, index) => (
            <span key={index} aria-hidden="true" data-complete={index < completedCards}>
              <Flower strokeWidth={1.6} />
              {index < completedCards && <Check className="bingo-progress-check" strokeWidth={3} />}
            </span>
          ))}
        </div>
        <p role="status" className="mt-2 font-sans text-sm font-semibold tracking-normal">
          {completedCards >= bingoGoal
            ? "Adichu mole! Bingo complete."
            : `${completedCards} of ${bingoGoal} complete`}
        </p>
        {postedId && [...mine.values()].some((post) => post.id === postedId) && (
          <p role="status" className="mt-1 font-sans text-xs font-medium tracking-normal">
            Bingo card complete. Posted to the Wall.
          </p>
        )}
      </header>
      <ul className="quest-album-grid">
        {albumQuests.map((quest, index) => {
          const post = mine.get(quest.id);
          const [tilt, x, spacing] = placements[index % placements.length];
          return (
            <li key={quest.id} className="min-w-0" style={{ paddingTop: spacing, translate: `${x}px 0` }}>
              <button
                type="button"
                aria-label={post ? `${quest.prompt}, done` : undefined}
                aria-haspopup={post ? "dialog" : undefined}
                onClick={() => {
                  if (!post) {
                    onCapture(quest);
                    return;
                  }
                  setSelected(quest);
                }}
                className="group flex w-full origin-center flex-col text-center focus-visible:outline-2 focus-visible:outline-offset-4"
                style={{ rotate: `${tilt}deg` }}
              >
                <span className="quest-album-frame">
                  <span className="quest-album-window" style={{ backgroundColor: colours[quest.id] }}>
                    {post?.kind === "video" ? (
                      <>
                        <video key={post.createdAt} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full object-cover" src={post.url + "#t=0.1"} muted playsInline preload="metadata" />
                        <Play aria-hidden="true" className="z-10 size-7 rounded-full bg-black/60 p-1.5 text-white" />
                      </>
                    ) : post ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img alt="" className="absolute inset-0 size-full object-cover" src={post.url} loading="lazy" />
                    ) : (
                      <span className="quest-album-prompt">
                        <svg viewBox="0 0 120 80" aria-hidden="true">
                          <use href={`/illustrations/quest/stickers.svg#${quest.id}`} />
                        </svg>
                        <span>{quest.prompt}</span>
                        {quest.description && <span className="quest-album-description">{quest.description}</span>}
                      </span>
                    )}
                  </span>
                  <span className="quest-album-footer">
                    {post && (
                      <span ref={post.id === postedId ? stamp : undefined} className="quest-album-stamp">
                        <Check aria-hidden="true" size={14} /> Done
                      </span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      </section>
      <dialog
        ref={dialog}
        aria-label="Completed bingo card preview"
        onClose={() => { setSelected(null); setDeleteError(""); }}
        onCancel={(event) => { if (deleting) event.preventDefault(); }}
        onClick={(event) => {
          if (!deleting && event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-none bg-transparent text-foreground outline-none backdrop:bg-black/70"
      >
        {preview && selected && (
          <div className="pointer-events-none grid justify-items-center gap-6 px-6 py-3">
            <button type="button" disabled={deleting} aria-label="Close preview" onClick={() => dialog.current?.close()} className="pointer-events-auto grid size-11 place-items-center justify-self-end ticket-action ticket-action--icon focus-visible:outline-2">
              <X aria-hidden="true" className="size-5" />
            </button>
            <figure className={`pointer-events-auto w-full festive-print p-3 ${polaroidMaxWidth}`} style={{ rotate: `${previewTilt}deg` }}>
              {preview.kind === "video" ? (
                <video className="block aspect-[4/5] w-full bg-black object-cover" src={preview.url} controls playsInline aria-label={preview.prompt} />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img alt={preview.prompt} className="block aspect-[4/5] w-full object-cover" src={preview.url} />
              )}
              <figcaption className="grid h-24 place-items-center px-2 pt-2.5 text-center text-[1.4rem] leading-none text-primary wrap-anywhere" style={captionFont.style}>
                {preview.prompt}
              </figcaption>
            </figure>
            <Button disabled={deleting} className="pointer-events-auto justify-self-center" onClick={() => {
              dialog.current?.close();
              onCapture(selected);
            }}>
              <Camera aria-hidden="true" /> Capture again
            </Button>
            <Button type="button" variant="destructive" disabled={deleting} className="pointer-events-auto" onClick={() => void deleteEntry(preview.id)}>
              {deleting ? "Deleting…" : "Delete"}
            </Button>
            {deleteError && <p role="alert" className="rounded bg-black/80 px-3 py-2 text-white">{deleteError}</p>}
          </div>
        )}
      </dialog>
    </>
  );
}
