import {
  Volume2,
  VolumeX,
  Pause,
  Shield,
  Crown,
  Dices,
  Undo2,
} from 'lucide-react';
import { BASE_ORDER } from '../../game/boardData';
import { FINISH_STEP, isBaseShared } from '../../game/engine';
import type { BaseId, GameState, PlayerConfig } from '../../game/types';
import { DiceBadge } from './DiceBadge';

import type { CameraViewMode } from '../three/LudoScene';

interface GameHUDProps {
  state: GameState;
  muted: boolean;
  viewMode: CameraViewMode;
  onToggleViewMode: () => void;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onUndo: () => void;
  onRoll: () => void;
}

const CORNER_CLASSES: Record<BaseId, string> = {
  red: 'top-[max(0.6rem,env(safe-area-inset-top))] left-[max(0.6rem,env(safe-area-inset-left))] items-start',
  green: 'top-[max(0.6rem,env(safe-area-inset-top))] right-[max(0.6rem,env(safe-area-inset-right))] items-end',
  blue: 'bottom-[max(0.6rem,env(safe-area-inset-bottom))] left-[max(0.6rem,env(safe-area-inset-left))] items-start',
  yellow: 'bottom-[max(0.6rem,env(safe-area-inset-bottom))] right-[max(0.6rem,env(safe-area-inset-right))] items-end',
};

export function GameHUD({
  state,
  muted,
  viewMode,
  onToggleViewMode,
  onToggleMute,
  onOpenPause,
  onUndo,
  onRoll,
}: GameHUDProps) {
  const activePlayer = state.players[state.currentPlayerIndex] ?? null;
  const activeBaseShared = activePlayer ? isBaseShared(state.players, activePlayer.baseId) : false;
  const canUndo =
    state.allowUndo &&
    state.undoSnapshot !== null &&
    state.phase !== 'ROLLING' &&
    state.phase !== 'MOVING' &&
    state.phase !== 'GAME_OVER';

  const renderPlayerCard = (player: PlayerConfig) => {
    const isActive = activePlayer?.id === player.id && state.phase !== 'GAME_OVER';
    const winnerIdx = state.winners.indexOf(player.id);
    const homeCount = state.tokens.filter(
      (t) => t.playerId === player.id && t.step === FINISH_STEP
    ).length;
    const canRollHere = isActive && state.phase === 'WAITING_ROLL' && !player.isBot;

    return (
      <div
        key={player.id}
        className={`flex items-center gap-2 px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-2xl border backdrop-blur-md transition-all ${
          isActive
            ? 'bg-[#0d2452]/95 border-amber-300 active-turn-glow scale-[1.03] min-w-[162px] sm:min-w-[204px] z-10'
            : 'bg-[#081533]/72 border-white/12 opacity-70 pointer-events-none min-w-[122px] sm:min-w-[154px]'
        }`}
      >
        {/* Color Avatar Badge */}
        <div
          className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl shrink-0 border-2 border-white/85 shadow flex items-center justify-center font-black text-xs"
          style={{
            backgroundColor: player.hex,
            color: player.colorKey === 'yellow' ? '#1e293b' : '#ffffff',
          }}
        >
          {winnerIdx >= 0 ? (
            <Crown className="w-4 h-4 text-amber-200 drop-shadow" />
          ) : (
            <span>P{player.seatIndex + 1}</span>
          )}
        </div>

        {/* Player Name + Progress Pips + YOUR TURN badge */}
        <div className="flex-1 min-w-0">
          {isActive && !player.isBot && (
            <div className="text-[8px] sm:text-[9px] font-black uppercase tracking-widest text-amber-300 leading-none mb-0.5">
              {state.phase === 'WAITING_ROLL'
                ? 'YOUR TURN'
                : state.phase === 'WAITING_MOVE'
                  ? 'TAP TOKEN'
                  : 'MOVING...'}
            </div>
          )}
          <div className="flex items-center gap-1">
            <span className="text-xs sm:text-sm font-bold text-white truncate">
              {player.name}
            </span>
            {player.isBot && (
              <span className="text-[9px] px-1 rounded bg-white/15 text-amber-200 font-bold">
                AI
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 mt-1">
            {Array.from({ length: state.tokensPerPlayer }).map((_, idx) => (
              <span
                key={idx}
                className={`w-2 h-2 rounded-full border ${
                  idx < homeCount
                    ? 'border-amber-100 scale-110'
                    : 'border-white/30 bg-white/10'
                }`}
                style={{ backgroundColor: idx < homeCount ? player.hex : undefined }}
              />
            ))}
            {isActive && state.consecutiveSixes > 0 && (
              <span className="ml-1 text-[9px] font-bold text-amber-300">
                {state.consecutiveSixes}/3×6
              </span>
            )}
            {winnerIdx >= 0 && (
              <span className="ml-1 text-[10px] font-extrabold text-amber-300">
                #{winnerIdx + 1}
              </span>
            )}
          </div>
        </div>

        {/* ONLY Active Player gets the enabled Dice Button / Readout (prevents accidental taps!) */}
        {isActive && (
          <button
            onClick={canRollHere ? onRoll : undefined}
            disabled={!canRollHere}
            aria-label={canRollHere ? `${player.name} roll dice` : `Rolled ${state.diceValue ?? ''}`}
            className={`shrink-0 transition ${
              canRollHere
                ? 'roll-btn-pulse hover:scale-105 active:scale-92 cursor-pointer'
                : 'cursor-default'
            }`}
          >
            {canRollHere ? (
              <div className="flex flex-col items-center justify-center w-[52px] h-[52px] sm:w-[56px] sm:h-[56px] rounded-2xl bg-gradient-to-b from-amber-200 via-amber-400 to-amber-500 text-slate-950 font-black shadow-[0_6px_20px_rgba(245,158,11,0.55)] border-2 border-amber-100">
                <Dices className="w-6 h-6" />
                <span className="text-[9px] leading-none tracking-wider mt-0.5">ROLL</span>
              </div>
            ) : (
              <DiceBadge
                value={state.diceValue}
                rolling={state.phase === 'ROLLING'}
                size="md"
              />
            )}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {/* Top-Center Minimal Utility Bar (leaves full phone width for corner HUDs) */}
      <div className="absolute top-[max(0.6rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-[92vw]">
        <div className="pointer-events-auto flex items-center gap-1 px-2 py-1 rounded-2xl bg-[#081533]/88 border border-white/15 backdrop-blur-md shadow-xl">
          <button
            onClick={onToggleViewMode}
            aria-label={`Switch to ${viewMode === '3d' ? '2D top-down' : '3D angled'} view`}
            title={`Switch to ${viewMode === '3d' ? '2D Top-Down' : '3D Angled'} View`}
            className="px-2.5 py-1.5 rounded-xl bg-amber-400/18 hover:bg-amber-400/28 border border-amber-300/45 text-[11px] font-black tracking-wide text-amber-200 active:scale-95 transition cursor-pointer"
          >
            {viewMode === '3d' ? '3D' : '2D'}
          </button>
          <span className="h-4 w-px bg-white/15 mx-0.5" />
          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
            className="p-2 rounded-xl hover:bg-white/12 active:scale-95 text-amber-200 transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {state.allowUndo && (
            <button
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Undo last roll"
              className={`p-2 rounded-xl transition ${
                canUndo
                  ? 'hover:bg-white/12 active:scale-95 text-sky-200 cursor-pointer'
                  : 'text-white/25 cursor-not-allowed'
              }`}
            >
              <Undo2 className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={onOpenPause}
            aria-label="Pause Menu"
            className="p-2 rounded-xl hover:bg-white/12 active:scale-95 text-sky-100 transition cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {/* Dynamic Toast Pill */}
        {state.toastMessage && (
          <div className="px-3 py-1 rounded-full bg-[#0a1b3d]/92 border border-amber-300/35 text-[10px] sm:text-xs font-semibold text-amber-100 shadow-lg backdrop-blur-md whitespace-nowrap">
            {state.toastMessage}
          </div>
        )}

        {/* Active Co-Home Friendly Safe Zone Badge */}
        {activeBaseShared && state.phase !== 'GAME_OVER' && (
          <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-950/88 border border-purple-300/45 text-[9px] sm:text-[10px] font-bold text-purple-100 shadow">
            <Shield className="w-3 h-3 text-amber-300" />
            6-Tile Co-Home Safe Zone
          </div>
        )}
      </div>

      {/* 4 Corner Player HUD Clusters (strictly matching board corners) */}
      {BASE_ORDER.map((baseId) => {
        const basePlayers = state.players.filter((p) => p.baseId === baseId);
        if (basePlayers.length === 0) return null;

        return (
          <div
            key={baseId}
            className={`pointer-events-auto absolute flex flex-col gap-1.5 ${CORNER_CLASSES[baseId]}`}
          >
            {basePlayers.map((p) => renderPlayerCard(p))}
          </div>
        );
      })}
    </div>
  );
}
