import { useEffect, useRef, useState } from "react";

export function prefersReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useScrollProgress() {
  const [state, setState] = useState({ progress: 0, scrollY: 0, isScrolled: false });

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    let frame = 0;
    const update = () => {
      frame = 0;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0;
      setState({ progress, scrollY, isScrolled: scrollY > 10 });
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return state;
}

export function useRevealOnScroll(delayMs = 0) {
  const ref = useRef(null);
  const canObserve =
    typeof window !== "undefined" &&
    typeof window.IntersectionObserver !== "undefined" &&
    !prefersReducedMotion();

  const [visible, setVisible] = useState(!canObserve);

  useEffect(() => {
    if (!canObserve || visible) return undefined;
    const node = ref.current;
    if (!node) {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [canObserve, visible]);

  return {
    ref,
    visible,
    style: delayMs ? { transitionDelay: `${delayMs}ms` } : undefined
  };
}

