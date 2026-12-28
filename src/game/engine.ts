import {
  BASE_METADATA,
  GLOBAL_SAFE_INDICES,
  PLAYER_SLOT_TEMPLATES,
  DEFAULT_PLAYER_NAMES,
  getActiveSeatIndices,
  getStepWorldPosition,
  isInCoHomeSafeZone,
  stepToTrackIndex,
} from './boardData';
import type {
  BaseId,
  ExtraTurnReason,
  GameAction,
  GameEvent,
  GameState,
  PlayerConfig,
  TokenState,
  TokensPerPlayer,
} from './types';

export const FINISH_STEP = 56;

export function isBaseShared(players: PlayerConfig[], baseId: BaseId): boolean {
  return players.filter((p) => p.baseId === baseId).length > 1;
}

export function getPlayerById(state: GameState, playerId: string): PlayerConfig | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function createInitialLobbyState(): GameState {
  return {
    phase: 'LOBBY',
    playerCount: 4,
    tokensPerPlayer: 4,
    players: [],
    tokens: [],
    currentPlayerIndex: 0,
    diceValue: null,
    lastRollId: 0,
    consecutiveSixes: 0,
    dryTurnsSinceSix: {},
    pityDiceEnabled: true,
    legalTokenIds: [],
    winners: [],
    pendingMove: null,
    toastMessage: null,
    turnCount: 1,
    eventCounter: 0,
    lastEvents: [],
    allowUndo: false,
    undoSnapshot: null,
  };
}

function buildPlayers(
  playerCount: number,
  customNames?: Record<number, string>,
  botSeats?: number[]
): PlayerConfig[] {
  const seats = getActiveSeatIndices(playerCount);
  const botSet = new Set(botSeats ?? []);
  return seats.map((seatIndex) => {
    const tpl = PLAYER_SLOT_TEMPLATES[seatIndex];
    const custom = customNames?.[seatIndex]?.trim();
    return {
      ...tpl,
      id: `p-${seatIndex}`,
      name: custom && custom.length > 0 ? custom : DEFAULT_PLAYER_NAMES[seatIndex],
      isBot: botSet.has(seatIndex),
    };
  });
}

function buildTokens(players: PlayerConfig[], tokensPerPlayer: TokensPerPlayer): TokenState[] {
  const tokens: TokenState[] = [];
  for (const p of players) {
    for (let i = 0; i < tokensPerPlayer; i++) {
      tokens.push({
        id: `${p.id}-t${i}`,
        playerId: p.id,
        tokenIndex: i,
        step: -1,
      });
    }
  }
  return tokens;
}

function pushEvent(
  state: GameState,
  event: Omit<GameEvent, 'id'>
): { counter: number; event: GameEvent } {
  const counter = state.eventCounter + 1;
  return { counter, event: { ...event, id: counter } };
}

/** Determine all legal token IDs the active player can move for a given dice roll. */
export function getLegalTokenIds(
  state: GameState,
  playerId: string,
  diceValue: number
): string[] {
  const myTokens = state.tokens.filter((t) => t.playerId === playerId);
  const legal: string[] = [];

  for (const t of myTokens) {
    if (t.step === FINISH_STEP) continue;
    if (t.step === -1) {
      if (diceValue === 6) legal.push(t.id);
    } else if (t.step + diceValue <= FINISH_STEP) {
      legal.push(t.id);
    }
  }

  return legal;
}

/**
 * Determine which enemy tokens are captured when mover lands on targetStep.
 * Enforces:
 * - Global safe zones (4 stars + 4 colored starting tiles)
 * - Co-home 6-box friendly safe zone for players sharing the same base
 * - Different-base opponents CAN capture players inside another base's co-home zone (except star & start tile)
 */
export function findCapturedTokens(
  state: GameState,
  mover: PlayerConfig,
  targetStep: number
): TokenState[] {
  if (targetStep < 0 || targetStep > 50) return [];

  const targetTrackIdx = stepToTrackIndex(mover.baseId, targetStep);
  if (targetTrackIdx === null) return [];

  // Star and colored starting arrow tiles are universally safe
  if (GLOBAL_SAFE_INDICES.has(targetTrackIdx)) return [];

  const captured: TokenState[] = [];

  for (const other of state.tokens) {
    if (other.playerId === mover.id) continue;
    if (other.step < 0 || other.step > 50) continue;

    const otherPlayer = getPlayerById(state, other.playerId);
    if (!otherPlayer) continue;

    const otherTrackIdx = stepToTrackIndex(otherPlayer.baseId, other.step);
    if (otherTrackIdx !== targetTrackIdx) continue;

    // Check Co-Home 6-Box Friendly Safe Zone Rule
    if (
      otherPlayer.baseId === mover.baseId &&
      isInCoHomeSafeZone(mover.baseId, targetTrackIdx)
    ) {
      // Friendly co-home partners cannot capture each other in their first 6 tiles
      continue;
    }

    captured.push(other);
  }

  return captured;
}

function advanceToNextActivePlayer(state: GameState): number {
  const n = state.players.length;
  if (n === 0) return 0;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (state.currentPlayerIndex + offset) % n;
    if (!state.winners.includes(state.players[idx].id)) {
      return idx;
    }
  }
  return state.currentPlayerIndex;
}

function countRemainingPlayers(state: GameState, winners: string[]): number {
  return state.players.filter((p) => !winners.includes(p.id)).length;
}

/** Smart lightweight bot move scoring (used only when user enables AI seats). */
export function chooseBotMove(state: GameState): string | null {
  if (state.legalTokenIds.length === 0 || state.diceValue === null) return null;
  if (state.legalTokenIds.length === 1) return state.legalTokenIds[0];

  const mover = state.players[state.currentPlayerIndex];
  let bestId = state.legalTokenIds[0];
  let bestScore = -Infinity;

  for (const tid of state.legalTokenIds) {
    const tok = state.tokens.find((t) => t.id === tid);
    if (!tok) continue;
    const toStep = tok.step === -1 ? 0 : tok.step + state.diceValue;
    let score = 0;

    if (toStep === FINISH_STEP) score += 120;
    const captures = findCapturedTokens(state, mover, toStep);
    if (captures.length > 0) score += 100 + captures.length * 40;
    if (tok.step === -1 && state.diceValue === 6) score += 65;

    const trackIdx = stepToTrackIndex(mover.baseId, toStep);
    if (trackIdx !== null && GLOBAL_SAFE_INDICES.has(trackIdx)) score += 35;
    if (trackIdx !== null && isInCoHomeSafeZone(mover.baseId, trackIdx)) score += 10;

    // Prefer advancing tokens closer to home
    score += toStep * 0.6;
    if (toStep > 50) score += 30;

    // Avoid breaking out of a safe tile unnecessarily unless scoring
    const currIdx = stepToTrackIndex(mover.baseId, tok.step);
    if (currIdx !== null && GLOBAL_SAFE_INDICES.has(currIdx)) score -= 8;

    if (score > bestScore) {
      bestScore = score;
      bestId = tid;
    }
  }

  return bestId;
}

const UINT32_RANGE = 0x100000000; // 2^32
const DICE_REJECTION_LIMIT = UINT32_RANGE - (UINT32_RANGE % 6); // 4294967292 (exact multiple of 6)

/**
 * Cryptographically secure uniform die roll (1..6) using rejection sampling
 * to eliminate modulo bias completely (exact 1/6 = 16.666...% probability per face).
 */
export function rollFairDice(): number {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    while (true) {
      cryptoObj.getRandomValues(buf);
      const val = buf[0];
      if (val < DICE_REJECTION_LIMIT) {
        return (val % 6) + 1;
      }
    }
  }
  return Math.floor(Math.random() * 6) + 1;
}

/**
 * Rolls a die for `playerId` honoring the optional Fast Dice pity rule:
 * if `pityDiceEnabled` is true, the player has >= 1 token locked in base (`step === -1`),
 * and `dryTurnsSinceSix[playerId] >= 4` (i.e. 5th consecutive turn without a 6), return 6.
 */
export function rollDiceForPlayer(state: GameState, playerId: string): number {
  if (state.pityDiceEnabled) {
    const dryTurns = state.dryTurnsSinceSix[playerId] ?? 0;
    const hasTokenInBase = state.tokens.some(
      (t) => t.playerId === playerId && t.step === -1
    );
    if (dryTurns >= 4 && hasTokenInBase) {
      return 6;
    }
  }
  return rollFairDice();
}

function createZeroDryTurns(players: PlayerConfig[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const p of players) map[p.id] = 0;
  return map;
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'START_GAME': {
      const players = buildPlayers(action.playerCount, action.customNames, action.botSeats);
      const tokens = buildTokens(players, action.tokensPerPlayer);
      let eventCounter = state.eventCounter + 1;
      const startEvt: GameEvent = {
        id: eventCounter,
        type: 'GAME_STARTED',
        message: `${players.length} Players · ${action.tokensPerPlayer} Token${action.tokensPerPlayer > 1 ? 's' : ''}`,
      };
      return {
        ...createInitialLobbyState(),
        phase: 'WAITING_ROLL',
        playerCount: players.length,
        tokensPerPlayer: action.tokensPerPlayer,
        players,
        tokens,
        currentPlayerIndex: 0,
        dryTurnsSinceSix: createZeroDryTurns(players),
        pityDiceEnabled: action.pityDiceEnabled ?? state.pityDiceEnabled,
        allowUndo: Boolean(action.allowUndo),
        undoSnapshot: null,
        eventCounter,
        lastEvents: [startEvt],
        toastMessage: `${players[0].name}'s turn to roll!`,
      };
    }

    case 'SET_PITY_DICE':
      return {
        ...state,
        pityDiceEnabled: action.enabled,
      };

    case 'RESTART_GAME': {
      if (state.players.length === 0) return state;
      const tokens = buildTokens(state.players, state.tokensPerPlayer);
      const ev = pushEvent(state, { type: 'GAME_STARTED', message: 'Rematch started!' });
      return {
        ...state,
        phase: 'WAITING_ROLL',
        tokens,
        currentPlayerIndex: 0,
        diceValue: null,
        consecutiveSixes: 0,
        dryTurnsSinceSix: createZeroDryTurns(state.players),
        legalTokenIds: [],
        winners: [],
        pendingMove: null,
        undoSnapshot: null,
        turnCount: 1,
        toastMessage: `Rematch! ${state.players[0].name}'s turn`,
        eventCounter: ev.counter,
        lastEvents: [ev.event],
      };
    }

    case 'UNDO_LAST': {
      if (!state.allowUndo || !state.undoSnapshot) return state;
      if (state.phase === 'ROLLING' || state.phase === 'MOVING' || state.phase === 'LOBBY') {
        return state;
      }
      const snap = state.undoSnapshot;
      const restoredPlayer = state.players[snap.currentPlayerIndex];
      return {
        ...state,
        phase: 'WAITING_ROLL',
        tokens: snap.tokens,
        currentPlayerIndex: snap.currentPlayerIndex,
        diceValue: null,
        consecutiveSixes: snap.consecutiveSixes,
        dryTurnsSinceSix: { ...snap.dryTurnsSinceSix },
        legalTokenIds: [],
        winners: snap.winners,
        pendingMove: null,
        turnCount: snap.turnCount,
        undoSnapshot: null,
        toastMessage: `Undone · ${restoredPlayer?.name ?? 'Player'}'s turn to roll`,
      };
    }

    case 'RESET_TO_LOBBY':
      return {
        ...createInitialLobbyState(),
        pityDiceEnabled: state.pityDiceEnabled,
      };

    case 'CLEAR_TOAST':
      return { ...state, toastMessage: null };

    case 'BEGIN_ROLL': {
      if (state.phase !== 'WAITING_ROLL') return state;
      const value = Math.max(1, Math.min(6, Math.round(action.diceValue)));
      const undoSnapshot = state.allowUndo
        ? {
            tokens: state.tokens.map((t) => ({ ...t })),
            currentPlayerIndex: state.currentPlayerIndex,
            diceValue: state.diceValue,
            consecutiveSixes: state.consecutiveSixes,
            dryTurnsSinceSix: { ...state.dryTurnsSinceSix },
            winners: [...state.winners],
            turnCount: state.turnCount,
            label: `${state.players[state.currentPlayerIndex]?.name ?? 'Player'}'s roll`,
          }
        : null;
      return {
        ...state,
        phase: 'ROLLING',
        diceValue: value,
        lastRollId: state.lastRollId + 1,
        legalTokenIds: [],
        toastMessage: null,
        undoSnapshot,
      };
    }

    case 'FINISH_ROLL': {
      if (state.phase !== 'ROLLING' || state.diceValue === null) return state;
      const player = state.players[state.currentPlayerIndex];
      const dice = state.diceValue;
      const newSixCount = dice === 6 ? state.consecutiveSixes + 1 : 0;
      const updatedDryTurns = {
        ...state.dryTurnsSinceSix,
        [player.id]: dice === 6 ? 0 : (state.dryTurnsSinceSix[player.id] ?? 0) + 1,
      };

      let counter = state.eventCounter;
      const events: GameEvent[] = [];
      const addEvt = (e: Omit<GameEvent, 'id'>) => {
        counter += 1;
        events.push({ ...e, id: counter });
      };

      addEvt({ type: 'DICE_ROLLED', playerId: player.id, diceValue: dice });

      // Three consecutive 6s forfeit the turn
      if (newSixCount >= 3) {
        addEvt({
          type: 'THREE_SIXES',
          playerId: player.id,
          message: `${player.name} rolled three 6s! Turn forfeited`,
        });
        const nextIdx = advanceToNextActivePlayer(state);
        return {
          ...state,
          phase: 'WAITING_ROLL',
          currentPlayerIndex: nextIdx,
          consecutiveSixes: 0,
          dryTurnsSinceSix: updatedDryTurns,
          legalTokenIds: [],
          turnCount: state.turnCount + 1,
          toastMessage: `Three 6s! ${player.name} forfeits turn`,
          eventCounter: counter,
          lastEvents: events,
        };
      }

      const legalIds = getLegalTokenIds(state, player.id, dice);

      if (legalIds.length === 0) {
        addEvt({
          type: 'NO_MOVES',
          playerId: player.id,
          message: `${player.name} has no legal moves`,
        });
        // Rolling a 6 with no legal moves passes turn? In Ludo King, if no piece can move on a 6, wait — actually if all pieces are home/near end, turn passes.
        // Wait: on standard Ludo King if you roll 6 and literally have no valid move (e.g. token at 52 needs <=4), you forfeit or reroll? Classic rule: pass turn if 0 legal moves.
        const nextIdx = advanceToNextActivePlayer(state);
        return {
          ...state,
          phase: 'WAITING_ROLL',
          currentPlayerIndex: nextIdx,
          consecutiveSixes: 0,
          dryTurnsSinceSix: updatedDryTurns,
          legalTokenIds: [],
          turnCount: state.turnCount + 1,
          toastMessage: `No legal moves for ${player.name}`,
          eventCounter: counter,
          lastEvents: events,
        };
      }

      return {
        ...state,
        phase: 'WAITING_MOVE',
        consecutiveSixes: newSixCount,
        dryTurnsSinceSix: updatedDryTurns,
        legalTokenIds: legalIds,
        toastMessage:
          legalIds.length === 1
            ? `${player.name} moving automatically...`
            : `${player.name}: tap a glowing token`,
        eventCounter: counter,
        lastEvents: events,
      };
    }

    case 'SELECT_TOKEN': {
      if (state.phase !== 'WAITING_MOVE' || state.diceValue === null) return state;
      if (!state.legalTokenIds.includes(action.tokenId)) return state;

      const token = state.tokens.find((t) => t.id === action.tokenId);
      const mover = state.players[state.currentPlayerIndex];
      if (!token || !mover) return state;

      const fromStep = token.step;
      const toStep = fromStep === -1 ? 0 : fromStep + state.diceValue;
      const pathSteps: number[] = [];
      if (fromStep === -1) {
        pathSteps.push(0);
      } else {
        for (let s = fromStep + 1; s <= toStep; s++) {
          pathSteps.push(s);
        }
      }

      const captures = findCapturedTokens(state, mover, toStep);
      const targetTrackIdx = stepToTrackIndex(mover.baseId, toStep);
      const landedStar =
        targetTrackIdx !== null &&
        GLOBAL_SAFE_INDICES.has(targetTrackIdx) &&
        fromStep !== -1;
      const reachedHome = toStep === FINISH_STEP;

      let extraTurnReason: ExtraTurnReason = null;
      if (reachedHome) extraTurnReason = 'HOME';
      else if (captures.length > 0) extraTurnReason = 'CAPTURE';
      else if (state.diceValue === 6) extraTurnReason = 'SIX';

      const ev = pushEvent(state, {
        type: 'MOVE_STARTED',
        playerId: mover.id,
        tokenId: token.id,
      });

      return {
        ...state,
        phase: 'MOVING',
        legalTokenIds: [],
        pendingMove: {
          tokenId: token.id,
          playerId: mover.id,
          fromStep,
          toStep,
          pathSteps,
          capturedTokenIds: captures.map((c) => c.id),
          landedStar,
          reachedHome,
          extraTurnReason,
          startedAt: performance.now(),
        },
        toastMessage: null,
        eventCounter: ev.counter,
        lastEvents: [ev.event],
      };
    }

    case 'FINISH_MOVE': {
      if (state.phase !== 'MOVING' || !state.pendingMove) return state;
      const move = state.pendingMove;
      const mover = getPlayerById(state, move.playerId);
      if (!mover) return state;

      const capturedSet = new Set(move.capturedTokenIds);
      const updatedTokens = state.tokens.map((t) => {
        if (t.id === move.tokenId) return { ...t, step: move.toStep };
        if (capturedSet.has(t.id)) return { ...t, step: -1 };
        return t;
      });

      const shared = isBaseShared(state.players, mover.baseId);
      const [wx, wz] = getStepWorldPosition(
        mover.baseId,
        move.toStep,
        updatedTokens.find((t) => t.id === move.tokenId)?.tokenIndex ?? 0,
        shared,
        mover.isPartner,
        state.tokensPerPlayer
      );

      let counter = state.eventCounter;
      const events: GameEvent[] = [];
      const addEvt = (e: Omit<GameEvent, 'id'>) => {
        counter += 1;
        events.push({ ...e, id: counter });
      };

      let toast: string | null = null;

      if (move.capturedTokenIds.length > 0) {
        const firstCaptured = state.tokens.find((t) => t.id === move.capturedTokenIds[0]);
        const capPlayer = firstCaptured ? getPlayerById(state, firstCaptured.playerId) : undefined;
        addEvt({
          type: 'TOKEN_CAPTURED',
          playerId: mover.id,
          tokenId: move.tokenId,
          worldPos: [wx, 0.35, wz],
          color: mover.hex,
          secondaryColor: capPlayer?.hex ?? '#FFD54F',
          message: `${mover.name} captured ${capPlayer?.name ?? 'opponent'}!`,
        });
        toast = `${mover.name} captured ${capPlayer?.name ?? 'an opponent'}! Bonus roll!`;
      }

      if (move.landedStar && move.capturedTokenIds.length === 0) {
        addEvt({
          type: 'TOKEN_STAR',
          playerId: mover.id,
          tokenId: move.tokenId,
          worldPos: [wx, 0.35, wz],
          color: mover.hex,
        });
      }

      if (move.reachedHome) {
        addEvt({
          type: 'TOKEN_HOME',
          playerId: mover.id,
          tokenId: move.tokenId,
          worldPos: [wx, 0.45, wz],
          color: mover.hex,
        });
        if (!toast) toast = `${mover.name} reached Home! Bonus roll!`;
      }

      // Check win condition for mover
      const moverDone = updatedTokens
        .filter((t) => t.playerId === mover.id)
        .every((t) => t.step === FINISH_STEP);

      let updatedWinners = state.winners;
      if (moverDone && !state.winners.includes(mover.id)) {
        updatedWinners = [...state.winners, mover.id];
        addEvt({
          type: 'PLAYER_WON',
          playerId: mover.id,
          worldPos: [0, 1.5, 0],
          color: mover.hex,
          message: `${mover.name} finished #${updatedWinners.length}!`,
        });
        toast = `${mover.name} finishes in #${updatedWinners.length} place!`;
      }

      // Check if game is over (1 or 0 players remaining)
      const remaining = countRemainingPlayers(state, updatedWinners);
      if (remaining <= 1) {
        const lastPlayer = state.players.find((p) => !updatedWinners.includes(p.id));
        const finalRankings = lastPlayer ? [...updatedWinners, lastPlayer.id] : updatedWinners;
        addEvt({
          type: 'GAME_OVER',
          playerId: finalRankings[0],
          worldPos: [0, 2.2, 0],
          color: getPlayerById(state, finalRankings[0])?.hex ?? '#FFD54F',
        });
        return {
          ...state,
          phase: 'GAME_OVER',
          tokens: updatedTokens,
          winners: finalRankings,
          pendingMove: null,
          legalTokenIds: [],
          consecutiveSixes: 0,
          toastMessage: `${getPlayerById(state, finalRankings[0])?.name ?? 'Winner'} wins!`,
          eventCounter: counter,
          lastEvents: events,
        };
      }

      // Decide next turn
      const getsExtraTurn = !moverDone && move.extraTurnReason !== null;
      const nextPlayerIndex = getsExtraTurn
        ? state.currentPlayerIndex
        : advanceToNextActivePlayer({ ...state, winners: updatedWinners });

      const nextPlayer = state.players[nextPlayerIndex];
      if (!toast) {
        toast = getsExtraTurn
          ? move.extraTurnReason === 'SIX'
            ? `${mover.name} rolled a 6! Roll again!`
            : `${mover.name} gets a bonus roll!`
          : `${nextPlayer.name}'s turn`;
      }

      return {
        ...state,
        phase: 'WAITING_ROLL',
        tokens: updatedTokens,
        winners: updatedWinners,
        currentPlayerIndex: nextPlayerIndex,
        consecutiveSixes: getsExtraTurn ? state.consecutiveSixes : 0,
        pendingMove: null,
        legalTokenIds: [],
        turnCount: getsExtraTurn ? state.turnCount : state.turnCount + 1,
        toastMessage: toast,
        eventCounter: counter,
        lastEvents: events,
      };
    }

    default:
      return state;
  }
}

export const BOARD_META_REF = BASE_METADATA;
