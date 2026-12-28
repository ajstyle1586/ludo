import type { BaseId, PlayerColorKey, PlayerConfig, TokensPerPlayer } from './types';

export const BOARD_GRID = 15;
export const TILE_SIZE = 1;
export const BOARD_SPAN = BOARD_GRID * TILE_SIZE;
export const BOARD_HALF = BOARD_SPAN / 2;
export const BOARD_SURFACE_Y = 0;

/** Convert 15x15 grid (row 0=top/-Z, col 0=left/-X) to world [x, z] center of tile. */
export function gridToWorld(row: number, col: number): [number, number] {
  return [col - 7, row - 7];
}

export interface ColorPalette {
  hex: string;
  darkHex: string;
  lightHex: string;
  label: string;
}

export const COLOR_PALETTES: Record<PlayerColorKey, ColorPalette> = {
  red: { hex: '#E53935', darkHex: '#9A1B18', lightHex: '#FF7961', label: 'Red' },
  green: { hex: '#009B4D', darkHex: '#006230', lightHex: '#4CD383', label: 'Green' },
  blue: { hex: '#29B6F6', darkHex: '#0277BD', lightHex: '#7CE0FF', label: 'Blue' },
  yellow: { hex: '#FDD835', darkHex: '#C69700', lightHex: '#FFF176', label: 'Yellow' },
  purple: { hex: '#8E24AA', darkHex: '#5A0E71', lightHex: '#C669DF', label: 'Purple' },
  orange: { hex: '#FB8C00', darkHex: '#B55B00', lightHex: '#FFB74D', label: 'Orange' },
  pink: { hex: '#D81B60', darkHex: '#8E0E3D', lightHex: '#F46A9A', label: 'Pink' },
  teal: { hex: '#00897B', darkHex: '#00564C', lightHex: '#4DB6AC', label: 'Teal' },
};

export interface BaseMetadata {
  id: BaseId;
  name: string;
  hex: string;
  darkHex: string;
  lightHex: string;
  startIndex: number; // outer track index 0..51
  homeEntryIndex: number; // outer track index just before turning into home stretch
  homeStretch: [number, number][]; // 5 [row, col] tiles leading to center
  baseTopLeft: [number, number]; // [row, col] top-left corner of 6x6 base
  centerWorld: [number, number]; // world [x, z] center of the 6x6 base
  arrowYaw: number; // direction from base start tile along track (radians around Y, 0 = +X)
  homeEntryYaw: number; // direction entering home stretch from homeEntryIndex
  cornerHud: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  partnerColorKey: PlayerColorKey;
}

/**
 * Exact 52-tile clockwise outer track matching classic Ludo King 15x15 layout.
 * Index 0  = Red start    (row 6, col 1)
 * Index 13 = Green start  (row 1, col 8)
 * Index 26 = Yellow start (row 8, col 13)
 * Index 39 = Blue start   (row 13, col 6)
 */
export const OUTER_TRACK: [number, number][] = [
  // Red arm top row moving right (0..4)
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  // Green arm left col moving up (5..10)
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  // Top edge turning right (11..12)
  [0, 7], [0, 8],
  // Green arm right col moving down (13..17)
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  // Yellow arm top row moving right (18..23)
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  // Right edge turning down (24..25)
  [7, 14], [8, 14],
  // Yellow arm bottom row moving left (26..30)
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  // Blue arm right col moving down (31..36)
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  // Bottom edge turning left (37..38)
  [14, 7], [14, 6],
  // Blue arm left col moving up (39..43)
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  // Red arm bottom row moving left (44..49)
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  // Left edge turning up (50..51)
  [7, 0], [6, 0],
];

/** The 4 white star safe-zone indices (8 steps ahead of each start tile). */
export const STAR_TRACK_INDICES = new Set<number>([8, 21, 34, 47]);

/** The 4 colored starting arrow safe-zone indices. */
export const START_TRACK_INDICES = new Set<number>([0, 13, 26, 39]);

/** All 8 global safe-zone track indices (no player can ever capture here). */
export const GLOBAL_SAFE_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);

export const BASE_METADATA: Record<BaseId, BaseMetadata> = {
  red: {
    id: 'red',
    name: 'Red',
    hex: COLOR_PALETTES.red.hex,
    darkHex: COLOR_PALETTES.red.darkHex,
    lightHex: COLOR_PALETTES.red.lightHex,
    startIndex: 0,
    homeEntryIndex: 50,
    homeStretch: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    baseTopLeft: [0, 0],
    centerWorld: [-4.5, -4.5],
    arrowYaw: 0, // +X (right)
    homeEntryYaw: 0,
    cornerHud: 'top-left',
    partnerColorKey: 'pink',
  },
  green: {
    id: 'green',
    name: 'Green',
    hex: COLOR_PALETTES.green.hex,
    darkHex: COLOR_PALETTES.green.darkHex,
    lightHex: COLOR_PALETTES.green.lightHex,
    startIndex: 13,
    homeEntryIndex: 11,
    homeStretch: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    baseTopLeft: [0, 9],
    centerWorld: [4.5, -4.5],
    arrowYaw: -Math.PI / 2, // +Z (down)
    homeEntryYaw: -Math.PI / 2,
    cornerHud: 'top-right',
    partnerColorKey: 'orange',
  },
  yellow: {
    id: 'yellow',
    name: 'Yellow',
    hex: COLOR_PALETTES.yellow.hex,
    darkHex: COLOR_PALETTES.yellow.darkHex,
    lightHex: COLOR_PALETTES.yellow.lightHex,
    startIndex: 26,
    homeEntryIndex: 24,
    homeStretch: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    baseTopLeft: [9, 9],
    centerWorld: [4.5, 4.5],
    arrowYaw: Math.PI, // -X (left)
    homeEntryYaw: Math.PI,
    cornerHud: 'bottom-right',
    partnerColorKey: 'teal',
  },
  blue: {
    id: 'blue',
    name: 'Blue',
    hex: COLOR_PALETTES.blue.hex,
    darkHex: COLOR_PALETTES.blue.darkHex,
    lightHex: COLOR_PALETTES.blue.lightHex,
    startIndex: 39,
    homeEntryIndex: 37,
    homeStretch: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
    baseTopLeft: [9, 0],
    centerWorld: [-4.5, 4.5],
    arrowYaw: Math.PI / 2, // -Z (up)
    homeEntryYaw: Math.PI / 2,
    cornerHud: 'bottom-left',
    partnerColorKey: 'purple',
  },
};

export const BASE_ORDER: BaseId[] = ['red', 'green', 'yellow', 'blue'];

/**
 * Exact 8-player slot mapping matching the specification:
 * P1 Blue   (Bottom-Left)   | P5 Purple shares Blue's base
 * P2 Red    (Top-Left)      | P7 Pink   shares Red's base
 * P3 Green  (Top-Right)     | P6 Orange shares Green's base
 * P4 Yellow (Bottom-Right)  | P8 Teal   shares Yellow's base
 */
export const PLAYER_SLOT_TEMPLATES: Omit<PlayerConfig, 'id' | 'name' | 'isBot'>[] = [
  {
    seatIndex: 0,
    colorKey: 'blue',
    hex: COLOR_PALETTES.blue.hex,
    darkHex: COLOR_PALETTES.blue.darkHex,
    lightHex: COLOR_PALETTES.blue.lightHex,
    baseId: 'blue',
    isPartner: false,
  },
  {
    seatIndex: 1,
    colorKey: 'red',
    hex: COLOR_PALETTES.red.hex,
    darkHex: COLOR_PALETTES.red.darkHex,
    lightHex: COLOR_PALETTES.red.lightHex,
    baseId: 'red',
    isPartner: false,
  },
  {
    seatIndex: 2,
    colorKey: 'green',
    hex: COLOR_PALETTES.green.hex,
    darkHex: COLOR_PALETTES.green.darkHex,
    lightHex: COLOR_PALETTES.green.lightHex,
    baseId: 'green',
    isPartner: false,
  },
  {
    seatIndex: 3,
    colorKey: 'yellow',
    hex: COLOR_PALETTES.yellow.hex,
    darkHex: COLOR_PALETTES.yellow.darkHex,
    lightHex: COLOR_PALETTES.yellow.lightHex,
    baseId: 'yellow',
    isPartner: false,
  },
  {
    seatIndex: 4,
    colorKey: 'purple',
    hex: COLOR_PALETTES.purple.hex,
    darkHex: COLOR_PALETTES.purple.darkHex,
    lightHex: COLOR_PALETTES.purple.lightHex,
    baseId: 'blue',
    isPartner: true,
  },
  {
    seatIndex: 5,
    colorKey: 'orange',
    hex: COLOR_PALETTES.orange.hex,
    darkHex: COLOR_PALETTES.orange.darkHex,
    lightHex: COLOR_PALETTES.orange.lightHex,
    baseId: 'green',
    isPartner: true,
  },
  {
    seatIndex: 6,
    colorKey: 'pink',
    hex: COLOR_PALETTES.pink.hex,
    darkHex: COLOR_PALETTES.pink.darkHex,
    lightHex: COLOR_PALETTES.pink.lightHex,
    baseId: 'red',
    isPartner: true,
  },
  {
    seatIndex: 7,
    colorKey: 'teal',
    hex: COLOR_PALETTES.teal.hex,
    darkHex: COLOR_PALETTES.teal.darkHex,
    lightHex: COLOR_PALETTES.teal.lightHex,
    baseId: 'yellow',
    isPartner: true,
  },
];

export const DEFAULT_PLAYER_NAMES: string[] = [
  'Blue',
  'Red',
  'Green',
  'Yellow',
  'Purple',
  'Orange',
  'Pink',
  'Teal',
];

/** Clockwise house-by-house rotation order starting at Bottom-Left (Blue). */
export const CLOCKWISE_HOUSE_ORDER: BaseId[] = ['blue', 'red', 'green', 'yellow'];

/**
 * Returns active player seat indices in strict clockwise house-by-house order.
 * - For 2-player classic mode: opposite corners (Blue -> Green).
 * - For shared houses (5-8P): both co-home players take consecutive turns
 *   before advancing to the next house (e.g. 6P: Blue -> Purple -> Red -> Green -> Orange -> Yellow).
 */
export function getActiveSeatIndices(playerCount: number): number[] {
  if (playerCount === 2) return [0, 2]; // Blue & Green
  if (playerCount === 3) return [0, 1, 2]; // Blue, Red, Green

  const count = Math.min(8, Math.max(2, playerCount));
  const activeSeats = Array.from({ length: count }, (_, i) => i);

  return CLOCKWISE_HOUSE_ORDER.flatMap((baseId) =>
    activeSeats
      .filter((seatIdx) => PLAYER_SLOT_TEMPLATES[seatIdx].baseId === baseId)
      .sort(
        (a, b) =>
          Number(PLAYER_SLOT_TEMPLATES[a].isPartner) -
          Number(PLAYER_SLOT_TEMPLATES[b].isPartner)
      )
  );
}

/**
 * Returns the 6 outer track indices that form the Friendly Co-Home Safe Zone
 * for the two players sharing a given corner base.
 */
export function getCoHomeSafeTrackIndices(baseId: BaseId): number[] {
  const start = BASE_METADATA[baseId].startIndex;
  return Array.from({ length: 6 }, (_, i) => (start + i) % 52);
}

/** Returns true if trackIndex (0..51) is in the 6-box co-home safe zone for baseId. */
export function isInCoHomeSafeZone(baseId: BaseId, trackIndex: number): boolean {
  const start = BASE_METADATA[baseId].startIndex;
  const dist = (trackIndex - start + 52) % 52;
  return dist >= 0 && dist < 6;
}

/** Convert a player's relative step (0..50) to outer track index (0..51), or null otherwise. */
export function stepToTrackIndex(baseId: BaseId, step: number): number | null {
  if (step < 0 || step > 50) return null;
  return (BASE_METADATA[baseId].startIndex + step) % 52;
}

/** White inner square size inside each 6x6 colored base. */
export const INNER_BASE_BOX_SIZE = 4.08;

/**
 * Compute world [x, z] positions for a player's base token pads.
 * Cleanly adapts between solo (1 player in base) and shared (2 players in base)
 * for 1, 2, or 4 tokens per player so tokens never clip or overlap.
 */
export function getBasePadWorldPositions(
  baseId: BaseId,
  isShared: boolean,
  isPartner: boolean,
  tokensPerPlayer: TokensPerPlayer
): [number, number][] {
  const [cx, cz] = BASE_METADATA[baseId].centerWorld;

  if (!isShared) {
    if (tokensPerPlayer === 1) {
      return [[cx, cz]];
    }
    if (tokensPerPlayer === 2) {
      return [
        [cx - 0.92, cz],
        [cx + 0.92, cz],
      ];
    }
    // Classic 4 pads in 2x2 grid
    const d = 0.94;
    return [
      [cx - d, cz - d],
      [cx + d, cz - d],
      [cx - d, cz + d],
      [cx + d, cz + d],
    ];
  }

  // Shared base: owner occupies top half (zOffset = -0.94), partner occupies bottom half (zOffset = +0.94)
  const zOffset = isPartner ? 0.94 : -0.94;
  const rowZ = cz + zOffset;

  if (tokensPerPlayer === 1) {
    return [[cx, rowZ]];
  }
  if (tokensPerPlayer === 2) {
    return [
      [cx - 0.94, rowZ],
      [cx + 0.94, rowZ],
    ];
  }
  // 4 tokens per player in shared base -> crisp 4-in-a-row inside their half
  const xs = [-1.42, -0.47, 0.47, 1.42];
  return xs.map((dx) => [cx + dx, rowZ]);
}

/** Pad radius scaled cleanly so 8 tokens in a shared base have crisp margins. */
export function getBasePadRadius(isShared: boolean, tokensPerPlayer: TokensPerPlayer): number {
  if (isShared && tokensPerPlayer === 4) return 0.37;
  if (isShared && tokensPerPlayer === 2) return 0.56;
  if (isShared && tokensPerPlayer === 1) return 0.62;
  if (tokensPerPlayer === 4) return 0.56;
  return 0.64;
}

/** Exact home-stretch or center-finish world coordinate for a player token. */
export function getStepWorldPosition(
  baseId: BaseId,
  step: number,
  tokenIndex: number,
  isShared: boolean,
  isPartner: boolean,
  tokensPerPlayer: TokensPerPlayer
): [number, number] {
  if (step === -1) {
    const pads = getBasePadWorldPositions(baseId, isShared, isPartner, tokensPerPlayer);
    return pads[tokenIndex] ?? pads[0];
  }

  if (step >= 0 && step <= 50) {
    const idx = (BASE_METADATA[baseId].startIndex + step) % 52;
    const [r, c] = OUTER_TRACK[idx];
    return gridToWorld(r, c);
  }

  if (step >= 51 && step <= 55) {
    const stretchIdx = step - 51;
    const [r, c] = BASE_METADATA[baseId].homeStretch[stretchIdx];
    return gridToWorld(r, c);
  }

  // Step 56: Center Finish Triangle wedge
  const angleByBase: Record<BaseId, number> = {
    red: Math.PI, // left (-X)
    green: -Math.PI / 2, // top (-Z)
    yellow: 0, // right (+X)
    blue: Math.PI / 2, // bottom (+Z)
  };
  const angle = angleByBase[baseId];
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  const perpX = -dirZ;
  const perpZ = dirX;
  const lateral = isPartner ? 0.24 : isShared ? -0.24 : 0;
  const spread = ((tokenIndex % 2) - 0.5) * 0.22;
  const radial = step === 56 ? 0.92 - Math.floor(tokenIndex / 2) * 0.26 : 0.9;
  return [dirX * radial + perpX * (lateral + spread), dirZ * radial + perpZ * (lateral + spread)];
}

/** Unique logical position key for grouping tokens on the same board tile. */
export function getTileKey(baseId: BaseId, step: number): string {
  if (step < 0) return `base:${baseId}`;
  if (step === 56) return `home:${baseId}`;
  if (step >= 51) return `stretch:${baseId}:${step}`;
  const trackIdx = (BASE_METADATA[baseId].startIndex + step) % 52;
  return `track:${trackIdx}`;
}
