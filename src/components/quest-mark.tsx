import type { ReactNode } from "react";

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function QuestMark({ id }: { id: string }) {
  return (
    <svg className="well-mark" width="70" height="90" viewBox="0 0 80 104" aria-hidden="true">
      {scenes[id] ?? scenes.custom}
    </svg>
  );
}

const scenes: Record<string, ReactNode> = {
  glance: (
    <>
      <ellipse cx="40" cy="52" rx="26" ry="34" {...line} fill="rgba(63, 74, 52, 0.12)" />
      <circle cx="40" cy="44" r="13" {...line} fill="#f3eee6" />
      <path d="M28 40c2-12 22-14 26-2" {...line} fill="rgba(63, 74, 52, 0.2)" />
      <circle cx="35" cy="46" r="1.2" fill="#2a2420" />
      <circle cx="46" cy="46" r="1.2" fill="#2a2420" />
      <path d="M40 48v6" {...line} />
      <path d="M34 60c3 3 9 3 12 0" {...line} />
      <path d="M24 84c4-16 10-22 16-22s12 6 16 22" {...line} />
    </>
  ),
  hands: (
    <>
      <path
        d="M12 68c0-12 10-16 18-12l16 6c8 3 8 12 1 15l-18 8c-12 5-17-2-17-17z"
        {...line}
        fill="rgba(63, 74, 52, 0.18)"
      />
      <path d="M30 56c1-10 5-14 7-14s5 6 4 14M38 54c1-12 5-16 7-16s5 8 4 16" {...line} />
      <path
        d="M68 80c0-12-12-18-20-12l-16 8c-8 4-6 13 2 15l20 6c10 3 14-4 14-17z"
        {...line}
        fill="#f3eee6"
      />
      <path d="M36 74c2 8 6 10 8 10s5-4 4-12" {...line} />
      <circle cx="42" cy="50" r="3.2" fill="none" stroke="#a65d45" strokeWidth="1.6" />
      <circle cx="42" cy="50" r="1.1" fill="#a65d45" />
    </>
  ),
  shoes: (
    <>
      <path d="M8 28h64M16 28l5 18M64 28l-5 18" {...line} />
      <path
        d="M12 60c0-7 8-11 16-11h14c8 0 14 4 15 9 1 4-2 7-7 7H20c-5 0-8-2-8-5z"
        {...line}
        fill="rgba(63, 74, 52, 0.22)"
      />
      <path d="M12 65h8v7h-6c-2 0-3-2-2-5z" fill="#2a2420" />
      <path
        d="M26 76c0-7 8-11 16-11h16c8 0 15 4 16 9 1 4-2 7-7 7H34c-5 0-8-2-8-5z"
        {...line}
        fill="#f3eee6"
      />
      <path d="M26 81h9v8h-7c-2 0-3-2-2-6z" fill="#2a2420" />
    </>
  ),
  toast: (
    <>
      <path d="M18 22h18l-2 26c-1 9-5 14-7 14s-6-5-7-14z" {...line} fill="rgba(63, 74, 52, 0.16)" />
      <path d="M27 62v18M19 80h16" {...line} />
      <path d="M44 28h18l-2 24c-1 9-5 14-7 14s-6-5-7-14z" {...line} fill="rgba(166, 93, 69, 0.2)" />
      <path d="M53 66v16M45 82h16" {...line} />
      <path d="M38 18l1-7M43 16l5-3" stroke="#a65d45" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  laugh: (
    <>
      <circle cx="40" cy="50" r="28" {...line} fill="rgba(63, 74, 52, 0.12)" />
      <path d="M24 46c4-7 10-7 12 0M44 46c4-7 10-7 12 0" {...line} />
      <path d="M27 60c5 14 21 14 26 0" {...line} />
      <path d="M31 62c3 8 15 8 18 0" {...line} fill="rgba(166, 93, 69, 0.35)" />
    </>
  ),
  custom: (
    <>
      <path d="M18 18h30l14 14v52H18z" {...line} fill="#f3eee6" />
      <path d="M48 18v14h14" {...line} fill="rgba(63, 74, 52, 0.16)" />
      <path d="M28 48h20M28 58h14" {...line} />
      <path d="M22 86l36-14" {...line} />
      <path d="M22 86l-7 5 9-2z" fill="#a65d45" stroke="#2a2420" strokeWidth="1.3" strokeLinejoin="round" />
    </>
  ),
};
