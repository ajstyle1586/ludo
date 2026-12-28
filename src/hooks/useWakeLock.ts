import { useEffect, useState } from 'react';

export interface WakeLockState {
  supported: boolean;
  active: boolean;
}

/**
 * Keeps the phone screen awake using the Screen Wake Lock API during local pass-and-play matches.
 * Automatically re-acquires when returning to the browser tab and releases cleanly on unmount.
 */
export function useWakeLock(enabled: boolean): WakeLockState {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!supported || !enabled) {
      setActive(false);
      return;
    }

    let cancelled = false;
    let sentinel: WakeLockSentinel | null = null;

    const requestLock = async () => {
      try {
        if (document.visibilityState !== 'visible' || cancelled) return;
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) {
          lock.release().catch(() => {});
          return;
        }
        sentinel = lock;
        setActive(true);
        lock.addEventListener('release', () => {
          if (!cancelled) setActive(false);
        });
      } catch {
        if (!cancelled) setActive(false);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestLock();
      }
    };

    requestLock();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinel && !sentinel.released) {
        sentinel.release().catch(() => {});
      }
      setActive(false);
    };
  }, [enabled, supported]);

  return { supported, active };
}
