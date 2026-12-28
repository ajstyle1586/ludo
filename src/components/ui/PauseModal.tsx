import {
  Play,
  RotateCcw,
  Home,
  Volume2,
  VolumeX,
  Camera,
  Undo2,
  Sun,
  Crown,
  Dices,
} from 'lucide-react';
import type { GameState } from '../../game/types';
import { FINISH_STEP } from '../../game/engine';
import type { WakeLockState } from '../../hooks/useWakeLock';

interface PauseModalProps {
  state: GameState;
  muted: boolean;
  wakeLock: WakeLockState;
  onResume: () => void;
  onToggleMute: () => void;
  onTogglePityDice: (enabled: boolean) => void;
  onResetCamera: () => void;
  onUndo: () => void;
  onRestart: () => void;
  onExitLobby: () => void;
}

export function PauseModal({
  state,
  muted,
  wakeLock,
  onResume,
  onToggleMute,
  onTogglePityDice,
  onResetCamera,
  onUndo,
  onRestart,
  onExitLobby,
}: PauseModalProps) {
  const canUndo =
    state.allowUndo &&
    state.undoSnapshot !== null &&
    state.phase !== 'ROLLING' &&
    state.phase !== 'MOVING';

  return (
    <div className="safe-area-hud absolute inset-0 z-30 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-amber-300/35 bg-[#091836]/96 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
        <div className="text-center mb-4">
          <h2 className="text-2xl font-black text-amber-200 tracking-tight">Game Paused</h2>
          <p className="text-xs text-sky-200/70 mt-0.5">
            Turn {state.turnCount} · {state.playerCount} Players · {state.tokensPerPlayer} Token{state.tokensPerPlayer > 1 ? 's' : ''}
          </p>
        </div>

        {/* Live Standings Mini-List */}
        <div className="max-h-40 overflow-y-auto space-y-1.5 mb-4 pr-1">
          {state.players.map((p) => {
            const homeCount = state.tokens.filter(
              (t) => t.playerId === p.id && t.step === FINISH_STEP
            ).length;
            const rank = state.winners.indexOf(p.id);
            return (
              <div
                key={p.id}
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/6 border border-white/10 text-xs"
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/80 shrink-0"
                  style={{ backgroundColor: p.hex }}
                />
                <span className="font-bold text-white flex-1 truncate">{p.name}</span>
                {rank >= 0 ? (
                  <span className="flex items-center gap-1 font-extrabold text-amber-300">
                    <Crown className="w-3 h-3" /> #{rank + 1}
                  </span>
                ) : (
                  <span className="text-sky-200/75 font-semibold">
                    {homeCount}/{state.tokensPerPlayer} Home
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Utility Grid */}
        <div className="grid grid-cols-2 gap-2 mb-2.5">
          <button
            onClick={onToggleMute}
            className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-bold text-amber-100 transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {muted ? 'Unmute' : 'Sound On'}
          </button>
          <button
            onClick={() => {
              onResetCamera();
              onResume();
            }}
            className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-bold text-sky-100 transition cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            Reset View
          </button>
        </div>

        {/* Mid-Game Fast Dice Toggle */}
        <label className="mb-3 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/6 border border-white/12 cursor-pointer hover:bg-white/10 transition">
          <div className="flex items-center gap-2 text-xs text-sky-100">
            <Dices className="w-4 h-4 text-amber-300 shrink-0" />
            <div>
              <div className="font-bold leading-tight">Fast Dice (Pity 6 after 4 turns)</div>
              <div className="text-[10px] text-sky-200/65">
                {state.pityDiceEnabled ? 'Fast Pity Mode ON' : '100% Pure Crypto Random'}
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={state.pityDiceEnabled}
            onChange={(e) => onTogglePityDice(e.target.checked)}
            className="w-4 h-4 accent-amber-400 cursor-pointer shrink-0"
          />
        </label>

        {state.allowUndo && (
          <button
            onClick={() => {
              onUndo();
              onResume();
            }}
            disabled={!canUndo}
            className={`w-full mb-3 flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold transition ${
              canUndo
                ? 'bg-sky-400/20 hover:bg-sky-400/30 border-sky-300/50 text-sky-100 cursor-pointer'
                : 'bg-white/4 border-white/8 text-white/35 cursor-not-allowed'
            }`}
          >
            <Undo2 className="w-4 h-4" />
            Undo Last Roll
          </button>
        )}

        {/* Wake Lock Status Indicator */}
        {wakeLock.supported && (
          <div className="mb-4 flex items-center justify-center gap-1.5 text-[10px] font-semibold text-emerald-200/80">
            <Sun className="w-3 h-3 text-amber-300" />
            {wakeLock.active ? 'Screen Wake Lock Active' : 'Wake Lock Ready'}
          </div>
        )}

        {/* Main Actions */}
        <div className="space-y-2">
          <button
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gradient-to-b from-amber-200 via-amber-400 to-amber-500 text-slate-950 font-black text-sm hover:brightness-110 transition cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Resume Match
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onRestart}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-bold text-white transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restart
            </button>
            <button
              onClick={onExitLobby}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-bold text-white transition cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              Setup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
