"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Send, SwitchCamera, X } from "lucide-react";
import { type Quest } from "@/content/event";
import { captionFont } from "@/lib/caption-font";
import { gsap, motionAllowed, useGSAP } from "@/lib/guest-motion";
import type { Submission } from "@/lib/types";
import { cn } from "@/lib/utils";

const HOLD_MS = 280;
const MAX_SECONDS = 8;

type Stage = "starting" | "live" | "recording" | "review" | "sending";

export function CaptureStage({
  onSaved,
  onCaptured,
  facing = "environment",
  quest,
  photoOnly = false,
  onClose,
  onSendingChange,
}: {
  onCaptured?: (blob: Blob, kind: "photo" | "video") => void;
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
  const [retaking, setRetaking] = useState(false);
  const [canFlipCamera, setCanFlipCamera] = useState(false);
  const [activeFacing, setActiveFacing] = useState(facing);

  const videoQuest = quest.kind === "video";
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
    if (onCaptured) {
      onCaptured(blob, kind);
      return;
    }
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
    if (activeFacing === "user") {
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
    setRetaking(true);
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
    body.set("questId", quest.id);
    if (quest.custom) body.set("prompt", line);
    const type = blob.type.split(";")[0] ?? "";
    const extension = type.includes("mp4") ? "mp4" : type.includes("webm") ? "webm" : "jpg";
    body.set("file", blob, `frame.${extension}`);
    try {
      const response = await fetch("/api/submissions", { method: "POST", body });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? "Couldn’t post. Your capture is still here. Try again.");
        setStage("review");
        return;
      }
      const submission = (await response.json()) as Submission;
      setCaption("");
      onSaved(submission);
    } catch {
      setError("Couldn’t post. Your capture is still here. Try again.");
      setStage("review");
    } finally {
      onSendingChange?.(false);
    }
  }

  const photoReview = reviewing && mediaKind === "photo" && reviewUrl;
  const sendDisabled = stage === "sending" || (quest.custom && !caption.trim());

  const cameraControls = (
    <div
      className="pointer-events-none relative mx-auto grid w-full max-w-md grid-cols-[1fr_auto_1fr] items-center px-4 pt-2"
      onPointerDown={(event) => event.stopPropagation()}
    >
      {!onCaptured && !photoOnly && (!reviewing || !quest.custom) ? (
        <p
          data-capture-prompt
          className="pointer-events-none absolute inset-x-0 bottom-[calc(100%+var(--capture-height,100dvh)*0.1)] z-10 bg-linear-to-b from-transparent via-black/55 to-transparent px-3 py-5 text-center text-[1.65rem] leading-none text-white [text-shadow:0_1px_3px_#000]"
          style={captionFont.style}
        >
          {quest.custom ? "Add your own caption" : quest.prompt}
        </p>
      ) : null}
      <div className="justify-self-start">
        {reviewing ? (
          <button
            type="button"
            className="pointer-events-auto flex size-11 items-center justify-center ticket-action ticket-action--icon"
            onClick={discard}
            disabled={stage === "sending"}
            aria-label="Retake"
          >
            <X />
          </button>
        ) : (
          <button
            type="button"
            className="pointer-events-auto flex size-11 items-center justify-center ticket-action ticket-action--icon"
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
          "pointer-events-auto relative flex size-[76px] items-center justify-center rounded-full border-4 border-[var(--wedding-gold)] bg-[var(--wedding-cream)] text-[var(--wedding-ink)] shadow-[0_4px_0_#a96239,0_7px_16px_#0008] transition-[transform,box-shadow] duration-150 ease-out select-none touch-none disabled:opacity-40 active:enabled:translate-y-0.5 active:enabled:shadow-[0_2px_0_#a96239] motion-reduce:transition-none",
          stage === "recording" && "border-[var(--wedding-hibiscus)] bg-[var(--wedding-maroon)] text-white shadow-none active:enabled:translate-y-0 active:enabled:shadow-none",
          reviewing && "ticket-action ticket-action--primary",
        )}
        disabled={stage === "starting" || stage === "sending" || (reviewing && sendDisabled)}
        aria-label={reviewing ? (photoOnly ? "Use selfie" : "Post to Wall") : stage === "recording" ? "Stop recording" : videoQuest ? "Record video" : "Take photo"}
        onPointerDown={reviewing || photoOnly || videoQuest ? undefined : onShutterDown}
        onPointerUp={reviewing || videoQuest ? undefined : onShutterUp}
        onPointerCancel={reviewing || videoQuest ? undefined : onShutterUp}
        onContextMenu={(event) => event.preventDefault()}
        onClick={(event) => {
          if (reviewing) void send();
          else if (modeRef.current === "recording") stopRecording();
          else if (videoQuest) startRecording();
          else if (event.detail === 0) void takePhoto();
        }}
      >
        {videoQuest && stage === "live" ? <span className="text-xs font-semibold">Record</span> : null}
        {stage === "recording" ? (
          <>
            <svg aria-hidden="true" viewBox="0 0 76 76" className="pointer-events-none absolute -inset-1 size-[76px] -rotate-90 text-[var(--wedding-hibiscus)]">
              <circle cx="38" cy="38" r="35.5" pathLength="1" fill="none" stroke="currentColor" strokeWidth="4"
                strokeDasharray="1" strokeDashoffset={progress} />
            </svg>
            <span className="size-7 rounded-md bg-white" />
          </>
        ) : null}
        {reviewing ? (
          <span data-capture-send className="flex flex-col items-center gap-0.5 text-xs font-semibold">
            <Send aria-hidden="true" className="size-5" />
            {photoOnly ? "Use selfie" : "Post to Wall"}
          </span>
        ) : null}
      </button>
      {stage === "live" && canFlipCamera ? (
        <button
          type="button"
          className="pointer-events-auto grid size-11 place-items-center justify-self-end ticket-action ticket-action--icon"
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
      className="festive-camera relative min-h-0 flex-1 overflow-hidden text-white"
    >
      <div className="absolute inset-0 overflow-hidden">
        <video
          ref={videoRef}
          data-capture-review={reviewing && mediaKind === "video" ? "" : undefined}
          className={cn(
            "absolute inset-0 size-full object-cover",
            reviewing && "object-contain",
            photoReview && "hidden",
            !reviewing && activeFacing === "user" && "-scale-x-100",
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
        {stage === "recording" ? (
          <p role="status" className="pointer-events-none absolute inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-10 mx-auto w-fit rounded-full bg-black/75 px-3 py-1 text-xs font-medium text-white">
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
            <button type="button" className="pointer-events-auto mt-1 min-h-11 ticket-action ticket-action--primary px-4" onClick={() => setAttempt((value) => value + 1)}>
              Try again
            </button>
          </div>
        ) : null}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#28090f]/95 via-[#28090f]/65 to-transparent pt-8 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {retaking && stage === "live" && !error ? <p role="status" className="pb-2 text-center text-sm">Thalaruthu, Ramankutty!</p> : null}
        {stage === "sending" ? <p role="status" className="pb-2 text-center text-sm">Posting…</p> : null}
        {error && (photoOnly || stage !== "starting") ? <p role="alert" className="px-6 pb-2 text-center text-sm text-red-200">{error}</p> : null}
        {photoOnly && stage === "starting" && error ? (
          <div className="flex justify-center pb-3">
            <button type="button" className="pointer-events-auto ticket-action px-4 text-sm" onClick={() => setAttempt((value) => value + 1)}>
              Try again
            </button>
          </div>
        ) : null}
        {reviewing ? (
          <div className="mx-auto w-full max-w-md px-5 pb-3">
            {quest.custom ? (
              <label className="festive-panel block rounded-lg px-3 py-2 text-sm font-medium">
                Caption
                <input
                  data-capture-caption
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                  maxLength={80}
                  required
                  placeholder="Sadhya scene, take one."
                  aria-describedby="capture-caption-suggestion"
                  className="pointer-events-auto mt-1 min-h-11 w-full rounded-md border border-primary/35 bg-card px-3 text-base font-normal text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary"
                />
                <span id="capture-caption-suggestion" className="mt-1 block text-xs font-normal text-muted-foreground">
                  For a sadhya photo, try “Athenthaada ninakku choru vendaathathu?”
                </span>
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
        {cameraControls}
      </div>
    </div>
  );
}
