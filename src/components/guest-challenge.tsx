"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";

type Turnstile = {
  render: (node: HTMLElement, options: {
    sitekey: string;
    callback: (token: string) => void;
    "expired-callback": () => void;
    "error-callback": () => void;
    size: "flexible";
  }) => string;
  remove: (id: string) => void;
};

export const challengeSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export function GuestChallenge({ onToken }: { onToken: (token: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const turnstile = (window as Window & { turnstile?: Turnstile }).turnstile;
    if (!ready || !turnstile || !container.current || !challengeSiteKey) return;
    const widget = turnstile.render(container.current, {
      sitekey: challengeSiteKey,
      size: "flexible",
      callback: (token) => { setFailed(false); onToken(token); },
      "expired-callback": () => onToken(""),
      "error-callback": () => { setFailed(true); onToken(""); },
    });
    return () => turnstile.remove(widget);
  }, [ready, onToken]);

  if (!challengeSiteKey) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setReady(true)} onError={() => setFailed(true)} />
      <div ref={container} />
      {failed && <p role="alert" className="text-sm">Verification could not load. Refresh the page to try again.</p>}
    </>
  );
}
