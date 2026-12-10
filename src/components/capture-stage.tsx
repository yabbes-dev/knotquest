"use client";

import { useEffect, useRef, useState } from "react";
import { FlipHorizontal2, LoaderCircle, Send, SwitchCamera, X } from "lucide-react";
import { type Quest } from "@/content/event";
import { captionFont } from "@/lib/caption-font";
import { guestCardStage, guestCardViewport } from "@/lib/guest-card-layout";
import { gsap, motionAllowed, useGSAP } from "@/lib/guest-motion";
import type { Submission } from "@/lib/types";
import { cn } from "@/lib/utils";

const HOLD_MS = 280;
const MAX_SECONDS = 8;

type Stage = "starting" | "live" | "recording" | "review" | "sending";

export function CaptureStage({
  guestId,
  onSaved,
  facing = "environment",
  quest,
  photoOnly = false,
  onClose,
  onSendingChange,
}: {
  guestId: string;
  onSaved: (submission: Submission) => void;
  facing?: "user" | "environment";
  quest: Quest;
  photoOnly?: boolean;
  onClose: () => void;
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
  const blobRef = useRef<Blob | null>(null);
  const held = useRef(false);
  const modeRef = useRef<"idle" | "recording">("idle");
  const stageRef = useRef<Stage>("starting");
  const [stage, setStage] = useState<Stage>("starting");
  const [error, setError] = useState<string | null>(null);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [reviewUrl, setReviewUrl] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<"photo" | "video" | null>(null);
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [canFlipCamera, setCanFlipCamera] = useState(false);
  const [activeFacing, setActiveFacing] = useState(facing);
  const [flipSelfie, setFlipSelfie] = useState(true);
  const [flippingPhoto, setFlippingPhoto] = useState(false);

  const reviewing = stage === "review" || stage === "sending";

  useGSAP(() => {
    if (photoOnly || !reviewing || !reviewUrl || !window.matchMedia(motionAllowed).matches) return;
    const captionInput = captureRoot.current?.querySelector("[data-capture-caption]");
    const timeline = gsap.timeline({ defaults: { ease: "power2.out" } });
    timeline
      .fromTo("[data-capture-review]", { opacity: 0.55 }, { opacity: 1, duration: 0.24 })
      .fromTo("[data-capture-send]", { scale: 0.78 }, { scale: 1, duration: 0.24 }, 0);
    if (captionInput) timeline.fromTo(captionInput, { opacity: 0.5 }, { opacity: 1, duration: 0.2 }, 0.06);
  }, { scope: captureRoot, dependencies: [reviewing, reviewUrl, photoOnly], revertOnUpdate: true });

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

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
    if (activeFacing === "user" && flipSelfie) {
      context.setTransform(-1, 0, 0, 1, canvas.width, 0);
    }
    context.drawImage(element, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob) {
      setError("That photo didn't take. Try again.");
      return;
    }
    holdMedia(blob, "photo");
  }

  async function flipPhoto() {
    if (!reviewUrl || flippingPhoto) return;
    setFlippingPhoto(true);
    setError(null);
    try {
      const image = new Image();
      image.src = reviewUrl;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error();
      context.setTransform(-1, 0, 0, 1, canvas.width, 0);
      context.drawImage(image, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (!blob) throw new Error();
      blobRef.current = blob;
      setPreviewBlob(blob);
    } catch {
      setError("Couldn't flip the photo. Try again.");
    } finally {
      setFlippingPhoto(false);
    }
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
    blobRef.current = null;
    setMediaKind(null);
    setError(null);
    setProgress(0);
    modeRef.current = "idle";
    setStage("starting");
  }

  async function send() {
    const blob = blobRef.current;
    if (!blob) return;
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
      onSaved(submission);
    } catch {
      setError("That didn't send. The wifi may be busy. Try again.");
      setStage("review");
    } finally {
      onSendingChange?.(false);
    }
  }

  const photoReview = reviewing && mediaKind === "photo" && reviewUrl;
  const sendDisabled = stage === "sending" || flippingPhoto || (quest.custom && !caption.trim());

  const cameraControls = (
    <div
      className={cn(
        "grid grid-cols-[1fr_auto_1fr] items-center px-4 pb-4",
        photoOnly ? "pt-2" : "pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/60 to-transparent pt-6",
      )}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="justify-self-start">
        {reviewing ? (
          <button
            type="button"
            className="pointer-events-auto flex size-11 items-center justify-center rounded-full bg-black/55 text-white"
            onClick={discard}
            disabled={stage === "sending" || flippingPhoto}
            aria-label="Discard and retake"
          >
            <X />
          </button>
        ) : (
          <button
            type="button"
            className="pointer-events-auto flex size-11 items-center justify-center rounded-full bg-black/55 text-white"
            onClick={onClose}
            aria-label="Close camera"
          >
            <X />
          </button>
        )}
      </div>
      <button
        type="button"
        className={cn(
          "pointer-events-auto relative flex size-[76px] items-center justify-center rounded-full border-4 border-[#a1aa87] bg-[#F5F3EA] text-[#30392a] shadow-[0_4px_0_#626e51,0_7px_16px_#0008] transition-[transform,box-shadow] duration-150 ease-out select-none touch-none disabled:opacity-40 active:enabled:translate-y-0.5 active:enabled:shadow-[0_2px_0_#626e51] motion-reduce:transition-none",
          stage === "recording" && "border-primary/25 bg-primary text-primary-foreground shadow-none active:enabled:translate-y-0 active:enabled:shadow-none",
        )}
        disabled={stage === "starting" || stage === "sending" || (reviewing && sendDisabled)}
        aria-label={reviewing ? "Post to Wall" : stage === "recording" ? "Stop recording" : "Take photo"}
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
      {photoReview && activeFacing === "user" ? (
        <button
          type="button"
          className="pointer-events-auto grid size-11 place-items-center justify-self-end rounded-full bg-black/55 text-white disabled:opacity-50"
          aria-label="Flip photo horizontally"
          title="Flip photo"
          disabled={stage === "sending" || flippingPhoto}
          onClick={() => void flipPhoto()}
        >
          <FlipHorizontal2 aria-hidden="true" className="size-5" />
        </button>
      ) : stage === "live" && (canFlipCamera || activeFacing === "user") ? (
        <div className="flex flex-col gap-2 justify-self-end">
          {activeFacing === "user" && (
            <button
              type="button"
              className="pointer-events-auto grid size-11 place-items-center rounded-full bg-black/55 text-white"
              aria-label="Flip selfie preview horizontally"
              aria-pressed={flipSelfie}
              title="Flip selfie preview"
              onClick={() => setFlipSelfie(!flipSelfie)}
            >
              <FlipHorizontal2 aria-hidden="true" className="size-5" />
            </button>
          )}
          {canFlipCamera && (
            <button
              type="button"
              className="pointer-events-auto grid size-11 place-items-center justify-self-end rounded-full bg-black/55 text-white"
              aria-label={activeFacing === "user" ? "Switch to rear camera" : "Switch to front camera"}
              onClick={flipCamera}
            >
              <SwitchCamera className="size-5" aria-hidden="true" />
            </button>
          )}
        </div>
      ) : <span />}
    </div>
  );

  return (
    <div
      ref={captureRoot}
      className={cn("relative min-h-0 flex-1", photoOnly ? "bg-black text-white" : "bg-background text-foreground")}
      style={photoOnly ? undefined : {
        ...guestCardStage,
        gridTemplateRows: "minmax(0, 1fr) auto",
        paddingTop: "max(1rem, env(safe-area-inset-top))",
        paddingBottom: "1rem",
      }}
    >
      <div className={cn(
        "overflow-hidden bg-black",
        photoOnly ? "absolute inset-0" : "relative",
      )} data-guest-camera-frame={photoOnly ? undefined : ""} style={photoOnly ? undefined : {
        ...guestCardViewport,
        placeSelf: "start center",
      }}>
        <video
          ref={videoRef}
          data-capture-review={reviewing && mediaKind === "video" ? "" : undefined}
          className={cn(
            "absolute inset-0 size-full object-cover",
            reviewing && "object-contain",
            photoReview && "hidden",
            stage === "live" && activeFacing === "user" && flipSelfie && "-scale-x-100",
          )}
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
        {!photoOnly && (!reviewing || !quest.custom) ? (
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
        {!photoOnly && stage === "starting" && !error ? (
          <div role="status" className="pointer-events-none absolute inset-0 z-10 grid place-items-center text-white">
            <span className="flex items-center gap-2 rounded-full bg-black/65 px-4 py-2 text-sm">
              <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />
              Opening camera…
            </span>
          </div>
        ) : null}
        {!photoOnly && stage === "starting" && error ? (
          <div className="absolute inset-x-4 top-1/2 z-10 -translate-y-1/2 text-center text-sm text-white">
            <p role="alert">{error}</p>
            <button type="button" className="mt-1 min-h-11 rounded-full bg-white px-4 text-black" onClick={() => setAttempt((value) => value + 1)}>
              Try again
            </button>
          </div>
        ) : null}
        {photoOnly ? null : cameraControls}
      </div>
      <div className={cn(
        photoOnly
          ? "absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black via-black/70 to-transparent pt-16"
          : "w-full shrink-0 pt-2",
      )}>
        {stage === "sending" ? <p role="status" className="pb-2 text-center text-sm">Posting…</p> : null}
        {error && (photoOnly || stage !== "starting") ? <p role="alert" className={cn("px-6 pb-2 text-center text-sm", photoOnly ? "text-red-200" : "text-destructive")}>{error}</p> : null}
        {photoOnly && stage === "starting" && error ? (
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
                  onChange={(event) => setCaption(event.target.value)}
                  maxLength={80}
                  required
                  placeholder="Add a caption"
                  className="mt-1 min-h-11 w-full rounded-md border border-primary/35 bg-card px-3 text-base font-normal text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary"
                />
              </label>
            ) : photoOnly ? (
              <p className="text-center text-base">{quest.prompt}</p>
            ) : null}
          </div>
        ) : (
          <>
            {photoOnly ? <p className="px-8 pb-1 text-center text-base font-medium">{quest.prompt}</p> : null}
          </>
        )}
        {photoOnly ? cameraControls : null}
      </div>
    </div>
  );
}
