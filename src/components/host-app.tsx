"use client";

import { useCallback, useEffect, useState } from "react";
import { PHASES, QUESTS, phaseById, type PhaseId } from "@/content/event";
import type { EveningState } from "@/lib/types";

export function HostApp() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<EveningState | null>(null);
  const [busy, setBusy] = useState(false);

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
    } catch {
      setError("The host page can't reach the evening.");
    } finally {
      setBusy(false);
    }
  }

  async function choose(phase: PhaseId) {
    setError(null);
    const response = await fetch("/api/phase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phase }),
    });
    if (!response.ok) {
      setError("The chapter didn't change.");
      return;
    }
    await load();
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

  async function uploadSong(file: File) {
    const body = new FormData();
    body.set("file", file);
    const response = await fetch("/api/audio", { method: "POST", body });
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(payload?.error ?? "That song didn't send.");
      return;
    }
    setError(null);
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

  const phase = state ? phaseById(state.phase) : null;

  return (
    <main className="paper">
      <div className="sheet host">
        <header className="mast">
          <p className="kicker">Host</p>
          {phase ? <p className="guest-name">{phase.title}</p> : null}
        </header>
        <ul className="host-phases">
          {PHASES.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-current={item.id === state?.phase}
                onClick={() => void choose(item.id)}
              >
                <span className="host-phase-title">{item.title}</span>
                <span className="host-phase-meta">{item.locked ? "Phones down" : "Camera open"}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="host-links">
          <a href="/wall">Open the wall</a>
          <a href="/wall?play=premiere">Preview the premiere</a>
        </div>
        <p className="quiet">
          {state?.hasAudio
            ? "A song is ready for the premiere. Clips stay muted under it."
            : "No song yet. The premiere will be silent until you add one you have the right to play."}
        </p>
        <label className="text-action file-action">
          {state?.hasAudio ? "Replace the song" : "Add a song"}
          <input
            type="file"
            accept="audio/mpeg,audio/mp4,audio/wav,audio/aac,.mp3,.m4a,.wav"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void uploadSong(file);
              event.target.value = "";
            }}
          />
        </label>
        {error ? <p className="quiet">{error}</p> : null}
        <ul className="frames">
          {(state?.submissions ?? []).map((submission) => {
            const quest = QUESTS.find((item) => item.id === submission.questId);
            return (
              <li key={submission.id}>
                <div>
                  <p className="who">{submission.guestName}</p>
                  <p className="what">{quest?.prompt ?? "A frame"}</p>
                </div>
                <button
                  type="button"
                  className="text-action"
                  onClick={() => void toggle(submission.id, !submission.hidden)}
                >
                  {submission.hidden ? "Show" : "Hide"}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
