export type BaseId = 'blue' | 'red' | 'green' | 'yellow';

export type PlayerColorKey =
  | 'blue'
  | 'red'
  | 'green'
  | 'yellow'
  | 'purple'
  | 'orange'
  | 'pink'
  | 'teal';

export type TokensPerPlayer = 1 | 2 | 4;

export interface PlayerConfig {
  id: string;
  seatIndex: number; // 0..7 slot index
  name: string;
  colorKey: PlayerColorKey;
  hex: string;
  darkHex: string;
  lightHex: string;
  baseId: BaseId;
  isPartner: boolean; // true for P5-P8 sharing a base
  isBot?: boolean;
}

export interface TokenState {
  id: string;
  playerId: string;
  tokenIndex: number;
  /** -1 = inside home base, 0..50 = outer track steps from player's start, 51..55 = home stretch, 56 = finished Home */
  step: number;
}

export type GamePhase =
  | 'LOBBY'
  | 'WAITING_ROLL'
  | 'ROLLING'
  | 'WAITING_MOVE'
  | 'MOVING'
  | 'GAME_OVER';

export type ExtraTurnReason = 'SIX' | 'CAPTURE' | 'HOME' | null;

export interface MoveAnimationData {
  tokenId: string;
  playerId: string;
  fromStep: number;
  toStep: number;
  pathSteps: number[]; // inclusive sequence of intermediate steps after fromStep up to toStep
  capturedTokenIds: string[];
  landedStar: boolean;
  reachedHome: boolean;
  extraTurnReason: ExtraTurnReason;
  startedAt: number;
}

export type GameEventType =
  | 'DICE_ROLLED'
  | 'THREE_SIXES'
  | 'NO_MOVES'
  | 'MOVE_STARTED'
  | 'TOKEN_CAPTURED'
  | 'TOKEN_STAR'
  | 'TOKEN_HOME'
  | 'PLAYER_WON'
  | 'GAME_OVER'
  | 'GAME_STARTED';

export interface GameEvent {
  id: number;
  type: GameEventType;
  playerId?: string;
  tokenId?: string;
  diceValue?: number;
  worldPos?: [number, number, number];
  color?: string;
  secondaryColor?: string;
  message?: string;
}

export interface UndoSnapshot {
  tokens: TokenState[];
  currentPlayerIndex: number;
  diceValue: number | null;
  consecutiveSixes: number;
  dryTurnsSinceSix: Record<string, number>;
  winners: string[];
  turnCount: number;
  label: string;
}

export interface GameState {
  phase: GamePhase;
  playerCount: number;
  tokensPerPlayer: TokensPerPlayer;
  players: PlayerConfig[];
  tokens: TokenState[];
  currentPlayerIndex: number;
  diceValue: number | null;
  lastRollId: number;
  consecutiveSixes: number;
  dryTurnsSinceSix: Record<string, number>; // per-player consecutive turns without rolling a 6
  pityDiceEnabled: boolean; // Fast Dice: guaranteed 6 after 4 dry turns when token in base
  legalTokenIds: string[];
  winners: string[]; // playerIds in finish order
  pendingMove: MoveAnimationData | null;
  toastMessage: string | null;
  turnCount: number;
  eventCounter: number;
  lastEvents: GameEvent[];
  allowUndo: boolean;
  undoSnapshot: UndoSnapshot | null;
}

export type GameAction =
  | {
      type: 'START_GAME';
      playerCount: number;
      tokensPerPlayer: TokensPerPlayer;
      customNames?: Record<number, string>;
      botSeats?: number[];
      allowUndo?: boolean;
      pityDiceEnabled?: boolean;
    }
  | { type: 'RESET_TO_LOBBY' }
  | { type: 'RESTART_GAME' }
  | { type: 'SET_PITY_DICE'; enabled: boolean }
  | { type: 'BEGIN_ROLL'; diceValue: number }
  | { type: 'FINISH_ROLL' }
  | { type: 'SELECT_TOKEN'; tokenId: string }
  | { type: 'FINISH_MOVE' }
  | { type: 'UNDO_LAST' }
  | { type: 'CLEAR_TOAST' };
