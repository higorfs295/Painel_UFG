/** Quem pediu menos movimento ao sistema vê o estado final direto. */
export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
