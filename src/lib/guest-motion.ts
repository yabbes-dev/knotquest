import { useGSAP } from "@gsap/react";
import gsap from "gsap";

gsap.registerPlugin(useGSAP);

export const motionAllowed = "(prefers-reduced-motion: no-preference)";
export { gsap, useGSAP };
