import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';

interface LoadingScreenProps {
  visible: boolean;
  isRepeatVisit: boolean;
  onComplete: () => void;
}

const LOADING_DURATION_MS = 3500;

function getStatusMessage(pct: number): string {
  if (pct < 28) return 'Initializing 3D Engine...';
  if (pct < 58) return 'Loading 3D Board...';
  if (pct < 84) return 'Preparing Tokens & Dice...';
  if (pct < 99) return 'Warming Up Audio...';
  return 'Ready to Play!';
}

/** Tiny spinning 3D isometric die icon for the Ludo AX loading screen. */
function SpinningDieIcon() {
  const faceBase =
    'absolute inset-0 rounded-md border border-amber-200/70 bg-gradient-to-br from-[#fffdf7] via-[#f5ebd4] to-[#dfd0af] grid grid-cols-3 grid-rows-3 place-items-center p-1.5 shadow-inner';
  const dot = 'w-1.5 h-1.5 rounded-full bg-slate-900 shadow-[inset_0_1px_1px_rgba(0,0,0,0.6)]';

  return (
    <div className="relative w-12 h-12 flex items-center justify-center">
      <div
        className="die-loader-spin relative w-9 h-9"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div className={faceBase} style={{ transform: 'translateZ(18px)' }}>
          <span />
          <span />
          <span />
          <span />
          <span className="w-2 h-2 rounded-full bg-red-600 shadow-inner" />
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className={faceBase} style={{ transform: 'rotateY(180deg) translateZ(18px)' }}>
          <span className={dot} />
          <span />
          <span className={dot} />
          <span className={dot} />
          <span />
          <span className={dot} />
          <span className={dot} />
          <span />
          <span className={dot} />
        </div>
        <div className={faceBase} style={{ transform: 'rotateY(90deg) translateZ(18px)' }}>
          <span className={dot} />
          <span />
          <span />
          <span />
          <span className={dot} />
          <span />
          <span />
          <span />
          <span className={dot} />
        </div>
        <div className={faceBase} style={{ transform: 'rotateY(-90deg) translateZ(18px)' }}>
          <span className={dot} />
          <span />
          <span className={dot} />
          <span />
          <span />
          <span />
          <span className={dot} />
          <span />
          <span className={dot} />
        </div>
        <div className={faceBase} style={{ transform: 'rotateX(90deg) translateZ(18px)' }}>
          <span className={dot} />
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
          <span className={dot} />
        </div>
        <div className={faceBase} style={{ transform: 'rotateX(-90deg) translateZ(18px)' }}>
          <span className={dot} />
          <span />
          <span className={dot} />
          <span />
          <span className={dot} />
          <span />
          <span className={dot} />
          <span />
          <span className={dot} />
        </div>
      </div>
    </div>
  );
}

export function LoadingScreen({
  visible,
  isRepeatVisit,
  onComplete,
}: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    // Warm up Web Audio context during Stage 2 so first tap is zero-latency
    soundEngine.unlock();

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / LOADING_DURATION_MS);
      // Smooth pleasing ease-out curve with brief micro-holds feeling authentic
      const eased = 1 - Math.pow(1 - rawT, 2.15);
      const pct = Math.min(100, Math.round(eased * 100));
      setProgress(pct);

      if (rawT < 1) {
        rafId = requestAnimationFrame(tick);
      } else if (!completedRef.current) {
        completedRef.current = true;
        window.setTimeout(onComplete, 220);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [visible, onComplete]);

  const handleSkip = () => {
    if (!completedRef.current) {
      completedRef.current = true;
      setProgress(100);
      onComplete();
    }
  };

  return (
    <div
      className={`safe-area-hud ludo-royal-bg fixed inset-0 z-40 flex flex-col items-center justify-center transition-opacity duration-700 ease-out ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Repeat-visit subtle Skip button */}
      {isRepeatVisit && visible && (
        <button
          onClick={handleSkip}
          className="absolute top-[max(0.9rem,env(safe-area-inset-top))] right-[max(0.9rem,env(safe-area-inset-right))] px-3.5 py-1.5 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-semibold tracking-wider uppercase text-sky-200 transition cursor-pointer"
        >
          Skip
        </button>
      )}

      {/* Subtle ambient golden glow halo behind title */}
      <div
        className="pointer-events-none absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full blur-3xl opacity-30"
        style={{
          background:
            'radial-gradient(circle, rgba(251,191,36,0.55) 0%, rgba(41,182,246,0.22) 55%, transparent 80%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center px-6 w-full max-w-sm">
        {/* Custom Ludo AX Logo Image with subtle float & glow */}
        <img
          src="./ludo_ax_logo.png"
          alt="Ludo AX"
          className="title-float-anim w-44 h-44 sm:w-52 sm:h-52 object-contain drop-shadow-[0_14px_38px_rgba(251,191,36,0.42)] select-none mb-2"
        />

        {/* Spinning 3D Die Loader Icon */}
        <div className="my-5">
          <SpinningDieIcon />
        </div>

        {/* Sleek Shimmering Progress Bar (0% -> 100%) */}
        <div className="w-full">
          <div className="flex items-center justify-between text-[11px] font-bold mb-2">
            <span className="text-sky-100/85">{getStatusMessage(progress)}</span>
            <span className="font-mono text-amber-300">{progress}%</span>
          </div>

          <div className="relative h-3 w-full rounded-full bg-slate-950/70 border border-amber-300/30 p-0.5 shadow-inner overflow-hidden">
            <div
              className="progress-shimmer h-full rounded-full transition-[width] duration-100 ease-out shadow-[0_0_16px_rgba(251,191,36,0.55)]"
              style={{
                width: `${progress}%`,
                backgroundImage:
                  'linear-gradient(90deg, #f59e0b 0%, #fde68a 35%, #ffffff 50%, #fbbf24 65%, #f59e0b 100%)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Subtle footer badge */}
      <div className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] text-[10px] tracking-[0.28em] uppercase text-sky-200/45 font-semibold">
        AX STUDIO · Offline Pass &amp; Play
      </div>
    </div>
  );
}
