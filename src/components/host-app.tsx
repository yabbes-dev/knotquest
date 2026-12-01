"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

  async function remove(id: string) {
    if (!window.confirm("Delete this photo? It can't be brought back.")) return;
    setError(null);
    const response = await fetch(`/api/submissions/${id}`, { method: "DELETE" });
    if (!response.ok) {
      setError("That photo stayed where it was.");
      return;
    }
    setState((current) =>
      current
        ? { ...current, submissions: current.submissions.filter((item) => item.id !== id) }
        : current,
    );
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

  if (authed === null) return <main className="min-h-dvh bg-background" />;

  if (!authed) {
    return (
      <main className="wedding-stripe flex min-h-dvh items-center justify-center p-6">
        <Card className="w-full max-w-sm rounded-sm border shadow-none ring-0">
          <CardHeader>
            <CardTitle>Host</CardTitle>
            <CardDescription>The pin for the evening.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-4" onSubmit={(event) => void login(event)}>
              <div className="flex flex-col gap-2">
                <Label htmlFor="pin">Pin</Label>
                <Input
                  id="pin"
                  value={pin}
                  onChange={(event) => setPin(event.target.value)}
                  inputMode="numeric"
                  autoComplete="off"
                  type="password"
                />
              </div>
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
              <Button type="submit" disabled={busy || pin.length === 0}>
                Open
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    );
  }

  const frames = (state?.submissions ?? []).filter((item) => item.questId !== SELFIE.id);
  const seconds = state?.photoSeconds ?? PHOTO_DWELL.fallback;

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-5 py-8">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-heading text-4xl font-medium">Host</h1>
          <Button variant="outline" render={<a href="/wall" />}>
            Open the wall
          </Button>
        </div>
        <Card className="gap-3 rounded-none border-0 border-t bg-transparent py-4 shadow-none ring-0">
          <CardHeader className="px-0">
            <CardTitle className="text-2xl">Photo timer</CardTitle>
            <CardDescription>Each photo stays up for {seconds} seconds. A video plays through.</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2 px-0">
            <Button type="button" variant="outline" disabled={!state || seconds <= PHOTO_DWELL.min} onClick={() => void setDwell(seconds - 1)}>
              Shorter
            </Button>
            <Button type="button" variant="outline" disabled={!state || seconds >= PHOTO_DWELL.max} onClick={() => void setDwell(seconds + 1)}>
              Longer
            </Button>
          </CardContent>
        </Card>
        <Card className="gap-3 rounded-none border-0 border-t bg-transparent py-4 shadow-none ring-0">
          <CardHeader className="px-0">
            <CardTitle className="text-2xl">Reminders</CardTitle>
            <CardDescription>iPhones only get the panel alert after the page is added to the Home Screen.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 px-0">
            {NUDGES.map((item) => (
              <Button key={item.id} type="button" variant="secondary" className="h-auto min-h-11 justify-start whitespace-normal py-2 text-left" disabled={sending !== null} onClick={() => void sendNudge(item.id)}>
                {sending === item.id ? "Sending" : item.text}
              </Button>
            ))}
            {sentNote ? <p className="text-sm text-muted-foreground">{sentNote}</p> : null}
          </CardContent>
        </Card>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Card className="gap-3 rounded-none border-0 border-t bg-transparent py-4 shadow-none ring-0">
          <CardHeader className="px-0">
            <CardTitle className="text-2xl">Photos</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 px-0">
            {frames.map((submission) => (
              <div key={submission.id} className="flex items-center justify-between gap-3 border-b py-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{submission.guestName}</p>
                  <p className="truncate text-sm text-muted-foreground">{submission.prompt || "A photo"}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => void toggle(submission.id, !submission.hidden)}>
                    {submission.hidden ? "Show" : "Hide"}
                  </Button>
                  <Button type="button" variant="destructive" size="sm" onClick={() => void remove(submission.id)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
