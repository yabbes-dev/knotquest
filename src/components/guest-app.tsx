"use client";

import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowRightIcon, Camera } from "lucide-react";
import { CaptureStage } from "@/components/capture-stage";
import { EventHome } from "@/components/event-home";
import { GuestQuests } from "@/components/guest-quests";
import { GuestGallery, type WallView } from "@/components/guest-gallery";
import { GuestNav, type GuestTab } from "@/components/guest-nav";
import { GuestProfile } from "@/components/guest-profile";
import { WeddingHero, WeddingMonogram } from "@/components/wedding-masthead";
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
  const [wallView, setWallView] = useState<WallView>("feed");
  const [tab, setTab] = useState<GuestTab>("event");

  const [camera, setCamera] = useState<Quest | null>(null);
  const [questPosted, setQuestPosted] = useState(false);
  const [posting, setPosting] = useState(false);
  const [postedId, setPostedId] = useState<string | null>(null);
  const guestScroll = useRef<HTMLDivElement>(null);
  const galleryScroll = useRef(0);
  const tabTransition = useRef<ViewTransition | null>(null);
  const tabRequest = useRef(0);

  function changeTab(next: GuestTab) {
    const request = ++tabRequest.current;
    tabTransition.current?.skipTransition();
    if (next === tab) return;

    function updateTab() {
      if (request !== tabRequest.current) return;
      if (tab === "wall") {
        if (wallView === "feed") galleryScroll.current = guestScroll.current?.scrollTop ?? 0;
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
    if (guestScroll.current) guestScroll.current.scrollTop = tab === "wall" && wallView === "feed" ? galleryScroll.current : 0;
  }, [tab, camera, wallView]);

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
          if (!stop) setError("Can't reach the wedding just now. Try again in a moment.");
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
      setError("Can't reach the wedding just now. Try again in a moment.");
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
    setQuestPosted(false);
    galleryScroll.current = 0;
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
        setError(payload.error ?? "We don't have that name.");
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
      setError("Can't reach the wedding just now. Try again in a moment.");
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

  if (booting) return <main className="min-h-dvh bg-background" />;

  if (showSelfieCamera && guest) {
    return (
      <main className="flex h-dvh flex-col bg-black">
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
        <main className="wedding-stripe flex min-h-dvh flex-col p-6">
          <Card className="m-auto w-full max-w-sm rounded-sm border shadow-none ring-0">
            <CardHeader>
              <CardTitle>Already joined the party?</CardTitle>
              <CardDescription>Use the name you entered the first time.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="flex flex-col gap-4" onSubmit={(event) => void logIn(event)}>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="guest-name">Your name</Label>
                  <Input
                    id="guest-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="given-name"
                    autoCapitalize="words"
                    enterKeyHint="done"
                    maxLength={24}
                  />
                </div>
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                <div className="flex items-center justify-between">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setLoggingIn(false);
                      setError(null);
                    }}
                  >
                    Back
                  </Button>
                  <Button type="submit" disabled={!name.trim() || savingName}>
                    Login
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </main>
      );
    }

    return (
      <main className="min-h-dvh bg-background">
        <header className="wedding-stripe flex justify-center px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
          <WeddingMonogram />
        </header>
        <WeddingHero title="Today we choose each other forever" />
        <div className="mx-auto w-full max-w-sm px-6 pt-5 pb-10">
          <header className="mb-7 text-center">
            <h2 className="font-heading text-4xl font-medium leading-none">Anston &amp; Gayathri</h2>
            <p className="mt-3 text-xs tracking-[0.18em] uppercase">30 November 2025</p>
          </header>
          <form className="flex flex-col gap-5" onSubmit={(event) => void saveName(event)}>
            <div className="flex flex-col gap-2">
              <Label htmlFor="guest-name">Your name</Label>
              <Input
                id="guest-name"
                className="h-12 rounded-none border-x-0 border-t-0 bg-transparent px-0 text-base shadow-none"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="given-name"
                autoCapitalize="words"
                enterKeyHint="done"
                maxLength={24}
              />
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <div className="flex items-center gap-4 border-y border-border py-4">
              {selfie ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="size-20 shrink-0 rounded-full border border-border object-cover p-1" src={selfie.url} alt="Your outfit selfie" />
              ) : (
                <span className="grid size-16 shrink-0 place-items-center rounded-full bg-secondary text-primary"><Camera aria-hidden="true" /></span>
              )}
              <div>
                <h2 className="font-heading text-2xl font-semibold">OOTD</h2>
                <p className="text-sm text-muted-foreground">Your selfie and shared photos may appear on the Wall and on the wedding screen.</p>
                {!selfie && (
                  <Button type="button" variant="link" className="mt-1 h-10 px-0" disabled={savingName} onClick={() => void beginSelfie()}>
                    Take the selfie
                  </Button>
                )}
              </div>
            </div>
            <Button type="submit" className="h-12 w-full rounded-full" disabled={!name.trim() || !selfie || savingName}>
              Continue <ArrowRightIcon />
            </Button>
            <p className="text-sm text-muted-foreground">
              Already joined the party?{" "}
              <Button
                type="button"
                variant="link"
                className="h-auto px-0"
                onClick={() => {
                  setLoggingIn(true);
                  setError(null);
                }}
              >
                Login
              </Button>
            </p>
          </form>
        </div>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="wedding-stripe flex min-h-dvh flex-col p-6">
        <Card className="m-auto w-full max-w-sm rounded-sm border shadow-none ring-0">
          <CardHeader>
            <CardTitle>Aavarté</CardTitle>
            <CardDescription>{error ?? "One moment."}</CardDescription>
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
    <main ref={guestShell} className={cn(
      "relative mx-auto flex w-full max-w-md flex-col overflow-hidden bg-background pb-[env(safe-area-inset-bottom)]",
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
              galleryScroll.current = 0;
              if (guestScroll.current && tab === "wall") guestScroll.current.scrollTop = 0;
              setQuestPosted(tab === "quest");
              setCamera(null);
              if (tab === "event") changeTab("wall");
            }}
          />
        ) : tab === "event" ? (
          <EventHome profile={profile} onOpenCamera={openWallCamera} />
        ) : (
          <>
            <header className="flex shrink-0 items-center gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
              <h1 className="font-script text-5xl leading-tight text-primary">{tab === "quest" ? "Quest" : "Wall"}</h1>
              {tab === "wall" && (
                <div className="flex gap-0.5 rounded-full bg-secondary p-0.5" role="group" aria-label="Wall layout">
                  {(["feed", "stack"] as const).map((view) => (
                    <button
                      key={view}
                      type="button"
                      aria-pressed={wallView === view}
                      onClick={() => {
                        if (view === wallView) return;
                        if (wallView === "feed") galleryScroll.current = guestScroll.current?.scrollTop ?? 0;
                        setWallView(view);
                      }}
                      className={cn(
                        "min-h-11 rounded-full px-2.5 text-xs font-medium capitalize focus-visible:outline-2",
                        wallView === view ? "bg-primary text-primary-foreground" : "text-primary",
                      )}
                    >
                      {view}
                    </button>
                  ))}
                </div>
              )}
              {tab === "wall" && (
                <button
                  type="button"
                  aria-label="Open camera"
                  className="ml-auto grid size-11 shrink-0 place-items-center rounded-full bg-secondary text-primary focus-visible:outline-2"
                  onClick={openWallCamera}
                >
                  <Camera aria-hidden="true" className="size-5" />
                </button>
              )}
            </header>
            <div
              ref={guestScroll}
              data-gallery-scroll={tab === "wall" ? "" : undefined}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
            >
              {tab === "wall" ? (
                <GuestGallery submissions={state.submissions} postedId={postedId} view={wallView} />
              ) : (
                <>
                  {questPosted && (
                    <div className="mx-5 mb-3 flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 text-sm text-primary">
                      <p role="status">Quest complete</p>
                      <Button variant="link" className="min-h-11" onClick={() => changeTab("wall")}>View on Wall</Button>
                    </div>
                  )}
                  <GuestQuests mine={mine} onCapture={(quest) => {
                    setQuestPosted(false);
                    setCamera(quest);
                  }} />
                </>
              )}
            </div>
          </>
        )}
      </div>
      {!camera && <GuestNav tab={tab} onChange={changeTab} />}
    </main>
  );
}
