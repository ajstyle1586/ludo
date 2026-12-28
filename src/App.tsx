import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  chooseBotMove,
  createInitialLobbyState,
  gameReducer,
  rollDiceForPlayer,
} from './game/engine';
import type { TokensPerPlayer } from './game/types';
import { LudoScene, type CameraViewMode } from './components/three/LudoScene';
import type { ParticlesHandle } from './components/three/ParticlesVFX';
import { IntroSplash, type AppStage } from './components/intro/IntroSplash';
import { LobbyModal } from './components/ui/LobbyModal';
import { GameHUD } from './components/ui/GameHUD';
import { PauseModal } from './components/ui/PauseModal';
import { VictoryModal } from './components/ui/VictoryModal';
import { soundEngine } from './audio/soundEngine';
import { useWakeLock } from './hooks/useWakeLock';
import { triggerHaptic } from './utils/haptics';

const VIEW_MODE_KEY = 'ludo_ax_view_mode';
const PITY_DICE_KEY = 'ludo_ax_pity_dice';

function loadPityDicePreference(): boolean {
  try {
    const saved = localStorage.getItem(PITY_DICE_KEY);
    return saved === null ? true : saved === '1';
  } catch {
    return true; // ON by default
  }
}

export default function App() {
  const [stage, setStage] = useState<AppStage>('studio');
  const [state, dispatch] = useReducer(gameReducer, undefined, () => ({
    ...createInitialLobbyState(),
    pityDiceEnabled: loadPityDicePreference(),
  }));
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [viewMode, setViewMode] = useState<CameraViewMode>(() => {
    try {
      return localStorage.getItem(VIEW_MODE_KEY) === '2d' ? '2d' : '3d';
    } catch {
      return '3d';
    }
  });
  const [paused, setPaused] = useState(false);
  const [cameraResetSignal, setCameraResetSignal] = useState(0);
  const particlesRef = useRef<ParticlesHandle | null>(null);
  const lastProcessedEventIdRef = useRef(0);

  const handleTogglePityDice = useCallback((enabled: boolean) => {
    soundEngine.playClick();
    try {
      localStorage.setItem(PITY_DICE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    dispatch({ type: 'SET_PITY_DICE', enabled });
  }, []);

  const handleToggleViewMode = useCallback(() => {
    soundEngine.playClick();
    setViewMode((prev) => {
      const next: CameraViewMode = prev === '3d' ? '2d' : '3d';
      try {
        localStorage.setItem(VIEW_MODE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  // Keep phone screen awake during active single-phone pass-and-play matches
  const wakeLock = useWakeLock(
    stage === 'game' && state.phase !== 'LOBBY' && state.phase !== 'GAME_OVER' && !paused
  );

  // Preload/warm up WebGL scene right behind Stage 2 (loading) so Home -> Play is instant & stutter-free
  const shouldMountScene = stage !== 'studio';

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    const next = soundEngine.toggleMute();
    setMuted(next);
  }, []);

  const handleStartGame = useCallback(
    (opts: {
      playerCount: number;
      tokensPerPlayer: TokensPerPlayer;
      customNames: Record<number, string>;
      botSeats: number[];
      allowUndo: boolean;
      pityDiceEnabled: boolean;
    }) => {
      setPaused(false);
      particlesRef.current?.stopConfetti();
      dispatch({ type: 'START_GAME', ...opts });
      setStage('game');
    },
    []
  );

  const handleRoll = useCallback(() => {
    if (paused || state.phase !== 'WAITING_ROLL') return;
    const active = state.players[state.currentPlayerIndex];
    if (!active) return;
    soundEngine.unlock();
    dispatch({ type: 'BEGIN_ROLL', diceValue: rollDiceForPlayer(state, active.id) });
  }, [paused, state]);

  const handleRollFinished = useCallback(() => {
    dispatch({ type: 'FINISH_ROLL' });
  }, []);

  const handleSelectToken = useCallback(
    (tokenId: string) => {
      if (paused) return;
      soundEngine.unlock();
      dispatch({ type: 'SELECT_TOKEN', tokenId });
    },
    [paused]
  );

  const handleMoveComplete = useCallback(() => {
    dispatch({ type: 'FINISH_MOVE' });
  }, []);

  const handleUndo = useCallback(() => {
    soundEngine.playClick();
    dispatch({ type: 'UNDO_LAST' });
  }, []);

  const handleRestart = useCallback(() => {
    soundEngine.unlock();
    setPaused(false);
    particlesRef.current?.stopConfetti();
    dispatch({ type: 'RESTART_GAME' });
  }, []);

  const handleReturnHome = useCallback(() => {
    soundEngine.playClick();
    setPaused(false);
    particlesRef.current?.stopConfetti();
    dispatch({ type: 'RESET_TO_LOBBY' });
    setStage('home');
  }, []);

  // Trigger audio effects, haptics & GPU-instanced particles from pure game events
  useEffect(() => {
    for (const evt of state.lastEvents) {
      if (evt.id <= lastProcessedEventIdRef.current) continue;
      lastProcessedEventIdRef.current = evt.id;

      switch (evt.type) {
        case 'THREE_SIXES':
        case 'NO_MOVES':
          soundEngine.playPassTurn();
          triggerHaptic(28);
          break;
        case 'TOKEN_CAPTURED':
          soundEngine.playCaptureSmash();
          triggerHaptic([35, 25, 55]);
          if (evt.worldPos) {
            particlesRef.current?.spawnCaptureBurst(
              evt.worldPos,
              evt.color ?? '#F59E0B',
              evt.secondaryColor ?? '#FFFFFF'
            );
          }
          break;
        case 'TOKEN_STAR':
          soundEngine.playStarChime();
          triggerHaptic(16);
          if (evt.worldPos) {
            particlesRef.current?.spawnSparkleBurst(evt.worldPos, evt.color ?? '#FBBF24', 20);
          }
          break;
        case 'TOKEN_HOME':
          soundEngine.playHomeChime();
          triggerHaptic([18, 20, 32]);
          if (evt.worldPos) {
            particlesRef.current?.spawnSparkleBurst(evt.worldPos, evt.color ?? '#34D399', 34);
          }
          break;
        case 'PLAYER_WON':
          soundEngine.playWinFanfare();
          triggerHaptic([35, 25, 35, 25, 70]);
          particlesRef.current?.spawnSparkleBurst([0, 1.2, 0], evt.color ?? '#FBBF24', 44);
          break;
        case 'GAME_OVER':
          soundEngine.playWinFanfare();
          triggerHaptic([40, 30, 40, 30, 90]);
          particlesRef.current?.startConfetti();
          break;
      }
    }
  }, [state.lastEvents]);

  // Auto-move when only 1 legal move exists (brief pause so everyone sees the roll)
  useEffect(() => {
    if (paused || stage !== 'game' || state.phase !== 'WAITING_MOVE') return;
    if (state.legalTokenIds.length === 1) {
      const onlyId = state.legalTokenIds[0];
      const timer = window.setTimeout(() => {
        dispatch({ type: 'SELECT_TOKEN', tokenId: onlyId });
      }, 480);
      return () => window.clearTimeout(timer);
    }
  }, [paused, stage, state.phase, state.legalTokenIds]);

  // Optional AI bot automation (paused when Pause menu is open)
  useEffect(() => {
    if (paused || stage !== 'game') return;
    const active = state.players[state.currentPlayerIndex];
    if (!active?.isBot) return;

    if (state.phase === 'WAITING_ROLL') {
      const timer = window.setTimeout(() => {
        dispatch({ type: 'BEGIN_ROLL', diceValue: rollDiceForPlayer(state, active.id) });
      }, 650);
      return () => window.clearTimeout(timer);
    }

    if (state.phase === 'WAITING_MOVE' && state.legalTokenIds.length > 1) {
      const chosen = chooseBotMove(state);
      if (!chosen) return;
      const timer = window.setTimeout(() => {
        dispatch({ type: 'SELECT_TOKEN', tokenId: chosen });
      }, 560);
      return () => window.clearTimeout(timer);
    }
  }, [paused, stage, state]);

  // Keyboard shortcuts: Space/Enter rolls, Escape toggles pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stage !== 'game' || state.phase === 'LOBBY' || state.phase === 'GAME_OVER') return;
      if (e.code === 'Escape') {
        setPaused((p) => !p);
        return;
      }
      if (paused || state.phase !== 'WAITING_ROLL') return;
      const active = state.players[state.currentPlayerIndex];
      if (active?.isBot) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleRoll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paused, stage, state.phase, state.players, state.currentPlayerIndex, handleRoll]);

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#07122a]">
      {/* Real-Time 3D WebGL Ludo Scene (warmed up silently during Stage 2 loading) */}
      {shouldMountScene && (
        <LudoScene
          state={state}
          cameraResetSignal={cameraResetSignal}
          viewMode={viewMode}
          particlesRef={particlesRef}
          onRollClick={handleRoll}
          onRollFinished={handleRollFinished}
          onSelectToken={handleSelectToken}
          onMoveComplete={handleMoveComplete}
        />
      )}

      {/* Home Page (Main Menu) */}
      {(stage === 'loading' || stage === 'home') && state.phase === 'LOBBY' && (
        <LobbyModal
          visible={stage === 'home'}
          muted={muted}
          pityDiceEnabled={state.pityDiceEnabled}
          onTogglePityDice={handleTogglePityDice}
          onToggleMute={handleToggleMute}
          onStart={handleStartGame}
        />
      )}

      {/* Active Corner Pass-and-Play HUD */}
      {stage === 'game' && state.phase !== 'LOBBY' && (
        <GameHUD
          state={state}
          muted={muted}
          viewMode={viewMode}
          onToggleViewMode={handleToggleViewMode}
          onToggleMute={handleToggleMute}
          onOpenPause={() => {
            soundEngine.playClick();
            setPaused(true);
          }}
          onUndo={handleUndo}
          onRoll={handleRoll}
        />
      )}

      {/* Pause / Resume Menu */}
      {paused && stage === 'game' && state.phase !== 'LOBBY' && state.phase !== 'GAME_OVER' && (
        <PauseModal
          state={state}
          muted={muted}
          wakeLock={wakeLock}
          onResume={() => {
            soundEngine.playClick();
            setPaused(false);
          }}
          onToggleMute={handleToggleMute}
          onTogglePityDice={handleTogglePityDice}
          onResetCamera={() => setCameraResetSignal((c) => c + 1)}
          onUndo={handleUndo}
          onRestart={handleRestart}
          onExitLobby={handleReturnHome}
        />
      )}

      {/* Victory Podium Modal */}
      {stage === 'game' && state.phase === 'GAME_OVER' && (
        <VictoryModal
          state={state}
          onRematch={handleRestart}
          onLobby={handleReturnHome}
        />
      )}

      {/* Two-Stage Cinematic Intro Sequence (`studio` -> `loading` -> `home`) */}
      <IntroSplash stage={stage} onStageChange={setStage} />
    </div>
  );
}
