"use client";

import { useEffect, useState } from "react";
import type { Submission } from "@/lib/types";

type VideoCheck = "playable" | "unplayable" | "unchecked";

export function videoRevision(post: Submission) {
  return `${post.id}:${post.createdAt}`;
}

export function useVideoChecks(posts: Submission[]) {
  const [results, setResults] = useState<Record<string, VideoCheck>>({});
  const pending = posts.find((post) => post.kind === "video" && !results[videoRevision(post)]);
  const key = pending && videoRevision(pending);
  const url = pending?.url;

  useEffect(() => {
    if (!key || !url) return;
    const video = document.createElement("video");
    let finished = false;
    const finish = (result: VideoCheck) => {
      if (finished) return;
      finished = true;
      setResults((current) => ({ ...current, [key]: result }));
    };

    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    video.onloadeddata = () => finish("playable");
    video.onerror = () => {
      const code = video.error?.code;
      finish(code === 3 || code === 4 ? "unplayable" : "unchecked");
    };
    const timeout = window.setTimeout(() => finish("unchecked"), 8000);
    video.src = `${url}?inline=1`;
    video.load();
    return () => {
      finished = true;
      window.clearTimeout(timeout);
      video.onloadeddata = null;
      video.onerror = null;
      video.removeAttribute("src");
      video.load();
    };
  }, [key, url]);

  return results;
}
