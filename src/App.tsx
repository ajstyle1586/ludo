import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  chooseBotMove,
  createInitialLobbyState,
  gameReducer,
  rollFairDice,
} from './game/engine';
import type { TokensPerPlayer } from './game/types';
import { LudoScene } from './components/three/LudoScene';
import type { ParticlesHandle } from './components/three/ParticlesVFX';
import { LobbyModal } from './components/ui/LobbyModal';
import { GameHUD } from './components/ui/GameHUD';
import { PauseModal } from './components/ui/PauseModal';
import { VictoryModal } from './components/ui/VictoryModal';
import { soundEngine } from './audio/soundEngine';
import { useWakeLock } from './hooks/useWakeLock';
import { triggerHaptic } from './utils/haptics';

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, createInitialLobbyState);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [paused, setPaused] = useState(false);
  const [cameraResetSignal, setCameraResetSignal] = useState(0);
  const particlesRef = useRef<ParticlesHandle | null>(null);
  const lastProcessedEventIdRef = useRef(0);

  // Keep phone screen awake during active single-phone pass-and-play matches
  const wakeLock = useWakeLock(state.phase !== 'LOBBY' && state.phase !== 'GAME_OVER' && !paused);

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
    }) => {
      setPaused(false);
      particlesRef.current?.stopConfetti();
      dispatch({ type: 'START_GAME', ...opts });
    },
    []
  );

  const handleRoll = useCallback(() => {
    if (paused || state.phase !== 'WAITING_ROLL') return;
    soundEngine.unlock();
    dispatch({ type: 'BEGIN_ROLL', diceValue: rollFairDice() });
  }, [paused, state.phase]);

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

  const handleReturnLobby = useCallback(() => {
    soundEngine.playClick();
    setPaused(false);
    particlesRef.current?.stopConfetti();
    dispatch({ type: 'RESET_TO_LOBBY' });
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
    if (paused || state.phase !== 'WAITING_MOVE') return;
    if (state.legalTokenIds.length === 1) {
      const onlyId = state.legalTokenIds[0];
      const timer = window.setTimeout(() => {
        dispatch({ type: 'SELECT_TOKEN', tokenId: onlyId });
      }, 480);
      return () => window.clearTimeout(timer);
    }
  }, [paused, state.phase, state.legalTokenIds]);

  // Optional AI bot automation (paused when Pause menu is open)
  useEffect(() => {
    if (paused) return;
    const active = state.players[state.currentPlayerIndex];
    if (!active?.isBot) return;

    if (state.phase === 'WAITING_ROLL') {
      const timer = window.setTimeout(() => {
        dispatch({ type: 'BEGIN_ROLL', diceValue: rollFairDice() });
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
  }, [paused, state]);

  // Keyboard shortcuts for desktop testing: Space/Enter rolls, Escape toggles pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (state.phase === 'LOBBY' || state.phase === 'GAME_OVER') return;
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
  }, [paused, state.phase, state.players, state.currentPlayerIndex, handleRoll]);

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#07122a]">
      {/* Real-Time 3D WebGL Ludo Scene */}
      <LudoScene
        state={state}
        cameraResetSignal={cameraResetSignal}
        particlesRef={particlesRef}
        onRollClick={handleRoll}
        onRollFinished={handleRollFinished}
        onSelectToken={handleSelectToken}
        onMoveComplete={handleMoveComplete}
      />

      {/* Setup Lobby Overlay */}
      {state.phase === 'LOBBY' && (
        <LobbyModal
          muted={muted}
          onToggleMute={handleToggleMute}
          onStart={handleStartGame}
        />
      )}

      {/* Active Corner Pass-and-Play HUD */}
      {state.phase !== 'LOBBY' && (
        <GameHUD
          state={state}
          muted={muted}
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
      {paused && state.phase !== 'LOBBY' && state.phase !== 'GAME_OVER' && (
        <PauseModal
          state={state}
          muted={muted}
          wakeLock={wakeLock}
          onResume={() => {
            soundEngine.playClick();
            setPaused(false);
          }}
          onToggleMute={handleToggleMute}
          onResetCamera={() => setCameraResetSignal((c) => c + 1)}
          onUndo={handleUndo}
          onRestart={handleRestart}
          onExitLobby={handleReturnLobby}
        />
      )}

      {/* Victory Podium Modal */}
      {state.phase === 'GAME_OVER' && (
        <VictoryModal
          state={state}
          onRematch={handleRestart}
          onLobby={handleReturnLobby}
        />
      )}
    </div>
  );
}
