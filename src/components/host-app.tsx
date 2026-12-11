"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WeddingMonogram } from "@/components/wedding-masthead";
import { SELFIE } from "@/content/event";
import { PHOTO_DWELL } from "@/lib/dwell";
import { useVideoChecks, videoRevision } from "@/lib/video-playback";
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
        setError(payload?.error ?? "Incorrect PIN. Try again.");
        return;
      }
      setAuthed(true);
      await load();
    } catch {
      setError("Couldn’t connect to the host page. Try again.");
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
      setError("Couldn’t update the photo duration. Try again.");
      await load();
      return;
    }
    await load();
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this post permanently? This removes it from the guest Wall and TV Wall.")) return;
    setError(null);
    const response = await fetch(`/api/submissions/${id}`, { method: "DELETE" });
    if (!response.ok) {
      setError("Couldn’t delete this post. Try again.");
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
      setError("Couldn’t update the visibility of this post. Try again.");
      return;
    }
    await load();
  }

  const frames = (state?.submissions ?? []).filter((item) => item.questId !== SELFIE.id);
  const videoChecks = useVideoChecks(authed ? frames : []);

  if (authed === null) return <main className="festive-stage min-h-dvh" />;

  if (!authed) {
    return (
      <main className="festive-stage flex min-h-dvh flex-col">
        <header className="festive-banner flex justify-center px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-4">
          <WeddingMonogram />
        </header>
        <div className="grid flex-1 place-items-center p-5">
          <Card className="festive-panel w-full max-w-sm rounded-none ring-0">
            <CardHeader>
              <h1 className="festive-heading text-3xl">Host sign in</h1>
              <CardDescription>Enter the PIN to manage the wedding Wall.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="flex flex-col gap-4" onSubmit={(event) => void login(event)}>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="pin">Host PIN</Label>
                  <Input
                    id="pin"
                    className="h-11 bg-background text-base"
                    value={pin}
                    onChange={(event) => setPin(event.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                    type="password"
                  />
                </div>
                {error ? <p role="alert" className="rounded-md bg-[var(--wedding-paper)] px-3 py-2 text-sm text-destructive">{error}</p> : null}
                <Button type="submit" className="festive-action min-h-11" disabled={busy || pin.length === 0}>
                  Sign in
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  const seconds = state?.photoSeconds ?? PHOTO_DWELL.fallback;

  return (
    <main className="festive-stage min-h-dvh">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-5 py-8">
        <div className="flex items-center justify-between gap-4">
          <h1 className="festive-heading text-4xl">Host</h1>
          <Button variant="outline" className="min-h-11 text-primary" render={<a href="/wall" />}>
            Open the wall
          </Button>
        </div>
        <Card className="festive-panel gap-3 rounded-none px-4 py-4 ring-0">
          <CardHeader className="px-0">
            <CardTitle className="festive-heading text-xl">Time per photo on the TV Wall</CardTitle>
            <CardDescription>Each photo stays up for {seconds} seconds. Videos play to the end.</CardDescription>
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
        {error ? <p role="alert" className="rounded-md bg-[var(--wedding-paper)] px-3 py-2 text-sm text-destructive">{error}</p> : null}
        <Card className="festive-panel gap-3 rounded-none px-4 py-4 ring-0">
          <CardHeader className="px-0">
            <CardTitle className="festive-heading text-xl">Photo and video submissions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 px-0">
            {frames.length === 0 && <p className="text-sm text-muted-foreground">{state ? "No photos or videos yet." : "Loading submissions…"}</p>}
            {frames.map((submission) => (
              <div key={submission.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 last:border-0">
                <div className="min-w-0 flex-1 basis-36">
                  <p className="text-sm font-medium">{submission.guestName}</p>
                  <p className="text-sm break-words text-muted-foreground">{submission.prompt || (submission.kind === "video" ? "A video" : "A photo")}</p>
                  {videoChecks[videoRevision(submission)] === "unplayable" && (
                    <p className="text-sm font-medium text-destructive">This browser couldn’t play the video. The TV Wall skips posts marked unplayable.</p>
                  )}
                  {videoChecks[videoRevision(submission)] === "unchecked" && (
                    <p className="text-sm text-muted-foreground">Video playback couldn’t be verified.</p>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => void toggle(submission.id, !submission.hidden)}>
                    {submission.hidden ? "Show" : "Hide"}
                  </Button>
                  <Button type="button" variant="destructive" size="sm" className="min-h-11" onClick={() => void remove(submission.id)}>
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
