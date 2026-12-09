"use client";
import { useLayoutEffect, type RefObject } from "react";
import gsap from "gsap";

/** One orchestrated entrance per view; skipped for reduced-motion users. */
export function useReveal(ref: RefObject<HTMLElement | null>, dep: unknown) {
  useLayoutEffect(() => {
    if (!ref.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => { gsap.from(".reveal", { y: 22, opacity: 0, duration: 0.55, stagger: 0.07, ease: "power3.out", clearProps: "all" }); }, ref);
    return () => ctx.revert();
  }, [ref, dep]);
}
