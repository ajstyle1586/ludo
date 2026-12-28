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
  Undo2,
  Play,
  Dices,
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
  visible: boolean;
  muted: boolean;
  pityDiceEnabled: boolean;
  onTogglePityDice: (enabled: boolean) => void;
  onToggleMute: () => void;
  onStart: (opts: {
    playerCount: number;
    tokensPerPlayer: TokensPerPlayer;
    customNames: Record<number, string>;
    botSeats: number[];
    allowUndo: boolean;
    pityDiceEnabled: boolean;
  }) => void;
}

export function LobbyModal({
  visible,
  muted,
  pityDiceEnabled,
  onTogglePityDice,
  onToggleMute,
  onStart,
}: LobbyModalProps) {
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
      pityDiceEnabled,
    });
  };

  return (
    <div
      className={`safe-area-hud fixed inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/55 backdrop-blur-[4px] transition-opacity duration-500 ease-out ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Top Corner Sound Toggle */}
      <button
        onClick={onToggleMute}
        aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        className="absolute top-[max(0.8rem,env(safe-area-inset-top))] right-[max(0.8rem,env(safe-area-inset-right))] z-10 p-2.5 rounded-2xl bg-[#091836]/85 hover:bg-white/15 border border-white/18 text-amber-200 shadow-lg backdrop-blur-md transition cursor-pointer"
      >
        {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
      </button>

      {/* Prominent Floating Custom Ludo AX Logo */}
      <div className="title-float-anim flex flex-col items-center mb-2.5 sm:mb-3 px-12 select-none">
        <img
          src="./ludo_ax_logo.png"
          alt="Ludo AX"
          className="w-28 h-28 sm:w-32 sm:h-32 object-contain drop-shadow-[0_10px_26px_rgba(251,191,36,0.38)]"
        />
        <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200 text-[10px] font-bold tracking-widest uppercase -mt-1">
          <Crown className="w-3 h-3" />
          Offline Pass &amp; Play
        </div>
      </div>

      {/* Main Thumb-Friendly Mobile Menu Card */}
      <div className="relative w-full max-w-lg max-h-[76dvh] overflow-y-auto rounded-3xl border border-amber-300/30 bg-[#091836]/92 shadow-[0_24px_80px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl p-4 sm:p-5">
        {/* Player Count Selector Pills (2P - 8P) */}
        <div className="mb-3.5">
          <div className="flex items-center justify-between mb-2 gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-200/85 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-amber-300" />
              Players
            </span>
            <span
              className={`text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                isSharedMode
                  ? 'bg-purple-500/22 border-purple-300/50 text-purple-100'
                  : 'bg-emerald-500/18 border-emerald-300/40 text-emerald-200'
              }`}
            >
              {isSharedMode ? 'Shared Home + 6-Box Safe' : 'Classic 4-Corner'}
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
                  className={`py-2.5 sm:py-3 rounded-xl font-extrabold text-sm transition border cursor-pointer ${
                    selected
                      ? shared
                        ? 'bg-gradient-to-b from-purple-500 to-fuchsia-700 border-purple-200/85 text-white shadow-lg shadow-purple-900/50 scale-[1.04]'
                        : 'bg-gradient-to-b from-amber-200 to-amber-500 border-amber-100 text-slate-950 shadow-lg shadow-amber-900/50 scale-[1.04]'
                      : 'bg-white/6 hover:bg-white/12 border-white/12 text-white/85'
                  }`}
                >
                  {n}P
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode / Token Toggle */}
        <div className="mb-3.5">
          <div className="text-xs font-bold uppercase tracking-wider text-sky-200/85 mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            Game Mode
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { v: 4 as TokensPerPlayer, label: 'Classic', sub: '4 Tokens' },
                { v: 2 as TokensPerPlayer, label: 'Fast', sub: '2 Tokens' },
                { v: 1 as TokensPerPlayer, label: 'Quick', sub: '1 Token' },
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
                  className={`px-2 py-2.5 rounded-xl border text-center transition cursor-pointer ${
                    active
                      ? 'bg-sky-400/22 border-sky-300/80 text-white shadow-inner'
                      : 'bg-white/5 hover:bg-white/10 border-white/10 text-sky-100/75'
                  }`}
                >
                  <div className="text-xs sm:text-sm font-extrabold">{opt.label}</div>
                  <div className="text-[10px] opacity-80">{opt.sub}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Shared-Home 6-Box Safe Rule Pill */}
        {isSharedMode && (
          <div className="mb-3 flex items-start gap-2 p-2.5 rounded-2xl bg-indigo-950/85 border border-indigo-400/35 text-[11px] text-indigo-100/90">
            <Shield className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>
              <strong className="text-amber-300">Shared Home + 6-Box Safe:</strong> Co-home partners take consecutive turns and can&apos;t cut each other on their first 6 tiles. Other bases still can!
            </span>
          </div>
        )}

        {/* Editable Player Names & Colors Preview (Clockwise House-by-House Turn Order) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mb-3.5">
          {activeSeats.map((seatIdx, turnIdx) => {
            const tpl = PLAYER_SLOT_TEMPLATES[seatIdx];
            const isBot = botSeats.includes(seatIdx);
            const baseMeta = BASE_METADATA[tpl.baseId];
            return (
              <div
                key={seatIdx}
                className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-white/6 border border-white/10"
              >
                <span
                  className="w-5 h-5 rounded-full shrink-0 border-2 border-white/85 shadow flex items-center justify-center text-[9px] font-black"
                  style={{
                    backgroundColor: tpl.hex,
                    color: tpl.colorKey === 'yellow' ? '#1e293b' : '#ffffff',
                  }}
                >
                  {turnIdx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    maxLength={14}
                    value={customNames[seatIdx] ?? DEFAULT_PLAYER_NAMES[seatIdx]}
                    onChange={(e) =>
                      setCustomNames((prev) => ({ ...prev, [seatIdx]: e.target.value }))
                    }
                    className="w-full bg-transparent text-sm font-semibold text-white outline-none focus:text-amber-200 placeholder:text-white/40"
                    placeholder={`Player ${turnIdx + 1}`}
                  />
                  <div className="text-[10px] text-sky-200/60 leading-none">
                    {tpl.isPartner ? `Shares ${baseMeta.name}` : `${baseMeta.name} base`}
                  </div>
                </div>
                <button
                  onClick={() => toggleBot(seatIdx)}
                  title={isBot ? 'AI Bot (tap for Human)' : 'Human (tap for AI Bot)'}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 border transition cursor-pointer ${
                    isBot
                      ? 'bg-amber-400/20 border-amber-300/50 text-amber-200'
                      : 'bg-white/8 border-white/15 text-sky-100/80 hover:bg-white/15'
                  }`}
                >
                  {isBot ? <Bot className="w-3 h-3" /> : <User className="w-3 h-3" />}
                  {isBot ? 'AI' : 'P'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Dice & Match Settings Toggles */}
        <div className="mb-3.5 space-y-2">
          <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white/6 border border-amber-300/20 cursor-pointer hover:bg-white/10 transition">
            <div className="flex items-center gap-2 text-xs text-sky-100/90">
              <Dices className="w-4 h-4 text-amber-300 shrink-0" />
              <div>
                <div className="font-bold">Fast Dice (Pity 6 after 4 turns)</div>
                <div className="text-[10px] text-sky-200/65">
                  {pityDiceEnabled
                    ? 'Guaranteed 6 on 5th dry turn if a token is in base'
                    : '100% Pure Crypto Random (exact 1/6 odds)'}
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={pityDiceEnabled}
              onChange={(e) => onTogglePityDice(e.target.checked)}
              className="w-4 h-4 accent-amber-400 cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:bg-white/8 transition">
            <div className="flex items-center gap-2 text-xs text-sky-100/85">
              <Undo2 className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="font-semibold">Allow Undo Mistap</span>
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
        </div>

        {/* Big Glossy PLAY CTA Button */}
        <button
          onClick={handleStart}
          className="relative w-full overflow-hidden py-4 px-6 rounded-2xl font-black text-lg tracking-wider text-slate-950 bg-gradient-to-b from-amber-100 via-amber-400 to-amber-500 hover:brightness-110 active:scale-[0.985] transition shadow-[0_10px_32px_rgba(245,158,11,0.52),inset_0_2px_0_rgba(255,255,255,0.75)] border border-amber-100 flex items-center justify-center gap-2.5 cursor-pointer"
        >
          <Play className="w-5 h-5 fill-slate-950" />
          PLAY
        </button>
      </div>
    </div>
  );
}
