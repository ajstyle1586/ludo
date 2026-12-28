import { useCallback, useEffect, useState } from 'react';
import { StudioIntroScreen } from './StudioIntroScreen';
import { LoadingScreen } from './LoadingScreen';

export type AppStage = 'studio' | 'loading' | 'home' | 'game';

const SEEN_INTRO_KEY = 'ludo_ax_seen_intro';

interface IntroSplashProps {
  stage: AppStage;
  onStageChange: (next: AppStage) => void;
}

/**
 * Clean state-machine orchestrator for the Two-Stage Cinematic Intro:
 * `studio` (~3s) -> `loading` (~3.5s) -> `home` -> `game`
 */
export function IntroSplash({ stage, onStageChange }: IntroSplashProps) {
  const [isRepeatVisit] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SEEN_INTRO_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Track mounted visibility so CSS crossfades finish cleanly before unmounting
  const [renderStudio, setRenderStudio] = useState(stage === 'studio');
  const [renderLoading, setRenderLoading] = useState(stage === 'loading');

  useEffect(() => {
    if (stage === 'studio') {
      setRenderStudio(true);
    } else {
      const t = window.setTimeout(() => setRenderStudio(false), 750);
      return () => window.clearTimeout(t);
    }
  }, [stage]);

  useEffect(() => {
    if (stage === 'loading') {
      setRenderLoading(true);
    } else {
      const t = window.setTimeout(() => setRenderLoading(false), 750);
      return () => window.clearTimeout(t);
    }
  }, [stage]);

  const handleStudioDone = useCallback(() => {
    onStageChange('loading');
  }, [onStageChange]);

  const handleLoadingDone = useCallback(() => {
    try {
      localStorage.setItem(SEEN_INTRO_KEY, '1');
    } catch {
      // Ignore storage errors in restricted private browsers
    }
    onStageChange('home');
  }, [onStageChange]);

  return (
    <>
      {renderStudio && (
        <StudioIntroScreen
          visible={stage === 'studio'}
          isRepeatVisit={isRepeatVisit}
          onComplete={handleStudioDone}
        />
      )}
      {renderLoading && (
        <LoadingScreen
          visible={stage === 'loading'}
          isRepeatVisit={isRepeatVisit}
          onComplete={handleLoadingDone}
        />
      )}
    </>
  );
}
