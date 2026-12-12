"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Camera, Send } from "lucide-react";
import { GuestChallenge, challengeSiteKey } from "@/components/guest-challenge";
import { CaptureStage } from "@/components/capture-stage";
import { EventHome } from "@/components/event-home";
import { GuestQuests } from "@/components/guest-quests";
import { GuestGallery } from "@/components/guest-gallery";
import { GuestNav, type GuestTab } from "@/components/guest-nav";
import { GuestProfile } from "@/components/guest-profile";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QUESTS, SELFIE, SNAP, type Quest } from "@/content/event";
import { gsap, motionAllowed, useGSAP } from "@/lib/guest-motion";
import { cn } from "@/lib/utils";
import type { EveningState, GuestSession, Submission } from "@/lib/types";
import "@/app/guest-transitions.css";
import "./quest-album.css";

const TAB_ORDER = ["welcome", "quest", "snap", "wall"] as const;
const WELCOME_STORAGE_KEY = "knotquest:welcome-seen";

export function GuestApp() {
  const [booting, setBooting] = useState(true);
  const [guest, setGuest] = useState<GuestSession | null>(null);
  const [state, setState] = useState<EveningState | null>(null);
  const [pending, setPending] = useState<"quest" | "camera" | "snap" | Quest | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [returning, setReturning] = useState(false);
  const [nameError, setNameError] = useState("");
  useEffect(() => {
    if (pending) dialog.current?.showModal();
  }, [pending]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [challengeToken, setChallengeToken] = useState("");
  const [challengeAttempt, setChallengeAttempt] = useState(0);
  const [savingName, setSavingName] = useState(false);
  const [tab, setTab] = useState<GuestTab | "welcome">("welcome");

  const [camera, setCamera] = useState<Quest | null>(null);
  const [snap, setSnap] = useState<{ blob: Blob; kind: "photo" | "video"; url: string } | null>(null);
  const [snapError, setSnapError] = useState("");
  useEffect(() => {
    return () => { if (snap) URL.revokeObjectURL(snap.url); };
  }, [snap]);
  const [posting, setPosting] = useState(false);
  const [postedId, setPostedId] = useState<string | null>(null);
  const guestScroll = useRef<HTMLDivElement>(null);
  const tabTransition = useRef<ViewTransition | null>(null);
  const tabRequest = useRef(0);

  function changeTab(next: GuestTab) {
    if (next === "quest" && !guest) {
      setPending("quest");
      return;
    }
    if (posting) return;
    const request = ++tabRequest.current;
    tabTransition.current?.skipTransition();
    if (next === tab) return;

    function updateTab() {
      if (request !== tabRequest.current) return;
      if (tab === "wall") {
        setPostedId(null);
      }
      setTab(next);
    }

    if (typeof document.startViewTransition !== "function" || !window.matchMedia(motionAllowed).matches) {
      updateTab();
      return;
    }

    const root = document.documentElement;
    root.dataset.guestTransition = TAB_ORDER.indexOf(next) > TAB_ORDER.indexOf(tab) ? "forward" : "back";

    const transition = document.startViewTransition(() => flushSync(updateTab));
    tabTransition.current = transition;
    function finish() {
      if (tabTransition.current !== transition) return;
      tabTransition.current = null;
      delete root.dataset.guestTransition;
    }
    void transition.ready.catch(() => undefined);
    void transition.finished.then(finish, finish);
  }

  useLayoutEffect(() => {
    if (guestScroll.current) guestScroll.current.scrollTop = 0;
  }, [tab, camera]);

  const guestShell = useRef<HTMLElement>(null);

  useGSAP(() => {
    if (tabTransition.current || !window.matchMedia(motionAllowed).matches) return;
    const media = guestShell.current?.querySelector("[data-guest-tab-panel]");
    if (!media) return;
    gsap.fromTo(
      media,
      { opacity: 0.65 },
      { opacity: 1, duration: 0.22, ease: "power2.out" },
    );
  }, { scope: guestShell, dependencies: [tab], revertOnUpdate: true });

  useEffect(() => {
    const viewport = window.visualViewport;
    const shell = guestShell.current;
    if ((tab === "wall" && !camera) || !viewport || !shell) return;
    function resize() {
      if (viewport && shell && viewport.scale === 1) {
        shell.style.setProperty("--capture-height", `${viewport.height}px`);
      }
    }
    resize();
    viewport.addEventListener("resize", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      shell.style.removeProperty("--capture-height");
    };
  }, [tab, camera]);

  const load = useCallback(async () => {
    const response = await fetch("/api/state", { cache: "no-store" });
    if (!response.ok) throw new Error("offline");
    const next = (await response.json()) as EveningState;
    setState(next);
    setError(null);
    return next;
  }, []);

  useEffect(() => {
    let stop = false;
    async function restore() {
      try {
        if (window.localStorage.getItem(WELCOME_STORAGE_KEY) === "true") setTab("quest");
      } catch {
        // The welcome screen still works when storage is disabled.
      }
      try {
        const response = await fetch("/api/guests", { cache: "no-store" });
        if (response.ok && !stop) {
          const saved = await response.json() as GuestSession;
          if (stop) return;
          setGuest(saved);
          setName(saved.name);
        }
        if (!stop) await load();
      } catch {
        if (!stop) setError("Couldn’t load the album. Try again.");
      } finally {
        if (!stop) setBooting(false);
      }
    }
    void restore();
    return () => {
      stop = true;
    };
  }, [load]);

  useEffect(() => {
    if (booting) return;
    const timer = window.setInterval(() => {
      load().catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [booting, load]);

  const mine = useMemo(() => {
    const map = new Map<string, Submission>();
    if (!guest || !state) return map;
    for (const submission of state.submissions) {
      if (submission.guestId === guest.id) map.set(submission.questId, submission);
    }
    return map;
  }, [guest, state]);

  const selfie = mine.get(SELFIE.id) ?? null;
  function showPostedSubmission(submission: Submission) {
    setState((current) => current && {
      ...current,
      submissions: [...current.submissions.filter((item) => item.id !== submission.id), submission],
    });
  }

  async function enterName(event: React.FormEvent) {
    event.preventDefault();
    if (savingName) return;
    setSavingName(true);
    setNameError("");
    try {
      const response = await fetch("/api/guests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, returning, challengeToken }),
      });
      const result = await response.json();
      if (!response.ok) {
        setNameError(result.error ?? "Couldn’t save your name. Try again.");
        return;
      }
      setGuest(result);
      setName(result.name);
      if (pending === "quest") setTab("quest");
      else if (pending && typeof pending === "object") setCamera(pending);
      else if (pending === "snap") setCamera(SNAP);
      else setCamera(QUESTS.find((quest) => quest.custom) ?? null);
      setPending(null);
      void load().catch(() => undefined);
    } catch {
      setNameError("Couldn’t reach the album. Try again.");
    } finally {
      setChallengeToken("");
      setChallengeAttempt((value) => value + 1);
      setSavingName(false);
    }
  }

  async function forgetGuest() {
    try {
      const response = await fetch("/api/guests", { method: "DELETE" });
      if (!response.ok) throw new Error();
      setGuest(null);
      setSnap(null);
      setSnapError("");
      setName("");
      setPostedId(null);
      setTab("quest");
    } catch {
      setError("Couldn’t forget this device. Try again.");
    }
  }

  if (!state) {
    return (
      <main className="festive-stage flex min-h-dvh flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-6">
        <Card className="festive-panel m-auto w-full max-w-sm rounded-none ring-0">
          <CardHeader>
            <CardTitle className="festive-heading text-2xl">Aavarté</CardTitle>
            <CardDescription>{error ?? "Loading the wedding album…"}</CardDescription>
          </CardHeader>
        </Card>
      </main>
    );
  }

  const profile = guest && (
    <GuestProfile name={guest.name} selfieUrl={selfie?.url} onLogout={() => { if (!posting) void forgetGuest(); }} />
  );

  function openSnapCamera() {
    if (!guest) { setPending("snap"); return; }
    setCamera(SNAP);
  }

  async function sendSnap() {
    if (!snap || posting) return;
    setPosting(true);
    setSnapError("");
    try {
      const body = new FormData();
      body.set("questId", SNAP.id);
      body.set("file", snap.blob, "snap");
      const response = await fetch("/api/submissions", { method: "POST", body });
      if (!response.ok) throw new Error();
      const submission: Submission = await response.json();
      showPostedSubmission(submission);
      setPostedId(submission.id);
      setSnap(null);
      setTab("wall");
    } catch {
      setSnapError("Couldn’t send your snap. Try again.");
    } finally {
      setPosting(false);
    }
  }

  function enterAlbum() {
    try {
      window.localStorage.setItem(WELCOME_STORAGE_KEY, "true");
    } catch {
      // Guests can still enter the album for this visit.
    }
    setTab("quest");
    if (!guest) setPending("quest");
  }

  function openWallCamera() {
    if (!guest) { setPending("camera"); return; }
    setCamera(QUESTS.find((quest) => quest.custom) ?? null);
  }

  return (
    <main data-guest-viewport ref={guestShell} className={cn(
      "festive-stage mx-auto flex w-full flex-col overflow-hidden",
      !camera && "max-w-md",
      tab === "wall" && !camera ? "h-dvh" : "h-[var(--capture-height,100dvh)]",
    )}>
      <div data-guest-tab-panel className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {camera ? (
          <CaptureStage
            quest={camera}
            onCaptured={camera.id === SNAP.id ? (blob, kind) => {
              setSnap({ blob, kind, url: URL.createObjectURL(blob) });
              setSnapError("");
              setCamera(null);
            } : undefined}
            onClose={() => setCamera(null)}
            onSendingChange={setPosting}
            onSaved={(submission) => {
              showPostedSubmission(submission);
              setPostedId(submission.id);
              if (guestScroll.current && tab === "wall") guestScroll.current.scrollTop = 0;
              setCamera(null);
            }}
          />
        ) : tab === "snap" ? (
          <section className="event-stage flex min-h-0 flex-1 flex-col items-center overflow-y-auto overscroll-none px-5 pb-3">
            <h1 className="guest-page-title">Snap!</h1>
            <div className="event-stage__album my-auto py-4">
              {snap ? (
                <figure className="quest-album-frame -rotate-2">
                  <div className="quest-album-window bg-[var(--wedding-deep)]">
                    {snap.kind === "video" ? (
                      <video src={snap.url} className="absolute inset-0 size-full object-contain" controls playsInline aria-label="Snap preview" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={snap.url} alt="Snap preview" className="absolute inset-0 size-full object-contain" />
                    )}
                  </div>
                  <div className="quest-album-footer" />
                </figure>
              ) : (
                <button
                  type="button"
                  onClick={openSnapCamera}
                  aria-label="Open camera. Ocha photoyil kittilla mister. Athinu video thanne edukkanam!"
                  className="quest-album-frame -rotate-2 text-center text-[var(--wedding-ink)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--wedding-cream)]"
                >
                  <span className="quest-album-window bg-[#f7a6ce]">
                    <span className="quest-album-prompt">
                      <svg viewBox="0 0 120 80" aria-hidden="true">
                        <use href="/illustrations/quest/stickers.svg#snap" />
                      </svg>
                      <span>Ocha photoyil kittilla mister</span>
                      <span className="quest-album-description">Athinu video thanne edukkanam!</span>
                    </span>
                  </span>
                  <span className="quest-album-footer" />
                </button>
              )}
            </div>
            {snap && (
              <div className="flex shrink-0 flex-wrap justify-center gap-3">
                <Button type="button" variant="outline" disabled={posting} onClick={openSnapCamera}>Retake</Button>
                <Button type="button" disabled={posting} onClick={() => void sendSnap()}>
                  <Send aria-hidden="true" />
                  {posting ? "Posting…" : "Post to the Wall"}
                </Button>
              </div>
            )}
            {snapError && <p role="alert" className="mt-2 text-sm">{snapError}</p>}
          </section>
        ) : tab === "welcome" ? (
          <EventHome onEnter={enterAlbum} />
        ) : (
          <>
            {tab === "wall" && <header className="guest-page-title shrink-0">
              <h1>Wall</h1>
              {postedId && <p role="status" className="mt-2 font-sans text-sm font-medium tracking-normal">Posted to the Wall.</p>}
            </header>}
            <div
              ref={guestScroll}
              className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-none"
            >
              {tab === "wall" ? (
                <GuestGallery submissions={state.submissions} postedId={postedId} view="stack" />
              ) : (
                <GuestQuests postedId={postedId} mine={mine} profile={profile} onCapture={(quest) => {
                  if (guest) setCamera(quest);
                  else setPending(quest);
                }} onDeleted={(id) => {
                  setState((current) => current && { ...current, submissions: current.submissions.filter((item) => item.id !== id) });
                }} />
              )}
            </div>
            {tab === "wall" && (
              <div className="flex shrink-0 justify-center px-4 pt-2 pb-3">
                <button
                  type="button"
                  className="grid justify-items-center gap-1.5 rounded-lg px-3 text-center text-sm font-medium focus-visible:outline-2"
                  onClick={openWallCamera}
                >
                  <span className="ticket-action ticket-action--primary ticket-action--icon ticket-action--camera grid size-11 place-items-center">
                    <Camera aria-hidden="true" className="size-5" />
                  </span>
                  <span>Post to the Wall</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
      {!camera && error && <p role="alert" className="px-4 py-2 text-sm">{error}</p>}
      {pending && <dialog ref={dialog} aria-labelledby="guest-name-title"
        onCancel={(event) => { if (savingName) event.preventDefault(); }}
        onClose={() => { setPending(null); setNameError(""); setChallengeToken(""); }}
        className="festive-panel m-auto w-[min(90vw,24rem)] p-5 backdrop:bg-black/65">
        <form className="grid gap-4" onSubmit={enterName}>
          <h2 id="guest-name-title" className="festive-heading text-2xl">What’s your name?</h2>
          <Label htmlFor="guest-name">Your name on the Wall</Label>
          <Input id="guest-name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="given-name" maxLength={24} required />
          <label className="flex items-center gap-2"><input type="checkbox" checked={returning} onChange={(event) => { setReturning(event.target.checked); setNameError(""); }} /> I’ve played before</label>
          <GuestChallenge key={challengeAttempt} onToken={setChallengeToken} />
          {nameError && <p role="alert">{nameError}</p>}
          <div className="flex justify-between">
            <Button type="button" variant="ghost" disabled={savingName} onClick={() => dialog.current?.close()}>Cancel</Button>
            <Button type="submit" disabled={savingName || !name.trim() || Boolean(challengeSiteKey && !challengeToken)}>{savingName ? "One moment…" : "Continue"}</Button>
          </div>
        </form>
      </dialog>}
      {!camera && tab !== "welcome" && <GuestNav tab={tab} onChange={changeTab} />}
    </main>
  );
}
