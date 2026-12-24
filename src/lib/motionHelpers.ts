import { useReducedMotion } from "../hooks/useReducedMotion";

/* Motion props for cards/content blocks.
 * - Entrance is scroll-triggered (whileInView) so below-fold cards animate
 *   only when the user scrolls to them.
 * - Hover/tap use transform-only values (y, scale) to avoid layout thrashing.
 * - Under prefers-reduced-motion all animation is disabled and the element
 *   renders in its final state. */
export function cardMotionProps(): any {
  const reduced = useReducedMotion();
  if (reduced) {
    return { initial: { opacity: 1, y: 0, scale: 1 } };
  }
  return {
    initial: { opacity: 0, y: 40, scale: 0.96 },
    whileInView: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.7, ease: "easeOut" as const },
    },
    viewport: { amount: 0.15 },
    whileHover: { y: -8, scale: 1.03 },
    whileTap: { scale: 0.97 },
  };
}
