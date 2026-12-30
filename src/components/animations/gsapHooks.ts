import { useEffect, useLayoutEffect, RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function isReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function isMobileViewport(): boolean {
  return typeof window !== 'undefined' && window.innerWidth < 768;
}

/**
 * Smooth GSAP fade + upward/horizontal translate or clip-path reveal on scroll.
 * Supports reverse animations when scrolling back up by default (`once: false`).
 * Clears transform/clipPath on forward completion so CSS hover transitions remain conflict-free.
 */
export function useGSAPReveal<T extends HTMLElement>(
  ref: RefObject<T | null>,
  options?: {
    y?: number;
    x?: number;
    scaleFrom?: number;
    duration?: number;
    delay?: number;
    start?: string;
    clipReveal?: boolean;
    once?: boolean;
  }
) {
  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el || isReducedMotion()) return;

    const {
      y = 22,
      x = 0,
      scaleFrom = 1,
      duration = 0.8,
      delay = 0,
      start = 'top 90%',
      clipReveal = false,
      once = false,
    } = options || {};

    const responsiveY = isMobileViewport() ? Math.min(y, 16) : y;
    const responsiveX = isMobileViewport() ? Math.round(x * 0.65) : x;
    const triggerConfig: ScrollTrigger.Vars = once
      ? { trigger: el, start, once: true }
      : { trigger: el, start, toggleActions: 'play none none reverse' };

    const ctx = gsap.context(() => {
      if (clipReveal) {
        gsap.fromTo(
          el,
          {
            clipPath: 'inset(8% 0% 8% 0%)',
            opacity: 0,
          },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            opacity: 1,
            duration: 0.92,
            delay,
            ease: 'power3.out',
            clearProps: 'clipPath',
            scrollTrigger: triggerConfig,
          }
        );
      } else {
        gsap.fromTo(
          el,
          { y: responsiveY, x: responsiveX, scale: scaleFrom, opacity: 0 },
          {
            y: 0,
            x: 0,
            scale: 1,
            opacity: 1,
            duration,
            delay,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: triggerConfig,
          }
        );
      }
    }, el);

    return () => ctx.revert();
  }, [
    ref,
    options?.y,
    options?.x,
    options?.scaleFrom,
    options?.duration,
    options?.delay,
    options?.start,
    options?.clipReveal,
    options?.once,
  ]);
}

/**
 * Scroll-triggered cinematic image curtain reveal with subtle inner image scale settle.
 * Supports reverse animation when scrolling back up.
 */
export function useImageReveal<T extends HTMLElement>(
  wrapRef: RefObject<T | null>,
  options?: {
    duration?: number;
    delay?: number;
    start?: string;
    scaleFrom?: number;
    once?: boolean;
  }
) {
  useIsomorphicLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || isReducedMotion()) return;

    const {
      duration = 0.98,
      delay = 0,
      start = 'top 88%',
      scaleFrom = 1.07,
      once = false,
    } = options || {};

    const triggerConfig: ScrollTrigger.Vars = once
      ? { trigger: wrap, start, once: true }
      : { trigger: wrap, start, toggleActions: 'play none none reverse' };

    const ctx = gsap.context(() => {
      const innerImg = wrap.querySelector('img');

      gsap.fromTo(
        wrap,
        {
          clipPath: 'inset(9% 0% 9% 0%)',
          opacity: 0,
        },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          opacity: 1,
          duration,
          delay,
          ease: 'power3.out',
          clearProps: 'clipPath',
          scrollTrigger: triggerConfig,
        }
      );

      if (innerImg) {
        gsap.fromTo(
          innerImg,
          { scale: scaleFrom },
          {
            scale: 1,
            duration: duration + 0.14,
            delay,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: triggerConfig,
          }
        );
      }
    }, wrap);

    return () => ctx.revert();
  }, [
    wrapRef,
    options?.duration,
    options?.delay,
    options?.start,
    options?.scaleFrom,
    options?.once,
  ]);
}

/**
 * Masked line-by-line text reveal for `[data-reveal-line]` elements (and optional `[data-reveal-eyebrow]`).
 * Supports reverse animations when scrolling back up.
 */
export function useTextReveal<T extends HTMLElement>(
  containerRef: RefObject<T | null>,
  options?: {
    stagger?: number;
    duration?: number;
    delay?: number;
    start?: string;
    once?: boolean;
  }
) {
  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || isReducedMotion()) return;

    const {
      stagger = 0.085,
      duration = 0.82,
      delay = 0,
      start = 'top 90%',
      once = false,
    } = options || {};

    const triggerConfig: ScrollTrigger.Vars = once
      ? { trigger: container, start, once: true }
      : { trigger: container, start, toggleActions: 'play none none reverse' };

    const ctx = gsap.context(() => {
      const lines = container.querySelectorAll('[data-reveal-line]');
      const eyebrows = container.querySelectorAll('[data-reveal-eyebrow]');

      if (eyebrows.length) {
        gsap.fromTo(
          eyebrows,
          { y: 10, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.58,
            delay,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: triggerConfig,
          }
        );
      }

      if (lines.length) {
        gsap.fromTo(
          lines,
          { yPercent: 108, opacity: 0.15 },
          {
            yPercent: 0,
            opacity: 1,
            duration,
            delay: eyebrows.length ? delay + 0.05 : delay,
            stagger,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: triggerConfig,
          }
        );
      }
    }, container);

    return () => ctx.revert();
  }, [
    containerRef,
    options?.stagger,
    options?.duration,
    options?.delay,
    options?.start,
    options?.once,
  ]);
}

/**
 * Architectural horizontal rule / divider reveal (`scaleX: 0 -> 1`).
 * Supports reverse animation when scrolling back up.
 */
export function useLineReveal<T extends HTMLElement>(
  lineRef: RefObject<T | null>,
  options?: {
    duration?: number;
    delay?: number;
    start?: string;
    once?: boolean;
  }
) {
  useIsomorphicLayoutEffect(() => {
    const el = lineRef.current;
    if (!el || isReducedMotion()) return;

    const {
      duration = 0.85,
      delay = 0,
      start = 'top 92%',
      once = false,
    } = options || {};

    const triggerConfig: ScrollTrigger.Vars = once
      ? { trigger: el, start, once: true }
      : { trigger: el, start, toggleActions: 'play none none reverse' };

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { scaleX: 0, transformOrigin: 'left center' },
        {
          scaleX: 1,
          duration,
          delay,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: triggerConfig,
        }
      );
    }, el);

    return () => ctx.revert();
  }, [lineRef, options?.duration, options?.delay, options?.start, options?.once]);
}

/**
 * Restrained scroll-scrubbed vertical parallax within an overflow-hidden parent.
 * Scales smoothly on mobile so motion stays subtle without clipping.
 */
export function useParallax<T extends HTMLElement>(
  targetRef: RefObject<T | null>,
  options?: {
    yPercent?: number;
    start?: string;
    end?: string;
  }
) {
  useIsomorphicLayoutEffect(() => {
    const el = targetRef.current;
    if (!el || isReducedMotion()) return;

    const {
      yPercent = -6,
      start = 'top bottom',
      end = 'bottom top',
    } = options || {};

    const responsiveYPercent = isMobileViewport() ? yPercent * 0.55 : yPercent;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { yPercent: -responsiveYPercent * 0.5 },
        {
          yPercent: responsiveYPercent * 0.5,
          ease: 'none',
          scrollTrigger: {
            trigger: el.parentElement || el,
            start,
            end,
            scrub: 0.6,
          },
        }
      );
    }, el);

    return () => ctx.revert();
  }, [targetRef, options?.yPercent, options?.start, options?.end]);
}

/**
 * Staggered children reveal using `[data-stagger-item]` selector.
 * Supports reverse animation on scroll up and optional `individualTrigger` for tall grids.
 * Clears transform after completion so card hover transforms never conflict.
 */
export function useStaggerReveal<T extends HTMLElement>(
  containerRef: RefObject<T | null>,
  options?: {
    y?: number;
    scaleFrom?: number;
    stagger?: number;
    duration?: number;
    start?: string;
    selector?: string;
    once?: boolean;
    individualTrigger?: boolean;
  }
) {
  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || isReducedMotion()) return;

    const {
      y = 24,
      scaleFrom = 1,
      stagger = 0.085,
      duration = 0.78,
      start = 'top 89%',
      selector = '[data-stagger-item]',
      once = false,
      individualTrigger = false,
    } = options || {};

    const responsiveY = isMobileViewport() ? Math.min(y, 16) : y;

    const ctx = gsap.context(() => {
      const items = Array.from(container.querySelectorAll<HTMLElement>(selector));
      if (!items.length) return;

      if (individualTrigger) {
        items.forEach((item, index) => {
          const triggerConfig: ScrollTrigger.Vars = once
            ? { trigger: item, start, once: true }
            : { trigger: item, start, toggleActions: 'play none none reverse' };

          gsap.fromTo(
            item,
            { y: responsiveY, scale: scaleFrom, opacity: 0 },
            {
              y: 0,
              scale: 1,
              opacity: 1,
              duration,
              delay: (index % 2) * Math.min(stagger, 0.08),
              ease: 'power3.out',
              clearProps: 'transform',
              scrollTrigger: triggerConfig,
            }
          );
        });
      } else {
        const triggerConfig: ScrollTrigger.Vars = once
          ? { trigger: container, start, once: true }
          : { trigger: container, start, toggleActions: 'play none none reverse' };

        gsap.fromTo(
          items,
          { y: responsiveY, scale: scaleFrom, opacity: 0 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration,
            stagger,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: triggerConfig,
          }
        );
      }
    }, container);

    return () => ctx.revert();
  }, [
    containerRef,
    options?.y,
    options?.scaleFrom,
    options?.stagger,
    options?.duration,
    options?.start,
    options?.selector,
    options?.once,
    options?.individualTrigger,
  ]);
}

/**
 * Scroll-triggered numeric counter animation.
 */
export function useCountUp<T extends HTMLElement>(
  elRef: RefObject<T | null>,
  endValue: number,
  decimals = 0,
  duration = 1.0
) {
  useIsomorphicLayoutEffect(() => {
    const el = elRef.current;
    if (!el) return;

    if (isReducedMotion()) {
      el.textContent = endValue.toFixed(decimals);
      return;
    }

    const counter = { val: 0 };
    const ctx = gsap.context(() => {
      gsap.to(counter, {
        val: endValue,
        duration,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 94%',
          toggleActions: 'play none none reverse',
        },
        onUpdate: () => {
          el.textContent = counter.val.toFixed(decimals);
        },
      });
    }, el);

    return () => ctx.revert();
  }, [elRef, endValue, decimals, duration]);
}

/**
 * Subtle magnetic hover interaction on desktop fine-pointer devices.
 */
export function useMagneticEffect<T extends HTMLElement>(
  ref: RefObject<T | null>,
  strength = 0.16
) {
  useEffect(() => {
    const el = ref.current;
    if (!el || isReducedMotion()) return;
    const isFinePointer = window.matchMedia(
      '(hover: hover) and (pointer: fine)'
    ).matches;
    if (!isFinePointer) return;

    const quickX = gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3.out' });
    const quickY = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' });

    const onMouseMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const relX = e.clientX - (rect.left + rect.width / 2);
      const relY = e.clientY - (rect.top + rect.height / 2);
      const maxOffset = 4.5;
      quickX(Math.max(-maxOffset, Math.min(maxOffset, relX * strength)));
      quickY(Math.max(-maxOffset, Math.min(maxOffset, relY * strength)));
    };

    const onMouseLeave = () => {
      quickX(0);
      quickY(0);
    };

    el.addEventListener('mousemove', onMouseMove);
    el.addEventListener('mouseleave', onMouseLeave);

    return () => {
      el.removeEventListener('mousemove', onMouseMove);
      el.removeEventListener('mouseleave', onMouseLeave);
      gsap.set(el, { clearProps: 'transform' });
    };
  }, [ref, strength]);
}
