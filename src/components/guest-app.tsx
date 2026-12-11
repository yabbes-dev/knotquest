"use client";

import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowRightIcon, Camera } from "lucide-react";
import { CaptureStage } from "@/components/capture-stage";
import { EventHome } from "@/components/event-home";
import { GuestQuests } from "@/components/guest-quests";
import { GuestGallery } from "@/components/guest-gallery";
import { GuestNav, type GuestTab } from "@/components/guest-nav";
import { GuestProfile } from "@/components/guest-profile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QUESTS, SELFIE, type Quest } from "@/content/event";
import { gsap, motionAllowed, useGSAP } from "@/lib/guest-motion";
import { cn } from "@/lib/utils";
import type { EveningState, GuestSession, Submission } from "@/lib/types";
import "@/app/guest-transitions.css";

const GUEST_KEY = "card-guest";
const STAY_KEY = "card-stay-welcome";
const TAB_ORDER: GuestTab[] = ["event", "quest", "wall"];

export function GuestApp() {
  const [booting, setBooting] = useState(true);
  const [guest, setGuest] = useState<GuestSession | null>(null);
  const [state, setState] = useState<EveningState | null>(null);
  const [capturing, setCapturing] = useState<"selfie" | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [atHome, setAtHome] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [tab, setTab] = useState<GuestTab>("event");

  const [camera, setCamera] = useState<Quest | null>(null);
  const [posting, setPosting] = useState(false);
  const [postedId, setPostedId] = useState<string | null>(null);
  const guestScroll = useRef<HTMLDivElement>(null);
  const tabTransition = useRef<ViewTransition | null>(null);
  const tabRequest = useRef(0);

  function changeTab(next: GuestTab) {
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
    queueMicrotask(() => {
      if (stop) return;
      const raw = localStorage.getItem(GUEST_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as GuestSession;
          if (parsed?.id && parsed?.name) {
            setGuest(parsed);
            setName(parsed.name);
            setAtHome(sessionStorage.getItem(STAY_KEY) !== "1");
          }
        } catch {
          localStorage.removeItem(GUEST_KEY);
        }
      }
      load()
        .catch(() => {
          if (!stop) setError("Couldn’t load the album. Try again.");
        })
        .finally(() => {
          if (!stop) setBooting(false);
        });
    });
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
  const showSelfieCamera = capturing === "selfie" && !selfie;
  if (capturing === "selfie" && selfie) setCapturing(null);

  function showPostedSubmission(submission: Submission) {
    setState((current) => current && {
      ...current,
      submissions: [...current.submissions.filter((item) => item.id !== submission.id), submission],
    });
  }

  async function claimName() {
    const trimmed = name.trim().replace(/\s+/g, " ");
    if (!trimmed) {
      setError("Enter your name.");
      return null;
    }
    if (guest && guest.name.localeCompare(trimmed, undefined, { sensitivity: "accent" }) === 0) return guest;
    setSavingName(true);
    setError(null);
    try {
      const response = await fetch("/api/guests", {
        method: guest ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(guest ? { id: guest.id, name: trimmed } : { name: trimmed }),
      });
      const payload = (await response.json()) as GuestSession & { error?: string };
      if (!response.ok || !payload.id) {
        setError(payload.error ?? "Enter your name.");
        return null;
      }
      const next = { id: payload.id, name: payload.name };
      localStorage.setItem(GUEST_KEY, JSON.stringify(next));
      setGuest(next);
      setName(next.name);
      return next;
    } catch {
      setError("Couldn’t load the album. Try again.");
      return null;
    } finally {
      setSavingName(false);
    }
  }

  function logOut() {
    tabRequest.current++;
    tabTransition.current?.skipTransition();
    localStorage.removeItem(GUEST_KEY);
    sessionStorage.removeItem(STAY_KEY);
    setGuest(null);
    setAtHome(false);
    setName("");
    setCapturing(null);
    setLoggingIn(false);
    setTab("event");
    setPostedId(null);
    setCamera(null);
    setError(null);
  }

  async function logIn(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim().replace(/\s+/g, " ");
    if (!trimmed) {
      setError("Enter your name.");
      return;
    }
    setSavingName(true);
    setError(null);
    try {
      const response = await fetch(`/api/guests?name=${encodeURIComponent(trimmed)}`, { cache: "no-store" });
      const payload = (await response.json()) as GuestSession & { error?: string };
      if (!response.ok || !payload.id) {
        setError(payload.error ?? "We couldn’t find that name. Enter the name you used when you joined.");
        return;
      }
      const next = { id: payload.id, name: payload.name };
      localStorage.setItem(GUEST_KEY, JSON.stringify(next));
      setGuest(next);
      setName(next.name);
      sessionStorage.removeItem(STAY_KEY);
      setLoggingIn(false);
      setAtHome(true);
    } catch {
      setError("Couldn’t load the album. Try again.");
    } finally {
      setSavingName(false);
    }
  }

  async function saveName(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !selfie) return;
    const saved = await claimName();
    if (!saved) return;
    sessionStorage.removeItem(STAY_KEY);
    setAtHome(true);
  }

  async function beginSelfie() {
    if (!name.trim()) {
      setError("Enter your name.");
      return;
    }
    const saved = await claimName();
    if (!saved) return;
    sessionStorage.setItem(STAY_KEY, "1");
    startTransition(() => setCapturing("selfie"));
  }

  if (booting) return <main className="festive-stage min-h-dvh" />;

  if (showSelfieCamera && guest) {
    return (
      <main data-guest-viewport className="flex h-dvh flex-col bg-black">
        <CaptureStage
          guestId={guest.id}
          facing="user"
          quest={SELFIE}
          photoOnly
          onClose={() => startTransition(() => setCapturing(null))}
          onSaved={(submission) => {
            showPostedSubmission(submission);
            startTransition(() => setCapturing(null));
          }}
        />
      </main>
    );
  }

  if (!atHome || !guest) {
    if (loggingIn) {
      return (
        <main className="festive-stage flex min-h-dvh flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <Card className="festive-panel m-auto w-full max-w-sm rounded-none ring-0">
            <CardHeader className="mx-4 border-b-4 border-double border-[var(--wedding-gold)] px-0 pb-4 text-center">
              <h1 className="festive-heading text-2xl">Already joined the party?</h1>
              <CardDescription>Enter the name you used when you joined.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="flex flex-col gap-4" onSubmit={(event) => void logIn(event)}>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="guest-name">Your name</Label>
                  <Input
                    id="guest-name"
                    className="h-12 border-input bg-background text-base"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="given-name"
                    autoCapitalize="words"
                    enterKeyHint="done"
                    maxLength={24}
                  />
                </div>
                {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
                <div className="flex items-center justify-between">
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-11"
                    onClick={() => {
                      setLoggingIn(false);
                      setError(null);
                    }}
                  >
                    Back
                  </Button>
                  <Button type="submit" className="festive-action min-h-11" disabled={!name.trim() || savingName}>
                    {savingName ? "Logging in…" : "Log in"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </main>
      );
    }

    return (
      <main className="festive-stage flex min-h-dvh flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="festive-panel m-auto w-full max-w-sm rounded-none p-5">
          <div className="mb-5 border-b-4 border-double border-[var(--wedding-gold)] pb-4 text-center">
            <p className="festive-heading text-xl leading-tight">Anston &amp; Gayathri</p>
            <h1 className="festive-heading mt-1 text-[clamp(1.65rem,7vw,2.25rem)] leading-tight">
              Join the wedding album
            </h1>
          </div>
          <form className="flex flex-col gap-5" onSubmit={(event) => void saveName(event)}>
            <div className="flex flex-col gap-2">
              <Label htmlFor="guest-name">Your name</Label>
              <Input
                id="guest-name"
                className="h-12 border-input bg-background px-3 text-base shadow-none"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="given-name"
                autoCapitalize="words"
                enterKeyHint="done"
                maxLength={24}
              />
            </div>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <div className="flex items-center gap-4 border-y border-border py-4">
              {selfie ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="festive-print size-20 shrink-0 -rotate-6 border-[5px] border-b-[11px] border-[var(--wedding-paper)] object-cover" src={selfie.url} alt="Your outfit selfie" />
              ) : (
                <span className="festive-print grid size-20 shrink-0 -rotate-6 place-items-center border-[5px] border-b-[11px] border-[var(--wedding-paper)] bg-[var(--wedding-hibiscus)] text-primary"><Camera aria-hidden="true" /></span>
              )}
              <div>
                <h2 className="festive-heading text-xl">Outfit selfie</h2>
                <p className="text-sm text-muted-foreground">Your selfie and shared photos may appear on the Wall and on the wedding screen.</p>
                {!selfie && (
                  <Button type="button" variant="link" className="mt-1 min-h-11 px-0 underline" disabled={savingName} onClick={() => void beginSelfie()}>
                    Take a selfie
                  </Button>
                )}
              </div>
            </div>
            <Button type="submit" className="festive-action h-12 w-full rounded-full" disabled={!name.trim() || !selfie || savingName}>
              {savingName ? "Joining…" : "Join the album"} <ArrowRightIcon />
            </Button>
            <p className="text-sm text-muted-foreground">
              Already joined the party?{" "}
              <Button
                type="button"
                variant="link"
                className="min-h-11 px-1 underline"
                onClick={() => {
                  setLoggingIn(true);
                  setError(null);
                }}
              >
                Log in
              </Button>
            </p>
          </form>
        </div>
      </main>
    );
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

  const profile = (
    <GuestProfile name={guest.name} selfieUrl={selfie?.url} onLogout={() => { if (!posting) logOut(); }} />
  );

  function openWallCamera() {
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
            guestId={guest.id}
            quest={camera}
            onClose={() => setCamera(null)}
            onSendingChange={setPosting}
            onSaved={(submission) => {
              showPostedSubmission(submission);
              setPostedId(submission.id);
              if (guestScroll.current && tab === "wall") guestScroll.current.scrollTop = 0;
              setCamera(null);
              if (tab === "event") changeTab("wall");
            }}
          />
        ) : tab === "event" ? (
          <EventHome profile={profile} onOpenCamera={openWallCamera} />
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
                <GuestQuests postedId={postedId} mine={mine} onCapture={setCamera} />
              )}
            </div>
            {tab === "wall" && (
              <div className="flex shrink-0 justify-center px-4 pt-2 pb-3">
                <button
                  type="button"
                  className="grid justify-items-center gap-1.5 rounded-lg px-3 text-center text-sm font-medium focus-visible:outline-2"
                  onClick={openWallCamera}
                >
                  <span className="festive-action grid size-11 place-items-center rounded-full">
                    <Camera aria-hidden="true" className="size-5" />
                  </span>
                  <span>Post to the Wall</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
      {!camera && <GuestNav tab={tab} onChange={changeTab} />}
    </main>
  );
}
