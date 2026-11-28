"use client";

import { startTransition, useCallback, useEffect, useMemo, useState, ViewTransition } from "react";
import { CaptureView } from "@/components/capture-view";
import { phaseById, QUESTS, type Phase, type Quest } from "@/content/event";
import type { EveningState, GuestSession, Submission } from "@/lib/types";

const GUEST_KEY = "card-guest";
const CHAPTER_RANK = { arrival: 0, meal: 1, party: 2 } as const;

type WellKind = "filled" | "open" | "later" | "past";

function rankOf(phase: Phase): { open: number | null; through: number } {
  switch (phase.id) {
    case "arrival":
      return { open: 0, through: 0 };
    case "ceremony":
      return { open: null, through: 0 };
    case "meal":
      return { open: 1, through: 1 };
    case "speeches":
      return { open: null, through: 1 };
    case "party":
      return { open: 2, through: 2 };
    case "premiere":
      return { open: null, through: 2 };
  }
}

function wellKind(quest: Quest, phase: Phase, mine: Map<string, Submission>): WellKind {
  if (mine.has(quest.id)) return "filled";
  const rank = CHAPTER_RANK[quest.chapter];
  const { open, through } = rankOf(phase);
  if (open === rank) return "open";
  if (rank > through) return "later";
  return "past";
}

export function GuestApp() {
  const [booting, setBooting] = useState(true);
  const [guest, setGuest] = useState<GuestSession | null>(null);
  const [state, setState] = useState<EveningState | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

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
          if (parsed?.id && parsed?.name) setGuest(parsed);
        } catch {
          localStorage.removeItem(GUEST_KEY);
        }
      }
      load()
        .catch(() => {
          if (!stop) setError("The card can't reach the evening yet.");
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
    if (booting || capturing) return;
    const timer = window.setInterval(() => {
      load().catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [booting, capturing, load]);

  const phase = state ? phaseById(state.phase) : null;
  const mine = useMemo(() => {
    const map = new Map<string, Submission>();
    if (!guest || !state) return map;
    for (const submission of state.submissions) {
      if (submission.guestId === guest.id) map.set(submission.questId, submission);
    }
    return map;
  }, [guest, state]);

  const openQuests = phase ? QUESTS.filter((quest) => wellKind(quest, phase, mine) === "open") : [];
  const focus = openQuests.find((quest) => quest.id === focusId) ?? openQuests[0] ?? null;
  const showCapture = Boolean(capturing && focus && phase && wellKind(focus, phase, mine) === "open");
  if (capturing && !showCapture) {
    setCapturing(false);
  }
  const chapterDone =
    phase?.chapter != null &&
    QUESTS.filter((quest) => quest.chapter === phase.chapter).every((quest) => mine.has(quest.id));
  const cardDone = QUESTS.every((quest) => mine.has(quest.id));

  let line = phase?.note || "The card will open in a moment.";
  if (cardDone && phase && !phase.locked) line = "Your card is full. Go be in the room.";
  else if (focus) line = focus.prompt;
  else if (chapterDone) line = "That's your chapter.";

  function openCapture(quest: Quest) {
    if (!phase || wellKind(quest, phase, mine) !== "open") return;
    if (focus?.id !== quest.id) {
      setFocusId(quest.id);
      return;
    }
    startTransition(() => setCapturing(true));
  }

  async function saveName(event: React.FormEvent) {
    event.preventDefault();
    setSavingName(true);
    setError(null);
    try {
      const response = await fetch("/api/guests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const payload = (await response.json()) as GuestSession & { error?: string };
      if (!response.ok || !payload.id) {
        setError(payload.error ?? "Use a first name.");
        return;
      }
      const next = { id: payload.id, name: payload.name };
      localStorage.setItem(GUEST_KEY, JSON.stringify(next));
      setGuest(next);
    } catch {
      setError("The card can't reach the evening yet.");
    } finally {
      setSavingName(false);
    }
  }

  if (booting || !phase) {
    return <main className="paper" />;
  }

  if (!guest) {
    return (
      <main className="paper">
        <form className="sheet name-form" onSubmit={(event) => void saveName(event)}>
          <p className="kicker">The card</p>
          <label className="prompt" htmlFor="guest-name">
            What should we call you?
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
            required
          />
          {error ? <p className="quiet">{error}</p> : null}
          <button className="text-action" type="submit" disabled={savingName}>
            {savingName ? "One moment" : "That's me"}
          </button>
          <p className="fine">
            What you capture is shared with the couple, and may be shown in the room.
          </p>
        </form>
      </main>
    );
  }

  if (showCapture && focus) {
    return (
      <main className="paper">
        <CaptureView
          quest={focus}
          guestId={guest.id}
          transitionName={`quest-${focus.id}`}
          onClose={() => startTransition(() => setCapturing(false))}
          onSaved={() => {
            startTransition(() => setCapturing(false));
            void load();
          }}
        />
      </main>
    );
  }

  const arrival = QUESTS.filter((quest) => quest.chapter === "arrival");
  const meal = QUESTS.filter((quest) => quest.chapter === "meal");
  const party = QUESTS.filter((quest) => quest.chapter === "party");

  return (
    <main className="paper">
      <div className="sheet">
        <header className="mast">
          <p className="kicker">{phase.title}</p>
          <p className="guest-name">{guest.name}</p>
        </header>
        <div className="card">
          <div className="wells">
            {[...arrival, ...meal].map((quest) => (
              <Well
                key={quest.id}
                quest={quest}
                kind={wellKind(quest, phase, mine)}
                submission={mine.get(quest.id)}
                current={quest.id === focus?.id}
                onOpen={() => openCapture(quest)}
              />
            ))}
          </div>
          <div className="wells wells--pair">
            {party.map((quest) => (
              <Well
                key={quest.id}
                quest={quest}
                kind={wellKind(quest, phase, mine)}
                submission={mine.get(quest.id)}
                current={quest.id === focus?.id}
                onOpen={() => openCapture(quest)}
              />
            ))}
          </div>
        </div>
        <p key={line} className="prompt">
          {line}
        </p>
        {focus ? (
          <button type="button" className="text-action" onClick={() => openCapture(focus)}>
            Open the camera
          </button>
        ) : null}
        {error ? <p className="quiet">{error}</p> : null}
        <p className="fine">Ask before a close portrait. Eight moments, then the phone can rest.</p>
      </div>
    </main>
  );
}

function Well({
  quest,
  kind,
  submission,
  current,
  onOpen,
}: {
  quest: Quest;
  kind: WellKind;
  submission?: Submission;
  current: boolean;
  onOpen: () => void;
}) {
  const className = [
    "well",
    kind === "later" ? "well--later" : "",
    current ? "well--current" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const media = submission ? (
    submission.kind === "photo" ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={submission.url} alt="" />
    ) : (
      <video src={submission.url} muted playsInline preload="metadata" />
    )
  ) : null;

  if (kind === "open") {
    const button = (
      <button type="button" className={className} onClick={onOpen} aria-label={quest.prompt}>
        {media}
      </button>
    );
    if (!current) return button;
    return <ViewTransition name={`quest-${quest.id}`}>{button}</ViewTransition>;
  }

  return (
    <div className={className} aria-hidden={kind === "later"}>
      {media}
      {kind === "filled" ? <span className="seal" aria-hidden /> : null}
    </div>
  );
}
