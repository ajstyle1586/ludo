import { useState } from 'react';
import {
  Crown,
  Users,
  Shield,
  Bot,
  User,
  Sparkles,
  Volume2,
  VolumeX,
  WifiOff,
  Undo2,
  Smartphone,
} from 'lucide-react';
import {
  BASE_METADATA,
  DEFAULT_PLAYER_NAMES,
  PLAYER_SLOT_TEMPLATES,
  getActiveSeatIndices,
} from '../../game/boardData';
import type { TokensPerPlayer } from '../../game/types';
import { soundEngine } from '../../audio/soundEngine';

interface LobbyModalProps {
  muted: boolean;
  onToggleMute: () => void;
  onStart: (opts: {
    playerCount: number;
    tokensPerPlayer: TokensPerPlayer;
    customNames: Record<number, string>;
    botSeats: number[];
    allowUndo: boolean;
  }) => void;
}

export function LobbyModal({ muted, onToggleMute, onStart }: LobbyModalProps) {
  const [playerCount, setPlayerCount] = useState<number>(4);
  const [tokensPerPlayer, setTokensPerPlayer] = useState<TokensPerPlayer>(4);
  const [customNames, setCustomNames] = useState<Record<number, string>>({});
  const [botSeats, setBotSeats] = useState<number[]>([]);
  const [allowUndo, setAllowUndo] = useState<boolean>(false);

  const isSharedMode = playerCount >= 5;
  const activeSeats = getActiveSeatIndices(playerCount);

  const handleSelectPlayerCount = (count: number) => {
    soundEngine.playClick();
    setPlayerCount(count);
    // Smart default: 2 tokens in 5-8P Shared-Home mode, 4 tokens in Classic 2-4P
    setTokensPerPlayer(count >= 5 ? 2 : 4);
  };

  const toggleBot = (seatIndex: number) => {
    soundEngine.playClick();
    setBotSeats((prev) =>
      prev.includes(seatIndex) ? prev.filter((s) => s !== seatIndex) : [...prev, seatIndex]
    );
  };

  const handleStart = () => {
    soundEngine.unlock();
    soundEngine.playHomeChime();
    onStart({
      playerCount,
      tokensPerPlayer,
      customNames,
      botSeats,
      allowUndo,
    });
  };

  return (
    <div className="safe-area-hud absolute inset-0 z-30 flex items-center justify-center bg-slate-950/60 backdrop-blur-[3px]">
      <div className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl border border-amber-300/30 bg-[#091836]/94 shadow-[0_24px_80px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl p-4 sm:p-6">
        {/* Top Audio Toggle */}
        <button
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          className="absolute top-3.5 right-3.5 p-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-amber-200 transition cursor-pointer"
        >
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>

        {/* Title Header */}
        <div className="text-center mb-4 pr-10 sm:pr-0">
          <div className="inline-flex flex-wrap items-center justify-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-300/35 text-emerald-200 text-[10px] sm:text-[11px] font-bold tracking-wider uppercase mb-2">
            <WifiOff className="w-3 h-3" />
            100% Offline
            <span className="opacity-50">·</span>
            <Smartphone className="w-3 h-3" />
            Single-Phone Pass &amp; Play
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent drop-shadow flex items-center justify-center gap-2">
            <Crown className="w-7 h-7 sm:w-8 sm:h-8 text-amber-300 shrink-0" />
            LUDO ROYAL 3D
          </h1>
          <p className="text-xs text-sky-200/75 mt-1">
            2–8 players on one device · No backend, no login, no internet needed
          </p>
        </div>

        {/* Player Count Selector (2-8) */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2 gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-200/80 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-amber-300" />
              Players
            </span>
            <span
              className={`text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                isSharedMode
                  ? 'bg-purple-500/20 border-purple-300/40 text-purple-200'
                  : 'bg-amber-400/15 border-amber-300/35 text-amber-200'
              }`}
            >
              {isSharedMode ? 'Shared-Home Mode' : 'Classic Mode'}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {[2, 3, 4, 5, 6, 7, 8].map((n) => {
              const selected = playerCount === n;
              const shared = n >= 5;
              return (
                <button
                  key={n}
                  onClick={() => handleSelectPlayerCount(n)}
                  className={`py-2.5 sm:py-3 rounded-xl font-extrabold text-sm sm:text-base transition border cursor-pointer ${
                    selected
                      ? shared
                        ? 'bg-gradient-to-b from-purple-500 to-fuchsia-700 border-purple-200/80 text-white shadow-lg shadow-purple-900/50 scale-[1.04]'
                        : 'bg-gradient-to-b from-amber-300 to-amber-500 border-amber-100 text-slate-950 shadow-lg shadow-amber-900/50 scale-[1.04]'
                      : 'bg-white/6 hover:bg-white/12 border-white/12 text-white/85'
                  }`}
                >
                  {n}P
                </button>
              );
            })}
          </div>
        </div>

        {/* Tokens Per Player Toggle */}
        <div className="mb-3.5">
          <div className="text-xs font-bold uppercase tracking-wider text-sky-200/80 mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            Tokens Per Player
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { v: 1 as TokensPerPlayer, label: '1 Token', sub: 'Quick Race' },
                { v: 2 as TokensPerPlayer, label: '2 Tokens', sub: isSharedMode ? 'Recommended' : 'Fast Game' },
                { v: 4 as TokensPerPlayer, label: '4 Tokens', sub: isSharedMode ? 'Long Match' : 'Classic' },
              ] as const
            ).map((opt) => {
              const active = tokensPerPlayer === opt.v;
              return (
                <button
                  key={opt.v}
                  onClick={() => {
                    soundEngine.playClick();
                    setTokensPerPlayer(opt.v);
                  }}
                  className={`px-2.5 py-2.5 rounded-xl border text-center transition cursor-pointer ${
                    active
                      ? 'bg-sky-400/22 border-sky-300/75 text-white shadow-inner'
                      : 'bg-white/5 hover:bg-white/10 border-white/10 text-sky-100/75'
                  }`}
                >
                  <div className="text-xs sm:text-sm font-bold">{opt.label}</div>
                  <div className="text-[10px] opacity-75">{opt.sub}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Co-Home Safe Zone Rule Notice for 5-8P */}
        {isSharedMode && (
          <div className="mb-3.5 flex items-start gap-2.5 p-2.5 sm:p-3 rounded-2xl bg-indigo-950/85 border border-indigo-400/35 text-[11px] sm:text-xs text-indigo-100/90">
            <Shield className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-300">6-Box Co-Home Safe Zone:</span>{' '}
              Co-home partners cannot capture each other on their first 6 tiles (glowing dual-color border). Other bases can still capture them!
            </div>
          </div>
        )}

        {/* Active Player Seat Roster */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 mb-4">
          {activeSeats.map((seatIdx) => {
            const tpl = PLAYER_SLOT_TEMPLATES[seatIdx];
            const isBot = botSeats.includes(seatIdx);
            const baseMeta = BASE_METADATA[tpl.baseId];
            return (
              <div
                key={seatIdx}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/6 border border-white/10"
              >
                <span
                  className="w-5 h-5 rounded-full shrink-0 border-2 border-white/85 shadow"
                  style={{ backgroundColor: tpl.hex }}
                />
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    maxLength={14}
                    value={customNames[seatIdx] ?? DEFAULT_PLAYER_NAMES[seatIdx]}
                    onChange={(e) =>
                      setCustomNames((prev) => ({ ...prev, [seatIdx]: e.target.value }))
                    }
                    className="w-full bg-transparent text-sm font-semibold text-white outline-none focus:text-amber-200 placeholder:text-white/40"
                    placeholder={`Player ${seatIdx + 1}`}
                  />
                  <div className="text-[10px] text-sky-200/60 leading-none">
                    P{seatIdx + 1} · {tpl.isPartner ? `Shares ${baseMeta.name}` : `${baseMeta.name} base`}
                  </div>
                </div>
                <button
                  onClick={() => toggleBot(seatIdx)}
                  title={isBot ? 'AI Bot (tap for Human)' : 'Human (tap for AI Bot)'}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 border transition cursor-pointer ${
                    isBot
                      ? 'bg-amber-400/20 border-amber-300/50 text-amber-200'
                      : 'bg-white/8 border-white/15 text-sky-100/80 hover:bg-white/15'
                  }`}
                >
                  {isBot ? <Bot className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                  {isBot ? 'AI' : 'P'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Optional Undo Toggle (Disabled by Default) */}
        <label className="mb-4 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:bg-white/8 transition">
          <div className="flex items-center gap-2 text-xs text-sky-100/85">
            <Undo2 className="w-4 h-4 text-sky-300 shrink-0" />
            <div>
              <div className="font-semibold">Allow Undo Mistap</div>
              <div className="text-[10px] text-sky-200/60">Off by default for fair pass-and-play</div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={allowUndo}
            onChange={(e) => {
              soundEngine.playClick();
              setAllowUndo(e.target.checked);
            }}
            className="w-4 h-4 accent-amber-400 cursor-pointer"
          />
        </label>

        {/* Big Thumb-Friendly Play Button */}
        <button
          onClick={handleStart}
          className="w-full py-4 px-6 rounded-2xl font-black text-base sm:text-lg tracking-wide text-slate-950 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-500 hover:brightness-110 active:scale-[0.985] transition shadow-[0_10px_32px_rgba(245,158,11,0.48)] border border-amber-100 cursor-pointer"
        >
          PLAY {playerCount}-PLAYER LUDO
        </button>
      </div>
    </div>
  );
}
