import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowUpRight } from 'lucide-react';

type CursorMode = 'default' | 'link' | 'view' | 'text';
type CursorSurfaceTheme = 'dark' | 'light' | 'yellow';

function detectCursorSupport(): boolean {
  if (typeof window === 'undefined') return false;
  const finePointerAndHover = window.matchMedia(
    '(hover: hover) and (pointer: fine)'
  ).matches;
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;
  return finePointerAndHover && !coarsePointer && !reducedMotion;
}

function resolveCursorState(target: Element | null): {
  mode: CursorMode;
  theme: CursorSurfaceTheme;
  onYellowButton: boolean;
} {
  if (!target) {
    return { mode: 'default', theme: 'dark', onYellowButton: false };
  }

  const themedAncestor = target.closest('[data-cursor-theme]');
  const rawTheme = themedAncestor?.getAttribute('data-cursor-theme');
  const theme: CursorSurfaceTheme =
    rawTheme === 'light' || rawTheme === 'yellow' ? rawTheme : 'dark';

  const buttonKind = target
    .closest('[data-cursor-button]')
    ?.getAttribute('data-cursor-button');
  const onYellowButton =
    buttonKind === 'yellow' || (theme === 'yellow' && buttonKind !== 'dark');

  /* 1. Native I-beam text cursor on inputs, textareas & editable controls */
  const textControl = target.closest(
    'input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"], [data-cursor="text"]'
  );
  if (textControl) {
    return { mode: 'text', theme, onYellowButton: false };
  }

  /* 2. Explicit [data-cursor] & interactive buttons/links */
  const explicitCursorEl = target.closest('[data-cursor]');
  const interactiveEl = target.closest(
    'a[href], button:not(:disabled), [role="button"], [role="menuitem"], [role="combobox"], [role="option"], summary'
  );

  if (
    explicitCursorEl &&
    (!interactiveEl || interactiveEl.contains(explicitCursorEl))
  ) {
    const attr = explicitCursorEl.getAttribute('data-cursor');
    if (attr === 'view') {
      return { mode: 'view', theme, onYellowButton: false };
    }
    if (attr === 'link') {
      return { mode: 'link', theme, onYellowButton };
    }
    if (attr === 'default') {
      return { mode: 'default', theme, onYellowButton: false };
    }
  }

  if (interactiveEl) {
    const interactiveAttr = interactiveEl.getAttribute('data-cursor');
    if (interactiveAttr === 'view') {
      return { mode: 'view', theme, onYellowButton: false };
    }
    return { mode: 'link', theme, onYellowButton };
  }

  if (explicitCursorEl) {
    const attr = explicitCursorEl.getAttribute('data-cursor');
    if (attr === 'view') {
      return { mode: 'view', theme, onYellowButton: false };
    }
    if (attr === 'link') {
      return { mode: 'link', theme, onYellowButton };
    }
  }

  return { mode: 'default', theme, onYellowButton: false };
}

export function CustomCursor() {
  const [isSupported, setIsSupported] = useState(false);

  /* 1:1 Instant Precision Core Dot + Click Ripple */
  const dotPosRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const rippleRef = useRef<HTMLDivElement | null>(null);

  /* Smooth Trailing Signature Yellow Ring + Editorial VIEW Lens */
  const ringPosRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const viewBadgeRef = useRef<HTMLDivElement | null>(null);

  const activeModeRef = useRef<CursorMode>('default');
  const activeThemeRef = useRef<CursorSurfaceTheme>('dark');
  const activeYellowBtnRef = useRef(false);
  const hasPointerEnteredRef = useRef(false);
  const lastCoordsRef = useRef({ x: -100, y: -100 });

  useEffect(() => {
    const fineMq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const coarseMq = window.matchMedia('(pointer: coarse)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');

    const syncSupport = () => {
      const supported = detectCursorSupport();
      setIsSupported(supported);
      if (!supported) {
        document.documentElement.classList.remove('by-custom-cursor-active');
      }
    };

    syncSupport();

    fineMq.addEventListener('change', syncSupport);
    coarseMq.addEventListener('change', syncSupport);
    motionMq.addEventListener('change', syncSupport);

    return () => {
      fineMq.removeEventListener('change', syncSupport);
      coarseMq.removeEventListener('change', syncSupport);
      motionMq.removeEventListener('change', syncSupport);
      document.documentElement.classList.remove('by-custom-cursor-active');
    };
  }, []);

  useEffect(() => {
    if (!isSupported) return;

    const dotPosEl = dotPosRef.current;
    const dotEl = dotRef.current;
    const rippleEl = rippleRef.current;
    const ringPosEl = ringPosRef.current;
    const ringEl = ringRef.current;
    const viewBadgeEl = viewBadgeRef.current;

    if (
      !dotPosEl ||
      !dotEl ||
      !rippleEl ||
      !ringPosEl ||
      !ringEl ||
      !viewBadgeEl
    ) {
      return;
    }

    document.documentElement.classList.add('by-custom-cursor-active');

    const ctx = gsap.context(() => {
      gsap.set([dotPosEl, ringPosEl], { x: -120, y: -120, autoAlpha: 0 });
      gsap.set(dotEl, {
        scale: 1,
        autoAlpha: 1,
        backgroundColor: '#F8C311',
      });
      gsap.set(rippleEl, {
        scale: 0.4,
        autoAlpha: 0,
      });
      gsap.set(ringEl, {
        width: 36,
        height: 36,
        scale: 1,
        autoAlpha: 1,
        borderWidth: 1.5,
        borderColor: 'rgba(248, 195, 17, 0.85)',
        backgroundColor: 'rgba(248, 195, 17, 0.05)',
      });
      gsap.set(viewBadgeEl, {
        scale: 0.45,
        autoAlpha: 0,
      });
    });

    const ringQuickX = gsap.quickTo(ringPosEl, 'x', {
      duration: 0.2,
      ease: 'power3.out',
    });
    const ringQuickY = gsap.quickTo(ringPosEl, 'y', {
      duration: 0.2,
      ease: 'power3.out',
    });

    const applyVisualState = (
      mode: CursorMode,
      theme: CursorSurfaceTheme,
      onYellowButton: boolean
    ) => {
      activeModeRef.current = mode;
      activeThemeRef.current = theme;
      activeYellowBtnRef.current = onYellowButton;

      /* Stay signature Brand Yatra Yellow on dark & light surfaces;
         invert cleanly to deep obsidian only on yellow surfaces/buttons for contrast */
      const onSolidYellow = onYellowButton || theme === 'yellow';
      const coreColor = onSolidYellow ? '#0D0D0D' : '#F8C311';
      const coreShadow =
        theme === 'light' && !onSolidYellow
          ? '0 0 0 1px rgba(13, 13, 13, 0.14)'
          : 'none';

      if (mode === 'text') {
        gsap.to([dotEl, ringEl, viewBadgeEl], {
          scale: 0.25,
          autoAlpha: 0,
          duration: 0.16,
          ease: 'power2.out',
          overwrite: 'auto',
        });
        return;
      }

      if (mode === 'view') {
        gsap.to(dotEl, {
          scale: 0.2,
          autoAlpha: 0,
          duration: 0.16,
          ease: 'power2.out',
          overwrite: 'auto',
        });
        gsap.to(ringEl, {
          scale: 0.65,
          autoAlpha: 0,
          duration: 0.18,
          ease: 'power2.out',
          overwrite: 'auto',
        });
        gsap.to(viewBadgeEl, {
          scale: 1,
          autoAlpha: 1,
          duration: 0.28,
          ease: 'back.out(1.4)',
          overwrite: 'auto',
        });
        return;
      }

      if (mode === 'link') {
        const ringBorder = onSolidYellow ? '#0D0D0D' : '#F8C311';
        const ringFill = onSolidYellow
          ? 'rgba(13, 13, 13, 0.12)'
          : 'rgba(248, 195, 17, 0.16)';

        gsap.to(viewBadgeEl, {
          scale: 0.45,
          autoAlpha: 0,
          duration: 0.16,
          ease: 'power2.out',
          overwrite: 'auto',
        });
        gsap.to(dotEl, {
          scale: 0.85,
          autoAlpha: 1,
          backgroundColor: coreColor,
          boxShadow: coreShadow,
          duration: 0.2,
          ease: 'power3.out',
          overwrite: 'auto',
        });
        gsap.to(ringEl, {
          width: 54,
          height: 54,
          scale: 1,
          autoAlpha: 1,
          borderWidth: 2,
          borderColor: ringBorder,
          backgroundColor: ringFill,
          duration: 0.26,
          ease: 'power3.out',
          overwrite: 'auto',
        });
        return;
      }

      /* Default state: crisp signature yellow dot + yellow precision ring */
      const defaultRingBorder = onSolidYellow
        ? 'rgba(13, 13, 13, 0.72)'
        : theme === 'light'
          ? 'rgba(248, 195, 17, 0.95)'
          : 'rgba(248, 195, 17, 0.85)';
      const defaultRingFill = onSolidYellow
        ? 'rgba(13, 13, 13, 0.05)'
        : 'rgba(248, 195, 17, 0.06)';

      gsap.to(viewBadgeEl, {
        scale: 0.45,
        autoAlpha: 0,
        duration: 0.16,
        ease: 'power2.out',
        overwrite: 'auto',
      });
      gsap.to(dotEl, {
        scale: 1,
        autoAlpha: 1,
        backgroundColor: coreColor,
        boxShadow: coreShadow,
        duration: 0.2,
        ease: 'power3.out',
        overwrite: 'auto',
      });
      gsap.to(ringEl, {
        width: 36,
        height: 36,
        scale: 1,
        autoAlpha: 1,
        borderWidth: 1.5,
        borderColor: defaultRingBorder,
        backgroundColor: defaultRingFill,
        duration: 0.24,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    };

    const syncTargetState = (target: Element | null) => {
      const next = resolveCursorState(target);
      if (
        next.mode !== activeModeRef.current ||
        next.theme !== activeThemeRef.current ||
        next.onYellowButton !== activeYellowBtnRef.current
      ) {
        applyVisualState(next.mode, next.theme, next.onYellowButton);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;

      lastCoordsRef.current.x = e.clientX;
      lastCoordsRef.current.y = e.clientY;

      if (!hasPointerEnteredRef.current) {
        hasPointerEnteredRef.current = true;
        gsap.set([dotPosEl, ringPosEl], {
          x: e.clientX,
          y: e.clientY,
          autoAlpha: 1,
        });
      } else {
        /* 1:1 instant precision dot tracking for zero click lag */
        gsap.set(dotPosEl, { x: e.clientX, y: e.clientY });
        /* Smooth trailing ring */
        ringQuickX(e.clientX);
        ringQuickY(e.clientY);
      }

      const elTarget = e.target instanceof Element ? e.target : null;
      syncTargetState(elTarget);
    };

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const elTarget = e.target instanceof Element ? e.target : null;
      syncTargetState(elTarget);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || activeModeRef.current === 'text') return;

      const onSolidYellow =
        activeYellowBtnRef.current || activeThemeRef.current === 'yellow';
      const rippleBorder = onSolidYellow ? '#0D0D0D' : '#F8C311';

      /* Crisp expanding click pulse ripple */
      gsap.killTweensOf(rippleEl);
      gsap.fromTo(
        rippleEl,
        {
          scale: 0.5,
          autoAlpha: 0.85,
          borderColor: rippleBorder,
        },
        {
          scale: 2.1,
          autoAlpha: 0,
          duration: 0.44,
          ease: 'power3.out',
        }
      );

      if (activeModeRef.current === 'view') {
        gsap.to(viewBadgeEl, { scale: 0.88, duration: 0.12, ease: 'power2.out' });
      } else {
        gsap.to(ringEl, { scale: 0.76, duration: 0.12, ease: 'power2.out' });
        gsap.to(dotEl, { scale: 1.4, duration: 0.12, ease: 'power2.out' });
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || activeModeRef.current === 'text') return;
      applyVisualState(
        activeModeRef.current,
        activeThemeRef.current,
        activeYellowBtnRef.current
      );
    };

    const onDocumentLeave = () => {
      hasPointerEnteredRef.current = false;
      gsap.to([dotPosEl, ringPosEl], {
        autoAlpha: 0,
        duration: 0.16,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    };

    const onDocumentEnter = (e: MouseEvent) => {
      lastCoordsRef.current.x = e.clientX;
      lastCoordsRef.current.y = e.clientY;
      hasPointerEnteredRef.current = true;
      gsap.set([dotPosEl, ringPosEl], { x: e.clientX, y: e.clientY });
      gsap.to([dotPosEl, ringPosEl], {
        autoAlpha: 1,
        duration: 0.16,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    };

    let scrollRafId = 0;
    let clickTimerId = 0;

    const refreshFromLastCoords = () => {
      const { x, y } = lastCoordsRef.current;
      if (x >= 0 && y >= 0) {
        const hit = document.elementFromPoint(x, y);
        syncTargetState(hit);
      }
    };

    const onScroll = () => {
      if (!hasPointerEnteredRef.current || scrollRafId !== 0) return;
      scrollRafId = window.requestAnimationFrame(() => {
        scrollRafId = 0;
        refreshFromLastCoords();
      });
    };

    const onClick = () => {
      if (!hasPointerEnteredRef.current) return;
      if (clickTimerId !== 0) {
        window.clearTimeout(clickTimerId);
      }
      clickTimerId = window.setTimeout(() => {
        clickTimerId = 0;
        refreshFromLastCoords();
      }, 60);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerover', onPointerOver, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('click', onClick, { passive: true });
    document.addEventListener('mouseleave', onDocumentLeave);
    document.addEventListener('mouseenter', onDocumentEnter);
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      if (scrollRafId !== 0) {
        window.cancelAnimationFrame(scrollRafId);
      }
      if (clickTimerId !== 0) {
        window.clearTimeout(clickTimerId);
      }
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerover', onPointerOver);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('click', onClick);
      document.removeEventListener('mouseleave', onDocumentLeave);
      document.removeEventListener('mouseenter', onDocumentEnter);
      window.removeEventListener('scroll', onScroll);
      document.documentElement.classList.remove('by-custom-cursor-active');
      ctx.revert();
    };
  }, [isSupported]);

  if (!isSupported) {
    return null;
  }

  return (
    <>
      {/* Smooth Trailing Yellow Precision Ring + High-Contrast Yellow VIEW Lens */}
      <div
        ref={ringPosRef}
        aria-hidden="true"
        className="fixed top-0 left-0 z-[109] pointer-events-none select-none opacity-0 will-change-transform"
      >
        <div className="relative -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
          <div
            ref={ringRef}
            className="w-[36px] h-[36px] rounded-full border-[1.5px] border-[#F8C311] bg-[#F8C311]/[0.06] will-change-transform"
          />

          <div
            ref={viewBadgeRef}
            className="absolute w-[74px] h-[74px] rounded-full bg-[#F8C311] border border-[#0D0D0D]/15 shadow-[0_14px_34px_rgba(0,0,0,0.34)] flex items-center justify-center gap-0.5 text-[#0D0D0D] will-change-transform"
          >
            <span className="text-[10.5px] font-bold tracking-[0.14em] uppercase leading-none">
              VIEW
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.4] shrink-0" />
          </div>
        </div>
      </div>

      {/* Zero-Lag Instant Yellow Precision Core Dot + Click Pulse Ripple */}
      <div
        ref={dotPosRef}
        aria-hidden="true"
        className="fixed top-0 left-0 z-[110] pointer-events-none select-none opacity-0 will-change-transform"
      >
        <div className="relative -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
          <div
            ref={rippleRef}
            className="absolute w-[34px] h-[34px] rounded-full border-[1.5px] border-[#F8C311] will-change-transform"
          />
          <div
            ref={dotRef}
            className="w-[8px] h-[8px] rounded-full bg-[#F8C311] will-change-transform"
          />
        </div>
      </div>
    </>
  );
}
