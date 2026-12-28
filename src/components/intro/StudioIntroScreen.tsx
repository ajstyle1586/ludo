import { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';

interface StudioIntroScreenProps {
  visible: boolean;
  isRepeatVisit: boolean;
  onComplete: () => void;
}

const STUDIO_DURATION_MS = 3000;

export function StudioIntroScreen({
  visible,
  isRepeatVisit,
  onComplete,
}: StudioIntroScreenProps) {
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const completedRef = useRef(false);
  const triggeredAudioRef = useRef(false);

  // Attempt playing studio intro audio immediately on mount; handle autoplay blocks cleanly
  useEffect(() => {
    if (!visible || triggeredAudioRef.current) return;
    triggeredAudioRef.current = true;
    soundEngine.playStudioIntro().then((result) => {
      if (result === 'blocked') {
        setAudioBlocked(true);
      }
    });
  }, [visible]);

  // Auto-crossfade to Stage 2 after 3 seconds
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onComplete();
      }
    }, STUDIO_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [visible, onComplete]);

  const handleUnlockTap = () => {
    if (!audioBlocked) return;
    setAudioBlocked(false);
    soundEngine.unlock();
    soundEngine.playStudioIntro(true);
  };

  const handleSkip = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!completedRef.current) {
      completedRef.current = true;
      onComplete();
    }
  };

  return (
    <div
      onClick={handleUnlockTap}
      className={`safe-area-hud fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#000000] transition-opacity duration-700 ease-out ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 48%, #121212 0%, #070707 48%, #000000 100%)',
      }}
    >
      {/* Repeat-visit subtle Skip button */}
      {isRepeatVisit && visible && (
        <button
          onClick={handleSkip}
          className="absolute top-[max(0.9rem,env(safe-area-inset-top))] right-[max(0.9rem,env(safe-area-inset-right))] px-3.5 py-1.5 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-semibold tracking-wider uppercase text-zinc-300 transition cursor-pointer"
        >
          Skip
        </button>
      )}

      {/* Centered AX STUDIO Custom Image (graceful fallback to metallic SVG emblem if PNG missing) */}
      {!imgFailed ? (
        <div className="relative w-full h-full flex items-center justify-center p-6 bg-[#000000]">
          <img
            src="./ax_studio_intro.png"
            alt="AX STUDIO"
            onError={() => setImgFailed(true)}
            className="ax-image-anim max-w-[88vw] max-h-[80dvh] object-contain select-none"
          />
        </div>
      ) : (
        <div className="relative flex flex-col items-center justify-center px-6 overflow-hidden py-8">
          {/* Soft diagonal metallic glow sweep */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="ax-sweep-anim absolute -top-10 bottom-0 w-28"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.28) 50%, rgba(255,255,255,0) 100%)',
              }}
            />
          </div>

          {/* Minimalist High-Contrast Geometric AX Monogram */}
          <div className="ax-wordmark-anim mb-5 flex items-center justify-center">
            <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center">
              <svg viewBox="0 0 96 96" className="w-full h-full drop-shadow-[0_0_24px_rgba(255,255,255,0.24)]">
                <defs>
                  <linearGradient id="axMetal" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="50%" stopColor="#C4C9D2" />
                    <stop offset="100%" stopColor="#717782" />
                  </linearGradient>
                </defs>
                <polygon
                  points="48,6 90,48 48,90 6,48"
                  fill="none"
                  stroke="url(#axMetal)"
                  strokeWidth="3"
                />
                <path
                  d="M27 65 L40 31 L48 51 L56 31 L69 65"
                  fill="none"
                  stroke="url(#axMetal)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <line
                  x1="34"
                  y1="57"
                  x2="62"
                  y2="57"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  opacity="0.85"
                />
              </svg>
            </div>
          </div>

          {/* Crisp AX STUDIO Wordmark */}
          <div
            className="ax-wordmark-anim text-center font-black tracking-[0.34em] text-2xl sm:text-4xl pl-[0.34em] bg-gradient-to-b from-white via-zinc-200 to-zinc-500 bg-clip-text text-transparent"
            style={{
              textShadow: '0 0 36px rgba(255,255,255,0.16)',
            }}
          >
            AX STUDIO
          </div>

          <div className="mt-3 h-px w-24 bg-gradient-to-r from-transparent via-zinc-400/60 to-transparent" />
          <div className="mt-2.5 text-[10px] sm:text-xs font-medium tracking-[0.42em] uppercase text-zinc-500 pl-[0.42em]">
            Presents
          </div>
        </div>
      )}

      {/* Subtle Tap to Start indicator ONLY when browser autoplay blocks audio */}
      {audioBlocked && visible && (
        <div className="absolute bottom-[max(2rem,env(safe-area-inset-bottom))] flex items-center gap-2 px-4 py-2 rounded-full bg-white/8 border border-white/20 text-[11px] font-semibold tracking-wider uppercase text-zinc-200 backdrop-blur-sm animate-pulse cursor-pointer">
          <Volume2 className="w-3.5 h-3.5 text-white" />
          Tap to Start Audio
        </div>
      )}
    </div>
  );
}
