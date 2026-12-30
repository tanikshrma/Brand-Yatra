import { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { useSmoothScroll } from '../animations/SmoothScrollProvider';
import { useMagneticEffect } from '../animations/gsapHooks';

export function ScrollToTopButton() {
  const [isVisible, setIsVisible] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const { scrollTo } = useSmoothScroll();

  useMagneticEffect(btnRef, 0.2);

  useEffect(() => {
    const handleScroll = () => {
      setIsVisible(window.scrollY > 360);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <button
      ref={btnRef}
      type="button"
      aria-label="Scroll to top"
      aria-hidden={!isVisible}
      tabIndex={isVisible ? 0 : -1}
      data-cursor="link"
      data-cursor-button="yellow"
      data-cursor-theme="light"
      onClick={() => scrollTo(0)}
      className={`group fixed bottom-5 right-5 sm:bottom-8 sm:right-8 z-30 w-11 h-11 sm:w-12 sm:h-12 rounded-none bg-[#F8C311] border border-[#F8C311] text-[#0D0D0D] shadow-[0_14px_32px_-10px_rgba(0,0,0,0.6)] flex items-center justify-center cursor-pointer transition-[opacity,transform,box-shadow] duration-300 ease-out hover:shadow-[0_18px_36px_-8px_rgba(248,195,17,0.45)] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F8C311] ${
        isVisible
          ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
          : 'opacity-0 translate-y-4 scale-90 pointer-events-none'
      }`}
    >
      <span className="relative inline-flex items-center justify-center w-5 h-5 overflow-hidden">
        <ArrowUp
          aria-hidden="true"
          className="w-5 h-5 stroke-[2.3] transition-transform duration-300 ease-out group-hover:-translate-y-full"
        />
        <ArrowUp
          aria-hidden="true"
          className="absolute w-5 h-5 stroke-[2.3] translate-y-full transition-transform duration-300 ease-out group-hover:translate-y-0"
        />
      </span>
    </button>
  );
}
