"use client";

import { useCallback, useEffect, useState } from "react";
import { NUDGES, SELFIE } from "@/content/event";
import { PHOTO_DWELL } from "@/lib/dwell";
import type { EveningState } from "@/lib/types";

export function HostApp() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<EveningState | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  const [sentNote, setSentNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await fetch("/api/state", { cache: "no-store" });
    if (!response.ok) return;
    setState((await response.json()) as EveningState);
  }, []);

  useEffect(() => {
    let stop = false;
    fetch("/api/host/session", { cache: "no-store" })
      .then(async (response) => {
        if (stop) return;
        const ok = response.ok;
        setAuthed(ok);
        if (!ok) return;
        const evening = await fetch("/api/state", { cache: "no-store" });
        if (evening.ok && !stop) setState((await evening.json()) as EveningState);
      })
      .catch(() => {
        if (!stop) setAuthed(false);
      });
    return () => {
      stop = true;
    };
  }, []);

  useEffect(() => {
    if (!authed) return;
    const timer = window.setInterval(() => void load(), 4000);
    return () => window.clearInterval(timer);
  }, [authed, load]);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/host/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? "That pin doesn't open it.");
        return;
      }
      setAuthed(true);
      await load();
    } catch {
      setError("The host page can't reach the evening.");
    } finally {
      setBusy(false);
    }
  }

  async function setDwell(seconds: number) {
    if (!state) return;
    setError(null);
    setState({ ...state, photoSeconds: seconds });
    const response = await fetch("/api/photo-seconds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seconds }),
    });
    if (!response.ok) {
      setError("The timer didn't change.");
      await load();
      return;
    }
    await load();
  }

  async function sendNudge(id: string) {
    setSending(id);
    setError(null);
    setSentNote(null);
    try {
      const response = await fetch("/api/nudge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) {
        setError("That reminder didn't send.");
        return;
      }
      setSentNote("Sent. Open cards show it, and phones that allowed notifications get it there too.");
      await load();
    } finally {
      setSending(null);
    }
  }

  async function toggle(id: string, hidden: boolean) {
    const response = await fetch(`/api/submissions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hidden }),
    });
    if (!response.ok) {
      setError("That frame stayed where it was.");
      return;
    }
    await load();
  }

  if (authed === null) return <main className="paper" />;

  if (!authed) {
    return (
      <main className="paper">
        <form className="sheet pin-form" onSubmit={(event) => void login(event)}>
          <p className="kicker">Host</p>
          <label className="prompt" htmlFor="pin">
            The pin for the evening.
          </label>
          <input
            id="pin"
            className="pin-input"
            value={pin}
            onChange={(event) => setPin(event.target.value)}
            inputMode="numeric"
            autoComplete="off"
            type="password"
          />
          {error ? <p className="quiet">{error}</p> : null}
          <button className="text-action" type="submit" disabled={busy || pin.length === 0}>
            Open
          </button>
        </form>
      </main>
    );
  }

  const frames = (state?.submissions ?? []).filter((item) => item.questId !== SELFIE.id);
  const seconds = state?.photoSeconds ?? PHOTO_DWELL.fallback;

  return (
    <main className="paper">
      <div className="sheet host">
        <header className="mast">
          <p className="kicker">Host</p>
        </header>
        <div className="host-links">
          <a href="/wall">Open the wall</a>
        </div>
        <div className="dwell">
          <p className="quiet">Each photo stays up for</p>
          <div className="dwell-row">
            <button
              type="button"
              className="text-action"
              disabled={!state || seconds <= PHOTO_DWELL.min}
              onClick={() => void setDwell(seconds - 1)}
            >
              Shorter
            </button>
            <p className="dwell-value">{seconds} seconds</p>
            <button
              type="button"
              className="text-action"
              disabled={!state || seconds >= PHOTO_DWELL.max}
              onClick={() => void setDwell(seconds + 1)}
            >
              Longer
            </button>
          </div>
          <p className="fine">A video plays through.</p>
        </div>
        <div className="nudges">
          <p className="quiet">Remind everyone with the card open</p>
          <ul className="nudge-list">
            {NUDGES.map((item) => (
              <li key={item.id}>
                <button type="button" disabled={sending !== null} onClick={() => void sendNudge(item.id)}>
                  {sending === item.id ? "Sending" : item.text}
                </button>
              </li>
            ))}
          </ul>
          <p className="fine">
            iPhones only get the panel alert after the page is added to the Home Screen.
          </p>
          {sentNote ? <p className="fine">{sentNote}</p> : null}
        </div>
        {error ? <p className="quiet">{error}</p> : null}
        <ul className="frames">
          {frames.map((submission) => (
            <li key={submission.id}>
              <div>
                <p className="who">{submission.guestName}</p>
                <p className="what">{submission.prompt || "A photo"}</p>
              </div>
              <button
                type="button"
                className="text-action"
                onClick={() => void toggle(submission.id, !submission.hidden)}
              >
                {submission.hidden ? "Show" : "Hide"}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
