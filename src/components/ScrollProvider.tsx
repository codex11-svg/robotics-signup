import { useEffect, useRef, type ReactNode } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

interface ScrollProviderProps {
  children: ReactNode;
}

/* Global smooth scroll (Lenis) synced with GSAP ScrollTrigger.
 *
 * - Lenis drives the scroll position; ScrollTrigger reads from it via
 *   scrollerProxy so scroll-based animations stay in sync.
 *   smoothWheel is enabled; touch uses native scrolling on mobile/tablet
 *   (no smooth-touch hack) so the site stays usable on small screens.
 * - When prefers-reduced-motion is enabled, Lenis and ScrollTrigger are not
 *   started at all and the browser's native scroll is used.
 * - Scroll behaviour is forced to "auto" while Lenis is active so CSS smooth
 *   scroll doesn't fight the JS scroller; restored on unmount.
 * - All listeners, ScrollTrigger instances and the Lenes instance are torn
 *   down on unmount / preference change. */
export default function ScrollProvider({ children }: ScrollProviderProps) {
  const lenisRef = useRef<Lenis | null>(null);
  const scrollBehaviorRef = useRef<string>("");

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (prefersReduced.matches) return;

    /* Use native OS momentum scrolling on Android, iOS, tablets, and small screens.
     * Lenis smooth-wheel runs only on desktop fine-pointer devices. */
    const isDesktopFinePointer =
      window.matchMedia("(pointer: fine)").matches &&
      window.matchMedia("(min-width: 1024px)").matches;
    if (!isDesktopFinePointer) return;

    const lenis = new Lenis({
      wrapper: window,
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      smoothKeyboard: true,
      touchMultiplier: 2,
      wheelMultiplier: 1,
      duration: 1.1,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      lerp: 0.1,
      autoRaf: true,
    });
    lenisRef.current = lenis;

    scrollBehaviorRef.current = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = "auto";

    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.scrollerProxy(document.body, {
      scrollTop: () => lenis.scroll,
      scrollLeft: () => 0,
      getBoundingClientRect: () => ({
        top: 0,
        left: 0,
        width: window.innerWidth,
        height: window.innerHeight,
      }),
    });

    const onLenisScroll = () => ScrollTrigger.update();
    lenis.on("scroll", onLenisScroll);

    ScrollTrigger.refresh();

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => {
      if (mq.matches) cleanup();
    };
    mq.addEventListener("change", onChange);

    function cleanup() {
      lenis.off("scroll", onLenisScroll);
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
      lenis.destroy();
      lenisRef.current = null;
      document.documentElement.style.scrollBehavior = scrollBehaviorRef.current;
    }

    return () => {
      mq.removeEventListener("change", onChange);
      cleanup();
    };
  }, []);

  return <>{children}</>;
}
