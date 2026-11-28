"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PictureFrame } from "@/components/picture-frame";
import { SELFIE } from "@/content/event";
import { PHOTO_DWELL } from "@/lib/dwell";
import type { EveningState, Submission } from "@/lib/types";

export function WallShow() {
  const params = useSearchParams();
  const preview = params.get("play") === "premiere";
  const [state, setState] = useState<EveningState | null>(null);
  const [index, setIndex] = useState(0);
  const [measured, setMeasured] = useState<{
    id: string;
    orientation: "portrait" | "landscape";
  } | null>(null);
  const [armed, setArmed] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    let stop = false;
    async function pull() {
      try {
        const response = await fetch("/api/state", { cache: "no-store" });
        if (!response.ok) return;
        const next = (await response.json()) as EveningState;
        if (!stop) setState(next);
      } catch {
        /* keep the last frame on a brief network drop */
      }
    }
    void pull();
    const timer = window.setInterval(() => void pull(), 3000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, []);

  const submissions = state?.submissions ?? [];
  const selfies = new Map(
    submissions.filter((item) => item.questId === SELFIE.id).map((item) => [item.guestId, item.url]),
  );
  const frames = submissions.filter((item) => !item.hidden && item.questId !== SELFIE.id);
  const premiere = preview || state?.phase === "premiere";
  const needsGate = Boolean(premiere && state?.hasAudio && !armed);
  const frame = frames.length > 0 ? frames[Math.min(index, frames.length - 1)] : null;
  const frameId = frame?.id ?? null;
  const frameKind = frame?.kind ?? null;
  const photoSeconds = state?.photoSeconds ?? PHOTO_DWELL.fallback;
  const orientation =
    measured && frame && measured.id === frame.id ? measured.orientation : "portrait";

  function measure(width: number, height: number) {
    if (!frame || !width || !height) return;
    setMeasured({
      id: frame.id,
      orientation: width > height * 1.05 ? "landscape" : "portrait",
    });
  }

  useEffect(() => {
    if (!frameId || frameKind === "video" || needsGate) return;
    const count = frames.length;
    const timer = window.setTimeout(() => {
      setIndex((current) => (count ? (current + 1) % count : 0));
    }, photoSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [frameId, frameKind, frames.length, needsGate, photoSeconds]);

  function advance() {
    setIndex((current) => (frames.length ? (current + 1) % frames.length : 0));
  }

  return (
    <main className="gallery">
      {premiere && state?.hasAudio ? (
        <audio ref={audioRef} src="/api/audio" preload="auto" loop />
      ) : null}
      {!frame ? (
        <p className="gallery__wait">The wall is waiting.</p>
      ) : (
        <PictureFrame
          orientation={orientation}
          name={frame.guestName}
          quote={frame.prompt}
          selfieUrl={selfies.get(frame.guestId)}
        >
          <FrameMedia
            frame={frame}
            play={!needsGate}
            onEnded={advance}
            onMeasure={measure}
          />
          {needsGate ? (
            <button
              type="button"
              className="play-film"
              onClick={() => {
                setArmed(true);
                void audioRef.current?.play();
              }}
            >
              Play the film
            </button>
          ) : null}
        </PictureFrame>
      )}
    </main>
  );
}

function FrameMedia({
  frame,
  play,
  onEnded,
  onMeasure,
}: {
  frame: Submission;
  play: boolean;
  onEnded: () => void;
  onMeasure: (width: number, height: number) => void;
}) {
  if (frame.kind === "photo") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={frame.id}
        src={frame.url}
        alt=""
        onLoad={(event) => onMeasure(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
      />
    );
  }

  return (
    <video
      key={frame.id}
      ref={(node) => {
        if (node && play) void node.play().catch(() => undefined);
      }}
      src={frame.url}
      muted
      playsInline
      autoPlay={play}
      onLoadedMetadata={(event) =>
        onMeasure(event.currentTarget.videoWidth, event.currentTarget.videoHeight)
      }
      onEnded={onEnded}
      onError={onEnded}
    />
  );
}
