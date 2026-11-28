"use client";

import { useEffect, useRef, useState, ViewTransition } from "react";
import type { Quest } from "@/content/event";

type Stage = "starting" | "live" | "recording" | "review" | "sending";

export function CaptureView({
  quest,
  guestId,
  transitionName,
  onClose,
  onSaved,
  facing = "environment",
  prompt,
}: {
  quest: Quest;
  guestId: string;
  transitionName: string;
  onClose: () => void;
  onSaved: () => void;
  facing?: "user" | "environment";
  prompt?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const limitRef = useRef<number | null>(null);
  const blobRef = useRef<Blob | null>(null);
  const [stage, setStage] = useState<Stage>("starting");
  const [error, setError] = useState<string | null>(null);
  const [reviewUrl, setReviewUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  function stopStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  useEffect(() => {
    return () => {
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
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.src = "";
          video.srcObject = stream;
          await video.play();
        }
        setStage("live");
      } catch {
        if (!cancelled) {
          setError("Allow the camera, then try again. If you're in WhatsApp or Instagram, open the link in Safari or Chrome.");
        }
      }
    }

    void openCamera();
    return () => {
      cancelled = true;
    };
  }, [stage, facing]);

  useEffect(() => {
    return () => {
      if (reviewUrl) URL.revokeObjectURL(reviewUrl);
    };
  }, [reviewUrl]);

  useEffect(() => {
    if (stage !== "recording" || !quest.seconds) return;
    const started = performance.now();
    const total = quest.seconds * 1000;
    let frame = 0;
    const tick = (now: number) => {
      setProgress(Math.min(1, (now - started) / total));
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [stage, quest.seconds]);

  function hold(blob: Blob) {
    blobRef.current = blob;
    const video = videoRef.current;
    if (video) video.srcObject = null;
    stopStream();
    setReviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(blob);
    });
    setStage("review");
    setProgress(0);
  }

  async function takePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const maxWidth = 1600;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.82);
    });
    if (!blob) {
      setError("That photo didn't take. Try again.");
      return;
    }
    hold(blob);
  }

  function stopRecording() {
    if (limitRef.current) window.clearTimeout(limitRef.current);
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  function startRecording() {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === "undefined") {
      setError("This browser can't record video. Open the link in Safari or Chrome.");
      return;
    }
    const mime = ["video/mp4", "video/webm;codecs=vp9", "video/webm"].find((type) =>
      MediaRecorder.isTypeSupported(type),
    );
    const recorder = new MediaRecorder(stream, {
      ...(mime ? { mimeType: mime } : {}),
      videoBitsPerSecond: 2_500_000,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
      hold(blob);
    };
    recorderRef.current = recorder;
    recorder.start();
    setStage("recording");
    setProgress(0);
    limitRef.current = window.setTimeout(stopRecording, (quest.seconds ?? 6) * 1000);
  }

  function onShutter() {
    setError(null);
    if (quest.kind === "photo") {
      void takePhoto();
      return;
    }
    if (stage === "recording") {
      stopRecording();
      return;
    }
    startRecording();
  }

  async function keep() {
    const blob = blobRef.current;
    if (!blob) return;
    setStage("sending");
    setError(null);
    const body = new FormData();
    body.set("guestId", guestId);
    body.set("questId", quest.id);
    if (prompt) body.set("prompt", prompt);
    const extension = blob.type.includes("mp4") ? "mp4" : blob.type.includes("webm") ? "webm" : "jpg";
    body.set("file", blob, `frame.${extension}`);
    try {
      const response = await fetch("/api/submissions", { method: "POST", body });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? "That didn't send. The wifi may be busy. Try again.");
        setStage("review");
        return;
      }
      onSaved();
    } catch {
      setError("That didn't send. The wifi may be busy. Try again.");
      setStage("review");
    }
  }

  function retake() {
    setReviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    blobRef.current = null;
    setError(null);
    setProgress(0);
    setStage("starting");
  }

  const shutterDisabled = stage === "starting" || stage === "sending";

  return (
    <section className="sheet capture">
      <p key={quest.id} className="prompt">
        {prompt || quest.prompt}
      </p>
      {stage === "review" || stage === "sending" ? null : (
        <p className="quiet">
          {quest.kind === "photo"
            ? "Tap the button when you're ready."
            : stage === "recording"
              ? "Tap again to stop, or let it finish."
              : `Tap once. It records for ${quest.seconds} seconds.`}
        </p>
      )}
      <ViewTransition name={transitionName}>
      <div className="viewfinder">
        {reviewUrl && quest.kind === "photo" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={reviewUrl} alt="" />
        ) : (
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            loop={stage === "review"}
            src={stage === "review" && reviewUrl ? reviewUrl : undefined}
          />
        )}
        {stage === "recording" ? (
          <span className="meter" style={{ transform: `scaleX(${Math.max(0, 1 - progress)})` }} />
        ) : null}
      </div>
      </ViewTransition>
      {error ? <p className="quiet">{error}</p> : null}
      {stage === "review" || (stage === "sending" && reviewUrl) ? (
        <div className="review-actions">
          <button type="button" className="text-action" onClick={retake} disabled={stage === "sending"}>
            Retake
          </button>
          <button type="button" className="text-action" onClick={() => void keep()} disabled={stage === "sending"}>
            {stage === "sending" ? "Saving" : "Keep it"}
          </button>
        </div>
      ) : (
        <div className="shutter-row">
          <button
            type="button"
            className={stage === "recording" ? "shutter shutter--recording" : "shutter"}
            onClick={onShutter}
            disabled={shutterDisabled}
            aria-label={
              quest.kind === "video" ? (stage === "recording" ? "Stop" : "Record") : "Take photo"
            }
          />
        </div>
      )}
      {stage !== "recording" && stage !== "sending" ? (
        <button type="button" className="text-action" onClick={onClose}>
          Back
        </button>
      ) : null}
    </section>
  );
}
