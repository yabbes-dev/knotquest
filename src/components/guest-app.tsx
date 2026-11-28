"use client";

import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRightIcon } from "lucide-react";
import { CaptureStage } from "@/components/capture-stage";
import { EventHome } from "@/components/event-home";
import { GuestGallery } from "@/components/guest-gallery";
import { GuestNav, type GuestTab } from "@/components/guest-nav";
import { GuestProfile } from "@/components/guest-profile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QUESTS, SELFIE } from "@/content/event";
import { remindersSupported, resumeReminders, startReminders } from "@/lib/reminders";
import { cn } from "@/lib/utils";
import type { EveningState, GuestSession, Submission } from "@/lib/types";

const GUEST_KEY = "card-guest";
const STAY_KEY = "card-stay-welcome";
const NUDGE_SEEN = "card-nudge-seen";
const INSTALL_SKIP = "card-install-skip";

export function GuestApp() {
  const [booting, setBooting] = useState(true);
  const [guest, setGuest] = useState<GuestSession | null>(null);
  const [state, setState] = useState<EveningState | null>(null);
  const [capturing, setCapturing] = useState<"selfie" | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [seenNudge, setSeenNudge] = useState<string | null>(null);
  const [remindersOffer, setRemindersOffer] = useState(false);
  const [install, setInstall] = useState<"safari" | "inapp" | "ready">("ready");
  const [atHome, setAtHome] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [tab, setTab] = useState<GuestTab>("capture");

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
      setSeenNudge(localStorage.getItem(NUDGE_SEEN));
      setInstall(homeScreenAsk());
      setRemindersOffer(remindersSupported() && Notification.permission === "default");
      void resumeReminders();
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

  function allowReminders() {
    void startReminders().then(() => {
      setRemindersOffer(remindersSupported() && Notification.permission === "default");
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
    localStorage.removeItem(GUEST_KEY);
    sessionStorage.removeItem(STAY_KEY);
    setGuest(null);
    setAtHome(false);
    setName("");
    setCapturing(null);
    setLoggingIn(false);
    setTab("capture");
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
    const reminders = startReminders();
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
      void reminders.then(() => {
        setRemindersOffer(remindersSupported() && Notification.permission === "default");
      });
    }
  }

  async function saveName(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !selfie) return;
    const reminders = startReminders();
    const saved = await claimName();
    if (!saved) return;
    sessionStorage.removeItem(STAY_KEY);
    setAtHome(true);
    void reminders.then(() => {
      setRemindersOffer(remindersSupported() && Notification.permission === "default");
    });
  }

  async function beginSelfie() {
    if (!name.trim()) {
      setError("Enter your name.");
      return;
    }
    const reminders = startReminders();
    const saved = await claimName();
    if (!saved) return;
    sessionStorage.setItem(STAY_KEY, "1");
    startTransition(() => setCapturing("selfie"));
    void reminders.then(() => {
      setRemindersOffer(remindersSupported() && Notification.permission === "default");
    });
  }

  const nudge =
    state?.nudgeAt && state.nudgeText && state.nudgeAt !== seenNudge ? state.nudgeText : null;

  function dismissNudge() {
    if (!state?.nudgeAt) return;
    localStorage.setItem(NUDGE_SEEN, state.nudgeAt);
    setSeenNudge(state.nudgeAt);
  }

  const reminders = remindersOffer ? (
    <div className="mx-auto w-full max-w-sm bg-background px-6 pt-4">
      <Button type="button" variant="link" className="h-auto px-0" onClick={allowReminders}>
        Allow phone reminders
      </Button>
    </div>
  ) : null;

  const notice = nudge ? (
    <div className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-primary px-4 py-3 text-sm text-primary-foreground" role="status">
      <p>{nudge}</p>
      <Button type="button" variant="secondary" size="sm" onClick={dismissNudge}>
        Got it
      </Button>
    </div>
  ) : null;

  if (booting) return <main className="min-h-dvh bg-background" />;

  if (install !== "ready") {
    return (
      <main className="flex min-h-dvh flex-col bg-background p-6">
        <HomeScreen
          inApp={install === "inapp"}
          onSkip={() => {
            sessionStorage.setItem(INSTALL_SKIP, "1");
            setInstall("ready");
          }}
        />
      </main>
    );
  }

  if (showSelfieCamera && guest) {
    return (
      <main className="flex h-dvh flex-col bg-black">
        {notice}
        {reminders}
        <CaptureStage
          guestId={guest.id}
          facing="user"
          only={SELFIE}
          photoOnly
          onClose={() => startTransition(() => setCapturing(null))}
          onSaved={() => {
            startTransition(() => setCapturing(null));
            void load();
          }}
        />
      </main>
    );
  }

  if (!atHome || !guest) {
    if (loggingIn) {
      return (
        <main className="flex min-h-dvh flex-col bg-background p-6">
          {notice}
          <Card className="m-auto w-full max-w-sm">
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
      <main className="relative flex min-h-dvh flex-col overflow-hidden bg-background p-6">
        {notice}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="pointer-events-none absolute -top-8 -right-16 w-64 rotate-12"
          src="/illustrations/leaf.svg"
          alt=""
        />
        <Card className="relative z-10 m-auto w-full max-w-sm">
          <CardHeader>
            <p className="text-sm tracking-[0.18em] text-primary uppercase">Aavarté</p>
            <CardTitle className="text-2xl leading-tight">Today we choose each other forever</CardTitle>
            <CardDescription>Dheeraj & Sandra · 30 November 2025. The photos may be shown on the screen tonight.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-5" onSubmit={(event) => void saveName(event)}>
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
              <div className="flex flex-col gap-2">
                <Label>OOTD</Label>
                {selfie ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="aspect-3/4 w-40 rounded-xl object-cover ring-1 ring-foreground/10" src={selfie.url} alt="" />
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    className="aspect-3/4 h-auto w-40"
                    disabled={savingName}
                    onClick={() => void beginSelfie()}
                  >
                    Take the selfie
                  </Button>
                )}
              </div>
              <Button type="submit" className="self-end" size="icon-lg" disabled={!name.trim() || !selfie || savingName} aria-label="Continue">
                <ArrowRightIcon />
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
          </CardContent>
        </Card>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="flex min-h-dvh flex-col bg-background p-6">
        {notice}
        <Card className="m-auto w-full max-w-sm">
          <CardHeader>
            <CardTitle>Aavarté</CardTitle>
            <CardDescription>{error ?? "One moment."}</CardDescription>
          </CardHeader>
        </Card>
      </main>
    );
  }

  return (
    <main
      className={cn(
        "flex flex-col pb-[calc(4rem+env(safe-area-inset-bottom))]",
        tab === "capture" ? "h-dvh overflow-hidden bg-black" : "min-h-dvh bg-background",
      )}
    >
      {notice}
      {reminders}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div className="absolute top-3 right-4 z-20">
          <GuestProfile name={guest.name} selfieUrl={selfie?.url} onLogout={logOut} />
        </div>
        {tab === "home" ? <EventHome submissions={state.submissions} /> : null}
        {tab === "gallery" ? <GuestGallery submissions={state.submissions} /> : null}
        {tab === "capture" ? (
          <CaptureStage
            guestId={guest.id}
            doneIds={QUESTS.filter((quest) => mine.has(quest.id)).map((quest) => quest.id)}
            onSaved={() => void load()}
          />
        ) : null}
      </div>
      <GuestNav tab={tab} onChange={setTab} />
    </main>
  );
}
function homeScreenAsk(): "safari" | "inapp" | "ready" {
  const agent = navigator.userAgent;
  const iphone = /iPad|iPhone|iPod/.test(agent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && Boolean(navigator.standalone));
  if (!iphone || standalone || sessionStorage.getItem(INSTALL_SKIP)) return "ready";
  const inApp = /WhatsApp|Instagram|FBAN|FBAV|FB_IAB|Line\/|Snapchat|Twitter/i.test(agent);
  return inApp ? "inapp" : "safari";
}

function HomeScreen({ inApp, onSkip }: { inApp: boolean; onSkip: () => void }) {
  return (
    <Card className="m-auto w-full max-w-sm">
      <CardHeader>
        <CardTitle>{inApp ? "Open it in Safari" : "Add it to your Home Screen"}</CardTitle>
        <CardDescription>
          {inApp
            ? "Reminders can only reach the phone from the Home Screen, and that starts in Safari."
            : "Reminders can reach your phone once this sits on the Home Screen."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {inApp ? (
          <p className="text-sm text-muted-foreground">Tap the menu, then Open in Safari. This page will show you the rest.</p>
        ) : (
          <ol className="flex list-decimal flex-col gap-2 pl-4 text-sm">
            <li>Tap Share</li>
            <li>Tap Add to Home Screen</li>
            <li>Open it from the new icon</li>
          </ol>
        )}
        <Button type="button" variant="outline" className="self-start" onClick={onSkip}>
          Not now
        </Button>
      </CardContent>
    </Card>
  );
}
