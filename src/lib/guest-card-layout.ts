import type { CSSProperties } from "react";

export const guestHeaderSpace = "max(5.5rem, calc(env(safe-area-inset-top) + 4rem))";

export const guestCardStage: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gridTemplateRows: "minmax(0, 1fr) minmax(5.5rem, auto)",
  paddingTop: guestHeaderSpace,
};

export const guestCardViewport: CSSProperties = {
  placeSelf: "end center",
  width: "84%",
  height: "min(100%, 72dvh)",
  minHeight: 0,
  borderRadius: "1.25rem",
};

export const polaroidMaxWidth = "max-w-[min(18rem,51dvh)]";
