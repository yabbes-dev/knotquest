"use client";

import { startTransition, useCallback, useEffect, useMemo, useState, ViewTransition } from "react";
import { CaptureView } from "@/components/capture-view";
import { QUESTS, SELFIE, type Quest } from "@/content/event";
import { remindersSupported, resumeReminders, startReminders } from "@/lib/reminders";
import type { EveningState, GuestSession, Submission } from "@/lib/types";

const GUEST_KEY = "card-guest";
const STAY_KEY = "card-stay-welcome";
const NUDGE_SEEN = "card-nudge-seen";
const INSTALL_SKIP = "card-install-skip";

export function GuestApp() {
  const [booting, setBooting] = useState(true);
  const [guest, setGuest] = useState<GuestSession | null>(null);
  const [state, setState] = useState<EveningState | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [capturing, setCapturing] = useState<"selfie" | "quest" | null>(null);
  const [name, setName] = useState("");
  const [customLine, setCustomLine] = useState("");
  const [writingCustom, setWritingCustom] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [seenNudge, setSeenNudge] = useState<string | null>(null);
  const [remindersOffer, setRemindersOffer] = useState(false);
  const [install, setInstall] = useState<"safari" | "inapp" | "ready">("ready");
  const [profileOpen, setProfileOpen] = useState(false);
  const [atHome, setAtHome] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);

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
  const openQuests = QUESTS.filter((quest) => !mine.has(quest.id));
  const focus = openQuests.find((quest) => quest.id === focusId) ?? openQuests[0] ?? null;
  const showQuestCamera = capturing === "quest" && Boolean(focus && !mine.has(focus.id));
  const showSelfieCamera = capturing === "selfie" && !selfie;
  if (capturing === "quest" && !showQuestCamera) setCapturing(null);
  if (capturing === "selfie" && selfie) setCapturing(null);

  const cardDone = QUESTS.every((quest) => mine.has(quest.id));
  const line = cardDone
    ? "That's all of them. Enjoy the rest of the night."
    : focus?.custom
      ? customLine.trim() || "Write your own."
      : (focus?.prompt ?? "Take any of these.");

  function openCapture(quest: Quest) {
    if (mine.has(quest.id)) return;
    if (quest.custom && !customLine.trim()) {
      setFocusId(quest.id);
      setWritingCustom(true);
      return;
    }
    if (focus?.id !== quest.id) {
      setFocusId(quest.id);
      setWritingCustom(false);
      return;
    }
    setWritingCustom(false);
    startTransition(() => setCapturing("quest"));
  }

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
    setProfileOpen(false);
    setCapturing(null);
    setWritingCustom(false);
    setLoggingIn(false);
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
    <p className="reminders">
      <button type="button" className="text-action" onClick={allowReminders}>
        Allow phone reminders
      </button>
    </p>
  ) : null;

  const notice = nudge ? (
    <div className="notice" role="status">
      <p>{nudge}</p>
      <button type="button" className="text-action" onClick={dismissNudge}>
        Got it
      </button>
    </div>
  ) : null;

  if (booting) return <main className="paper" />;

  if (install !== "ready") {
    return (
      <main className="paper">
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
      <main className="paper">
        {notice}
        {reminders}
        <CaptureView
          quest={SELFIE}
          guestId={guest.id}
          facing="user"
          transitionName="quest-ootd"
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
        <main className="paper">
          {notice}
          {reminders}
          <form className="sheet name-form" onSubmit={(event) => void logIn(event)}>
            <p className="kicker">Welcome</p>
            <p className="prompt">Already joined the party?</p>
            <label className="field-label" htmlFor="guest-name">
              Your name
            </label>
            <input
              id="guest-name"
              className="name-input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="given-name"
              autoCapitalize="words"
              enterKeyHint="done"
              maxLength={24}
            />
            {error ? <p className="quiet">{error}</p> : null}
            <button className="arrow-button" type="submit" disabled={!name.trim() || savingName} aria-label="Login">
              <ArrowIcon />
            </button>
            <button
              type="button"
              className="text-action"
              onClick={() => {
                setLoggingIn(false);
                setError(null);
              }}
            >
              Back
            </button>
          </form>
        </main>
      );
    }

    return (
      <main className="paper">
        {notice}
        {reminders}
        <form className="sheet name-form" onSubmit={(event) => void saveName(event)}>
          <p className="kicker">Welcome</p>
          <p className="prompt">Welcome to the wedding</p>
          <label className="field-label" htmlFor="guest-name">
            Your name
          </label>
          <input
            id="guest-name"
            className="name-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="given-name"
            autoCapitalize="words"
            enterKeyHint="done"
            maxLength={24}
          />
          {error ? <p className="quiet">{error}</p> : null}
          <div className="ootd">
            <p className="field-label">OOTD</p>
            {selfie ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="ootd-photo" src={selfie.url} alt="" />
            ) : (
              <button
                className="ootd-slot"
                type="button"
                disabled={savingName}
                onClick={() => void beginSelfie()}
              >
                <span>Take the selfie</span>
              </button>
            )}
          </div>
          <button
            className="arrow-button"
            type="submit"
            disabled={!name.trim() || !selfie || savingName}
            aria-label="Continue"
          >
            <ArrowIcon />
          </button>
          <p className="fine">The photos may be shown on the screen tonight.</p>
          <p className="login-note">
            Already joined the party?{" "}
            <button
              type="button"
              className="text-action"
              onClick={() => {
                setLoggingIn(true);
                setError(null);
              }}
            >
              Login
            </button>
          </p>
        </form>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="paper">
        {notice}
        {reminders}
        <div className="sheet">
          <p className="kicker">Welcome</p>
          <p className="prompt">Welcome to the wedding</p>
          <p className="quiet">{error ?? "One moment."}</p>
        </div>
      </main>
    );
  }

  if (writingCustom && focus?.custom) {
    return (
      <main className="paper">
        {notice}
        {reminders}
        <form
          className="sheet name-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!customLine.trim()) return;
            setWritingCustom(false);
            startTransition(() => setCapturing("quest"));
          }}
        >
          <p className="kicker">Your own</p>
          <label className="prompt" htmlFor="custom-prompt">
            {"What's the prompt?"}
          </label>
          <input
            id="custom-prompt"
            className="name-input custom-input"
            value={customLine}
            onChange={(event) => setCustomLine(event.target.value)}
            maxLength={80}
            required
          />
          <button className="text-action" type="submit">
            Take the photo
          </button>
          <button type="button" className="text-action" onClick={() => setWritingCustom(false)}>
            Back
          </button>
        </form>
      </main>
    );
  }

  if (showQuestCamera && focus) {
    return (
      <main className="paper">
        {notice}
        {reminders}
        <CaptureView
          quest={focus}
          guestId={guest.id}
          prompt={focus.custom ? customLine.trim() : undefined}
          transitionName={`quest-${focus.id}`}
          onClose={() => startTransition(() => setCapturing(null))}
          onSaved={() => {
            startTransition(() => setCapturing(null));
            void load();
          }}
        />
      </main>
    );
  }

  return (
    <main className="paper">
      {notice}
      {reminders}
      <div className="profile">
        <button
          type="button"
          className="profile-button"
          aria-expanded={profileOpen}
          aria-label={guest.name}
          onClick={() => setProfileOpen((open) => !open)}
        >
          {selfie ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={selfie.url} alt="" />
          ) : (
            <span className="profile-emoji" aria-hidden>
              🙂
            </span>
          )}
        </button>
        {profileOpen ? (
          <>
            <button type="button" className="profile-backdrop" aria-label="Close" onClick={() => setProfileOpen(false)} />
            <div className="profile-menu">
              <p className="guest-name">{guest.name}</p>
              <button type="button" className="text-action" onClick={logOut}>
                Log out
              </button>
            </div>
          </>
        ) : null}
      </div>
      <div className="sheet sheet--home">
        <header className="mast mast--stack">
          <p className="kicker">Welcome</p>
          <p className="welcome-line">Welcome to the wedding</p>
        </header>
        <div className="wells">
          {QUESTS.map((quest) => {
            const submission = mine.get(quest.id);
            const current = quest.id === focus?.id && !submission;
            return (
              <div key={quest.id} className="well-wrap">
                <Well
                  quest={quest}
                  submission={submission}
                  current={current}
                  onOpen={() => openCapture(quest)}
                />
                <p className="well-caption">{submission?.prompt || quest.prompt}</p>
              </div>
            );
          })}
        </div>
        <p key={line} className="prompt">
          {line}
        </p>
        {focus ? (
          <button type="button" className="text-action" onClick={() => openCapture(focus)}>
            {focus.custom && !customLine.trim() ? "Write your own" : "Take the photo"}
          </button>
        ) : null}
        {error ? <p className="quiet">{error}</p> : null}
        <p className="fine">
          {openQuests.length > 1
            ? "Tap another one if you'd rather do that first. Skip any you don't want, and ask before a close photo of someone."
            : "Skip any you don't want, and ask before a close photo of someone."}
        </p>
      </div>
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
    <div className="sheet">
      <p className="kicker">iPhone</p>
      <p className="prompt">{inApp ? "Open it in Safari" : "Add it to your Home Screen"}</p>
      <p className="quiet">
        {inApp
          ? "Reminders can only reach the phone from the Home Screen, and that starts in Safari."
          : "Reminders can reach your phone once this sits on the Home Screen."}
      </p>
      {inApp ? (
        <p className="quiet">Tap the menu, then Open in Safari. This page will show you the rest.</p>
      ) : (
        <ol className="install-steps">
          <li>
            <span>1</span>
            <p>
              Tap <ShareIcon /> Share
            </p>
          </li>
          <li>
            <span>2</span>
            <p>Tap Add to Home Screen</p>
          </li>
          <li>
            <span>3</span>
            <p>Open it from the new icon</p>
          </li>
        </ol>
      )}
      <button type="button" className="text-action" onClick={onSkip}>
        Not now
      </button>
    </div>
  );
}

function ArrowIcon() {
  return (
    <svg className="arrow-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 12h16M14 6l6 6-6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg className="share-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3.5v9.5M8.5 7 12 3.5 15.5 7M6 10.5H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Well({
  quest,
  submission,
  current,
  onOpen,
}: {
  quest: Quest;
  submission?: Submission;
  current: boolean;
  onOpen: () => void;
}) {
  const className = ["well", current ? "well--current" : ""].filter(Boolean).join(" ");
  const media = submission ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={submission.url} alt="" />
  ) : null;

  if (!submission) {
    const button = (
      <button type="button" className={className} onClick={onOpen} aria-label={quest.prompt}>
        {media}
      </button>
    );
    if (!current) return button;
    return <ViewTransition name={`quest-${quest.id}`}>{button}</ViewTransition>;
  }

  return (
    <div className={className}>
      {media}
      <span className="seal" aria-hidden />
    </div>
  );
}
