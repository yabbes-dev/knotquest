"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LoaderCircle, Send, SwitchCamera, Video, X } from "lucide-react";
import { QUEST_ART, QUESTS, type Quest } from "@/content/event";
import { captionFont } from "@/lib/caption-font";
import { guestCardStage, guestCardViewport } from "@/lib/guest-card-layout";
import { gsap, motionAllowed, useGSAP } from "@/lib/guest-motion";
import type { Submission } from "@/lib/types";
import { cn } from "@/lib/utils";

const HOLD_MS = 280;
const MAX_SECONDS = 8;

const LENSES: Quest[] = [
  ...QUESTS.filter((quest) => quest.custom),
  ...QUESTS.filter((quest) => !quest.custom),
];

const LENS_WIDTH = 72;
const CENTER_START = LENSES.length * 3;
const LOOPED_LENSES = Array.from({ length: 7 }, () => LENSES).flat();

function lensIndex(position: number) {
  return ((position % LENSES.length) + LENSES.length) % LENSES.length;
}

export type CaptureDraft = { blob: Blob; kind: "photo" | "video"; lens: number; caption: string };

type Stage = "starting" | "live" | "recording" | "review" | "sending";

export function CaptureStage({
  guestId,
  doneIds = [],
  onSaved,
  facing = "environment",
  only,
  photoOnly = false,
  onClose,
  draft,
  cameraPoster = false,
  onDraftChange,
  onSendingChange,
}: {
  guestId: string;
  doneIds?: string[];
  onSaved: (submission: Submission) => void;
  facing?: "user" | "environment";
  only?: Quest;
  photoOnly?: boolean;
  onClose?: () => void;
  draft?: CaptureDraft | null;
  cameraPoster?: boolean;
  onDraftChange?: (draft: CaptureDraft | null) => void;
  onSendingChange?: (sending: boolean) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const captureRoot = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestedFacing = useRef<"user" | "environment">(facing);
  const switchingCamera = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const limitRef = useRef<number | null>(null);
  const holdTimer = useRef<number | null>(null);
  const blobRef = useRef<Blob | null>(draft?.blob ?? null);
  const held = useRef(false);
  const modeRef = useRef<"idle" | "recording">("idle");
  const stageRef = useRef<Stage>("starting");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const selectedLensRef = useRef(draft?.lens ?? 0);
  const recenterTimer = useRef<number | null>(null);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);

  const [stage, setStage] = useState<Stage>(draft ? "review" : "starting");
  const [position, setPosition] = useState(CENTER_START + (draft?.lens ?? 0));
  const selected = lensIndex(position);
  const [error, setError] = useState<string | null>(null);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(draft?.blob ?? null);
  const [reviewUrl, setReviewUrl] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<"photo" | "video" | null>(draft?.kind ?? null);
  const [caption, setCaption] = useState(draft?.caption ?? "");
  const [progress, setProgress] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [canFlipCamera, setCanFlipCamera] = useState(false);
  const [activeFacing, setActiveFacing] = useState(facing);

  const quest = only ?? LENSES[selected] ?? LENSES[0];
  const reviewing = stage === "review" || stage === "sending";

  useGSAP(() => {
    const root = captureRoot.current;
    if (!root || only || reviewing || !window.matchMedia(motionAllowed).matches) return;
    const prompt = root.querySelector("[data-capture-prompt]");
    const icon = root.querySelector('[aria-current="true"] img');
    if (prompt) gsap.fromTo(prompt, { opacity: 0.3 }, { opacity: 1, duration: 0.2 });
    if (icon) gsap.fromTo(icon, { scale: 0.9 }, { scale: 1, duration: 0.28, ease: "back.out(1.7)" });
  }, { scope: captureRoot, dependencies: [selected, reviewing, only], revertOnUpdate: true });

  useGSAP(() => {
    if (only || !reviewing || !reviewUrl || !window.matchMedia(motionAllowed).matches) return;
    const captionInput = captureRoot.current?.querySelector("[data-capture-caption]");
    const timeline = gsap.timeline({ defaults: { ease: "power2.out" } });
    timeline
      .fromTo("[data-capture-review]", { opacity: 0.55 }, { opacity: 1, duration: 0.24 })
      .fromTo("[data-capture-send]", { scale: 0.78 }, { scale: 1, duration: 0.24 }, 0);
    if (captionInput) timeline.fromTo(captionInput, { opacity: 0.5 }, { opacity: 1, duration: 0.2 }, 0.06);
  }, { scope: captureRoot, dependencies: [reviewing, reviewUrl, only], revertOnUpdate: true });

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useLayoutEffect(() => {
    const strip = scrollerRef.current;
    if (reviewing || !strip) return;
    strip.scrollLeft = (CENTER_START + selectedLensRef.current) * LENS_WIDTH;
    return () => {
      if (recenterTimer.current !== null) window.clearTimeout(recenterTimer.current);
    };
  }, [reviewing]);

  function stopStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  useEffect(() => {
    return () => {
      if (holdTimer.current) window.clearTimeout(holdTimer.current);
      if (limitRef.current) window.clearTimeout(limitRef.current);
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        recorder.stop();
      }
      stopStream();
    };
  }, []);

  useEffect(() => {
    if (stage !== "starting") return;
    let cancelled = false;

    async function openCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Open this in Safari or Chrome. The camera doesn't work inside WhatsApp or Instagram.");
        return;
      }
      const target = requestedFacing.current;
      const isSwitch = switchingCamera.current;
      async function requestStream(facingMode: ConstrainDOMString) {
        const video = { facingMode, width: { ideal: 1920 }, height: { ideal: 1080 } };
        if (photoOnly) return navigator.mediaDevices.getUserMedia({ audio: false, video });
        return navigator.mediaDevices.getUserMedia({ audio: true, video }).catch((error: unknown) => {
          if (cancelled) throw error;
          return navigator.mediaDevices.getUserMedia({ audio: false, video });
        });
      }

      try {
        let cameraFacing = target;
        let switchFailed = false;
        let stream: MediaStream;
        try {
          stream = await requestStream(isSwitch ? { exact: target } : { ideal: target });
        } catch (error) {
          if (!isSwitch || cancelled) throw error;
          cameraFacing = target === "user" ? "environment" : "user";
          requestedFacing.current = cameraFacing;
          switchingCamera.current = false;
          switchFailed = true;
          stream = await requestStream({ ideal: cameraFacing });
        }
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const element = videoRef.current;
        if (element) {
          element.src = "";
          element.srcObject = stream;
          await element.play();
        }
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (cancelled) return;
        const actualFacing = stream.getVideoTracks()[0]?.getSettings().facingMode;
        if (actualFacing === "user" || actualFacing === "environment") cameraFacing = actualFacing;
        requestedFacing.current = cameraFacing;
        switchingCamera.current = false;
        setActiveFacing(cameraFacing);
        setCanFlipCamera(devices.filter((device) => device.kind === "videoinput").length > 1);
        setError(switchFailed ? "Couldn't switch cameras. The previous camera is back on." : null);
        setStage("live");
      } catch (error) {
        if (!cancelled) {
          stopStream();
          setError(error instanceof DOMException && error.name === "NotAllowedError"
            ? "Allow camera access in your browser settings, then try again."
            : "Couldn't open the camera. Check that it’s available, then try again.");
        }
      }
    }

    void openCamera();
    return () => {
      cancelled = true;
    };
  }, [stage, attempt, photoOnly]);

  function flipCamera() {
    if (stageRef.current !== "live") return;
    stageRef.current = "starting";
    clearHold();
    held.current = false;
    requestedFacing.current = activeFacing === "user" ? "environment" : "user";
    switchingCamera.current = true;
    stopStream();
    setError(null);
    setStage("starting");
  }

  useEffect(() => {
    if (!previewBlob) return;
    const url = URL.createObjectURL(previewBlob);
    let active = true;
    queueMicrotask(() => { if (active) setReviewUrl(url); });
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [previewBlob]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || stage !== "review" || mediaKind !== "video" || !reviewUrl) return;
    element.src = reviewUrl;
    void element.play().catch(() => undefined);
  }, [stage, mediaKind, reviewUrl]);

  useEffect(() => {
    if (stage !== "recording") return;
    const started = performance.now();
    const total = MAX_SECONDS * 1000;
    let frame = 0;
    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - started) / total);
      setProgress(elapsed);
      if (elapsed < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [stage]);

  function holdMedia(blob: Blob, kind: "photo" | "video") {
    blobRef.current = blob;
    setMediaKind(kind);
    const element = videoRef.current;
    if (element) element.srcObject = null;
    stopStream();
    setPreviewBlob(blob);
    onDraftChange?.({ blob, kind, lens: selected, caption });
    setProgress(0);
    setStage("review");
  }

  async function takePhoto() {
    const element = videoRef.current;
    if (!element || !element.videoWidth || stageRef.current !== "live") return;
    const maxWidth = 1600;
    const scale = Math.min(1, maxWidth / element.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(element.videoWidth * scale);
    canvas.height = Math.round(element.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(element, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob) {
      setError("That photo didn't take. Try again.");
      return;
    }
    holdMedia(blob, "photo");
  }

  function stopRecording() {
    if (limitRef.current) window.clearTimeout(limitRef.current);
    limitRef.current = null;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }

  function startRecording() {
    if (stageRef.current !== "live" || modeRef.current === "recording") return;
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === "undefined") {
      setError("This browser can't record video. Open the link in Safari or Chrome.");
      return;
    }
    const mime = ["video/mp4", "video/webm;codecs=vp9", "video/webm"].find((type) => MediaRecorder.isTypeSupported(type));
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        ...(mime ? { mimeType: mime } : {}),
        videoBitsPerSecond: 2_500_000,
      });
    } catch {
      setError("This browser can't record video. A tap still takes a photo.");
      return;
    }
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onstop = () => {
      modeRef.current = "idle";
      const blob = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
      if (!blob.size) {
        setError("That video didn't take. Try again.");
        setStage("live");
        return;
      }
      holdMedia(blob, "video");
    };
    recorderRef.current = recorder;
    try {
      recorder.start();
    } catch {
      recorderRef.current = null;
      setError("Couldn't start recording. Try again or take a photo.");
      return;
    }
    modeRef.current = "recording";
    stageRef.current = "recording";
    setStage("recording");
    setProgress(0);
    setError(null);
    limitRef.current = window.setTimeout(stopRecording, MAX_SECONDS * 1000);
  }

  function clearHold() {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  }

  function onShutterDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (stageRef.current !== "live") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current = true;
    clearHold();
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      if (!held.current || stageRef.current !== "live") return;
      startRecording();
    }, HOLD_MS);
  }

  function onShutterUp() {
    if (photoOnly) {
      if (stageRef.current === "live") void takePhoto();
      return;
    }
    const wasHolding = held.current;
    const stillWaiting = holdTimer.current !== null;
    held.current = false;
    clearHold();
    if (!wasHolding) return;
    if (modeRef.current === "recording") {
      stopRecording();
      return;
    }
    if (stillWaiting) void takePhoto();
  }

  function discard() {
    setPreviewBlob(null);
    setReviewUrl(null);
    setCaption("");
    onDraftChange?.(null);
    blobRef.current = null;
    setMediaKind(null);
    setError(null);
    setProgress(0);
    modeRef.current = "idle";
    setStage("starting");
  }

  async function send() {
    const blob = blobRef.current;
    if (!blob || !quest) return;
    const line = caption.trim().replace(/\s+/g, " ");
    if (quest.custom && !line) {
      setError("Add a caption.");
      return;
    }
    onSendingChange?.(true);
    setStage("sending");
    setError(null);
    const body = new FormData();
    body.set("guestId", guestId);
    body.set("questId", quest.id);
    if (quest.custom) body.set("prompt", line);
    const type = blob.type.split(";")[0] ?? "";
    const extension = type.includes("mp4") ? "mp4" : type.includes("webm") ? "webm" : "jpg";
    body.set("file", blob, `frame.${extension}`);
    try {
      const response = await fetch("/api/submissions", { method: "POST", body });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? "That didn't send. The wifi may be busy. Try again.");
        setStage("review");
        return;
      }
      const submission = (await response.json()) as Submission;
      setCaption("");
      onDraftChange?.(null);
      onSaved(submission);
    } catch {
      setError("That didn't send. The wifi may be busy. Try again.");
      setStage("review");
    } finally {
      onSendingChange?.(false);
    }
  }

  function choose(next: number) {
    const strip = scrollerRef.current;
    if (!strip) return;
    strip.scrollTo({
      left: next * LENS_WIDTH,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  function onStripScroll() {
    const strip = scrollerRef.current;
    if (!strip) return;
    const nearest = Math.round(strip.scrollLeft / LENS_WIDTH);
    selectedLensRef.current = lensIndex(nearest);
    setPosition(nearest);

    if (recenterTimer.current !== null) window.clearTimeout(recenterTimer.current);
    recenterTimer.current = window.setTimeout(() => {
      recenterTimer.current = null;
      const centered = CENTER_START + selectedLensRef.current;
      if (nearest !== centered) {
        strip.scrollLeft = centered * LENS_WIDTH;
        setPosition(centered);
      }
    }, 180);
  }

  const photoReview = reviewing && mediaKind === "photo" && reviewUrl;
  const sendDisabled = stage === "sending" || (quest.custom && !caption.trim());

  const cameraControls = (
    <div
      className={cn(
        "grid grid-cols-[1fr_auto_1fr] items-center px-4 pb-4",
        only ? "pt-2" : "pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/60 to-transparent pt-6",
      )}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="justify-self-start">
        {reviewing ? (
          <button
            type="button"
            className="pointer-events-auto flex size-11 items-center justify-center rounded-full bg-black/55 text-white"
            onClick={discard}
            disabled={stage === "sending"}
            aria-label="Discard and retake"
          >
            <X />
          </button>
        ) : onClose ? (
          <button
            type="button"
            className="pointer-events-auto flex size-11 items-center justify-center rounded-full bg-black/55 text-white"
            onClick={onClose}
            aria-label="Back"
          >
            <X />
          </button>
        ) : !only && !photoOnly && stage === "live" ? (
          <button
            type="button"
            className="pointer-events-auto flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-lg bg-black/70 px-2 text-[0.6875rem] font-semibold text-white"
            onClick={startRecording}
          >
            <Video aria-hidden="true" className="size-4" />
            Video
          </button>
        ) : null}
      </div>
      <button
        type="button"
        className={cn(
          "pointer-events-auto relative flex size-[76px] items-center justify-center rounded-full border-4 border-[#a1aa87] bg-[#F5F3EA] text-[#30392a] shadow-[0_4px_0_#626e51,0_7px_16px_#0008] transition-[transform,box-shadow] duration-150 ease-out select-none touch-none disabled:opacity-40 active:enabled:translate-y-0.5 active:enabled:shadow-[0_2px_0_#626e51] motion-reduce:transition-none",
          stage === "recording" && "border-primary/25 bg-primary text-primary-foreground shadow-none active:enabled:translate-y-0 active:enabled:shadow-none",
        )}
        disabled={stage === "starting" || stage === "sending" || (reviewing && sendDisabled)}
        aria-label={reviewing ? "Post to gallery" : stage === "recording" ? "Stop recording" : "Take photo"}
        onPointerDown={reviewing || photoOnly ? undefined : onShutterDown}
        onPointerUp={reviewing ? undefined : onShutterUp}
        onPointerCancel={reviewing ? undefined : onShutterUp}
        onContextMenu={(event) => event.preventDefault()}
        onClick={(event) => {
          if (reviewing) void send();
          else if (modeRef.current === "recording") stopRecording();
          else if (event.detail === 0) void takePhoto();
        }}
      >
        {stage === "recording" ? (
          <>
            <svg aria-hidden="true" viewBox="0 0 76 76" className="pointer-events-none absolute -inset-1 size-[76px] -rotate-90 text-[#dbe2c7]">
              <circle cx="38" cy="38" r="35.5" pathLength="1" fill="none" stroke="currentColor" strokeWidth="4"
                strokeDasharray="1" strokeDashoffset={progress} />
            </svg>
            <span className="size-7 rounded-md bg-white" />
          </>
        ) : null}
        {reviewing ? (
          <span data-capture-send className="flex flex-col items-center gap-0.5 text-xs font-semibold">
            <Send aria-hidden="true" className="size-5" />
            Post
          </span>
        ) : null}
      </button>
      {stage === "live" && canFlipCamera ? (
        <button
          type="button"
          className="pointer-events-auto grid size-11 place-items-center justify-self-end rounded-full bg-black/55 text-white"
          aria-label={activeFacing === "user" ? "Switch to rear camera" : "Switch to front camera"}
          onClick={flipCamera}
        >
          <SwitchCamera className="size-5" aria-hidden="true" />
        </button>
      ) : <span />}
    </div>
  );

  return (
    <div
      ref={captureRoot}
      className={cn("relative min-h-0 flex-1", only ? "bg-black text-white" : "bg-background text-foreground")}
      style={only ? undefined : { ...guestCardStage, paddingTop: 0 }}
    >
      <div className={cn(
        "overflow-hidden bg-black",
        only ? "absolute inset-0" : "relative",
      )} data-guest-camera-frame={only ? undefined : ""} style={only ? undefined : guestCardViewport}>
        <video
          ref={videoRef}
          data-capture-review={reviewing && mediaKind === "video" ? "" : undefined}
          poster={cameraPoster && stage === "starting" && !error ? "/illustrations/wedding-pavilion.jpg" : undefined}
          className={cn("absolute inset-0 size-full object-cover", reviewing && "object-contain", photoReview && "hidden")}
          autoPlay
          muted
          playsInline
          loop={reviewing}
          src={reviewing && reviewUrl && mediaKind === "video" ? reviewUrl : undefined}
        />
        {photoReview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img data-capture-review className="absolute inset-0 size-full object-contain" src={reviewUrl} alt="" />
        ) : null}
        <div
          className="absolute inset-0 z-[1] touch-pan-y"
          onPointerDown={(event) => {
            if (only || reviewing || stage === "recording") return;
            swipeRef.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerUp={(event) => {
            const start = swipeRef.current;
            swipeRef.current = null;
            if (!start || only || reviewing || stage === "recording") return;
            const dx = event.clientX - start.x;
            const dy = event.clientY - start.y;
            if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
            choose(position + (dx < 0 ? 1 : -1));
          }}
        />
        {!only && (!reviewing || !quest.custom) ? (
          <p
            data-capture-prompt
            className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/90 via-black/65 to-transparent px-3 pt-2 pb-5 text-center text-[1.65rem] leading-none text-white [text-shadow:0_1px_3px_#000]"
            style={captionFont.style}
          >
            {quest.custom ? "Add your own caption" : quest.prompt}
          </p>
        ) : null}
        {stage === "recording" ? (
          <p role="status" className="pointer-events-none absolute inset-x-0 bottom-25 z-10 mx-auto w-fit rounded-full bg-black/75 px-3 py-1 text-xs font-medium text-white">
            Recording
          </p>
        ) : null}
        {!only && stage === "starting" && !error ? (
          <div role="status" className="pointer-events-none absolute inset-0 z-10 grid place-items-center text-white">
            <span className="flex items-center gap-2 rounded-full bg-black/65 px-4 py-2 text-sm">
              <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />
              Opening camera…
            </span>
          </div>
        ) : null}
        {!only && stage === "starting" && error ? (
          <div className="absolute inset-x-4 top-1/2 z-10 -translate-y-1/2 text-center text-sm text-white">
            <p role="alert">{error}</p>
            <button type="button" className="mt-1 min-h-11 rounded-full bg-white px-4 text-black" onClick={() => setAttempt((value) => value + 1)}>
              Try again
            </button>
          </div>
        ) : null}
        {only ? null : cameraControls}
      </div>
      <div className={cn(
        only
          ? "absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black via-black/70 to-transparent pt-16"
          : "w-full shrink-0 pt-2",
      )}>
        {stage === "sending" ? <p role="status" className="pb-2 text-center text-sm">Posting…</p> : null}
        {error && (only || stage !== "starting") ? <p role="alert" className={cn("px-6 pb-2 text-center text-sm", only ? "text-red-200" : "text-destructive")}>{error}</p> : null}
        {only && stage === "starting" && error ? (
          <div className="flex justify-center pb-3">
            <button type="button" className="text-sm underline" onClick={() => setAttempt((value) => value + 1)}>
              Try again
            </button>
          </div>
        ) : null}
        {reviewing ? (
          <div className="px-5 pb-3">
            {quest.custom ? (
              <label className="block text-sm font-medium">
                Caption
                <input
                  data-capture-caption
                  value={caption}
                  onChange={(event) => {
                    const value = event.target.value;
                    setCaption(value);
                    if (blobRef.current && mediaKind) {
                      onDraftChange?.({ blob: blobRef.current, kind: mediaKind, lens: selected, caption: value });
                    }
                  }}
                  maxLength={80}
                  required
                  placeholder="Add a caption"
                  className="mt-1 min-h-11 w-full rounded-md border border-primary/35 bg-card px-3 text-base font-normal text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary"
                />
              </label>
            ) : only ? (
              <p className="text-center text-base">{quest.prompt}</p>
            ) : null}
          </div>
        ) : (
          <>
            {only ? <p className="px-8 pb-1 text-center text-base font-medium">{quest.prompt}</p> : null}
            {only && photoOnly ? (
              <p className="px-8 pb-1 text-center text-xs text-white/70">Tap when you’re ready.</p>
            ) : null}
            {only ? null : (
            <div
              ref={scrollerRef}
              onScroll={onStripScroll}
              onKeyDown={(event) => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                event.preventDefault();
                choose(position + (event.key === "ArrowRight" ? 1 : -1));
              }}
              role="group"
              aria-label="Capture filters"
              tabIndex={0}
              className="flex snap-x snap-mandatory items-center overflow-x-auto [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <div className="w-[max(0px,calc(50%-36px))] shrink-0" />
              {LOOPED_LENSES.map((lens, index) => {
                const active = index === position;
                const offset = index - position;
                const accessible = offset >= -Math.floor((LENSES.length - 1) / 2) && offset <= Math.floor(LENSES.length / 2);
                return (
                  <button
                    key={index}
                    type="button"
                    className="relative flex size-[72px] shrink-0 snap-center items-center justify-center"
                    aria-label={lens.custom ? "Your own caption" : lens.prompt}
                    aria-current={active ? "true" : undefined}
                    aria-hidden={!accessible || undefined}
                    tabIndex={-1}
                    onClick={() => choose(index)}
                  >
                    <span
                      className={cn(
                        "relative block size-14 overflow-hidden rounded-full bg-[#F5F3EA] transition-transform",
                        active ? "scale-110 ring-2 ring-primary/60" : "opacity-80",
                      )}
                    >
                      {QUEST_ART[lens.id] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="absolute inset-[18%] size-[64%] object-contain" src={QUEST_ART[lens.id]} alt="" />
                      ) : null}
                    </span>
                    {doneIds.includes(lens.id) ? (
                      <span className="absolute bottom-0.5 size-1.5 rounded-full bg-primary" />
                    ) : null}
                  </button>
                );
              })}
              <div className="w-[max(0px,calc(50%-36px))] shrink-0" />
            </div>
            )}
          </>
        )}
        {only ? cameraControls : null}
      </div>
    </div>
  );
}
