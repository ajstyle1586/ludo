import { Crown, RotateCcw, Home } from 'lucide-react';
import type { GameState } from '../../game/types';
import { getPlayerById } from '../../game/engine';

interface VictoryModalProps {
  state: GameState;
  onRematch: () => void;
  onLobby: () => void;
}

const RANK_BADGE = ['🥇', '🥈', '🥉'];

export function VictoryModal({ state, onRematch, onLobby }: VictoryModalProps) {
  const champion = state.winners[0] ? getPlayerById(state, state.winners[0]) : undefined;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-3xl border border-amber-300/50 bg-[#091836]/94 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.7)] text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-b from-amber-200 to-amber-500 shadow-lg shadow-amber-900/50 mb-3">
          <Crown className="w-9 h-9 text-slate-950" />
        </div>
        <h2 className="text-3xl font-black bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent">
          {champion?.name ?? 'Winner'} Wins!
        </h2>
        <p className="text-xs text-sky-200/75 mt-1 mb-5">
          Completed in {state.turnCount} turns
        </p>

        <div className="space-y-2 mb-6 text-left">
          {state.winners.map((pid, idx) => {
            const p = getPlayerById(state, pid);
            if (!p) return null;
            return (
              <div
                key={pid}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border ${
                  idx === 0
                    ? 'bg-amber-400/15 border-amber-300/55'
                    : 'bg-white/6 border-white/10'
                }`}
              >
                <span className="text-lg w-7 text-center">{RANK_BADGE[idx] ?? `#${idx + 1}`}</span>
                <span
                  className="w-4 h-4 rounded-full border border-white/80 shrink-0"
                  style={{ backgroundColor: p.hex }}
                />
                <span className="font-bold text-sm text-white flex-1">{p.name}</span>
                <span className="text-[11px] font-semibold text-sky-200/70">
                  {idx === 0 ? 'Champion' : `Rank #${idx + 1}`}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex gap-2.5">
          <button
            onClick={onRematch}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-gradient-to-b from-amber-200 via-amber-400 to-amber-500 text-slate-950 font-black text-sm hover:brightness-110 transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Rematch
          </button>
          <button
            onClick={onLobby}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-white/8 hover:bg-white/14 border border-white/15 text-sky-100 font-bold text-sm transition cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Lobby
          </button>
        </div>
      </div>
    </div>
  );
}
