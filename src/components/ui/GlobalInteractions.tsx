import { createContext, ReactNode, useCallback, useContext, useState } from 'react';
import { BrandPreloader, hasPreloaderFinished } from './BrandPreloader';
import { CustomCursor } from './CustomCursor';

interface GlobalInteractionsContextValue {
  isPreloaderActive: boolean;
  isHeroReady: boolean;
}

const GlobalInteractionsContext = createContext<GlobalInteractionsContextValue>({
  isPreloaderActive: false,
  isHeroReady: true,
});

export function useGlobalInteractions() {
  return useContext(GlobalInteractionsContext);
}

export function GlobalInteractions({
  children,
  disableEffects = false,
}: {
  children: ReactNode;
  disableEffects?: boolean;
}) {
  const isInitialAdmin =
    disableEffects ||
    (typeof window !== 'undefined' &&
      (window.location.pathname === '/admin' ||
        window.location.pathname.startsWith('/admin/')));

  const [isHeroReady, setIsHeroReady] = useState<boolean>(() => {
    if (typeof window === 'undefined' || isInitialAdmin) return true;
    if (hasPreloaderFinished()) return true;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [isPreloaderActive, setIsPreloaderActive] = useState<boolean>(() => {
    if (typeof window === 'undefined' || isInitialAdmin) return false;
    if (hasPreloaderFinished()) return false;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const handleRevealReady = useCallback(() => {
    setIsHeroReady(true);
  }, []);

  const handleComplete = useCallback(() => {
    setIsPreloaderActive(false);
    setIsHeroReady(true);
  }, []);

  return (
    <GlobalInteractionsContext.Provider
      value={{
        isPreloaderActive: disableEffects ? false : isPreloaderActive,
        isHeroReady: disableEffects ? true : isHeroReady,
      }}
    >
      {!disableEffects && (
        <>
          <BrandPreloader
            onRevealReady={handleRevealReady}
            onComplete={handleComplete}
          />
          <CustomCursor />
        </>
      )}
      {children}
    </GlobalInteractionsContext.Provider>
  );
}
