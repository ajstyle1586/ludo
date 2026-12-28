import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  options?: {
    repeat?: [number, number];
    colorSpace?: THREE.ColorSpace;
    anisotropy?: number;
  }
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options?.colorSpace ?? THREE.SRGBColorSpace;
  tex.anisotropy = options?.anisotropy ?? 4;
  tex.wrapS = options?.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = options?.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (options?.repeat) {
    tex.repeat.set(options.repeat[0], options.repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

export interface PBRMapSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/** Rich matte-satin tile texture with subtle beveled grid seam & micro ceramic grain. */
export function createTilePBRTextures(): PBRMapSet {
  const size = 256;
  const [mapC, mCtx] = createCanvas(size, size);
  const [roughC, rCtx] = createCanvas(size, size);
  const [bumpC, bCtx] = createCanvas(size, size);

  // Neutral white base so instanceColor multiplies cleanly
  const grad = mCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, '#f4f6fa');
  grad.addColorStop(1, '#e8ecf2');
  mCtx.fillStyle = grad;
  mCtx.fillRect(0, 0, size, size);

  // Crisp subtle recessed grid seam border
  mCtx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
  mCtx.lineWidth = 10;
  mCtx.strokeRect(5, 5, size - 10, size - 10);

  // Subtle inner satin highlight bevel
  mCtx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  mCtx.lineWidth = 4;
  mCtx.strokeRect(12, 12, size - 24, size - 24);

  // Roughness map (lower near center satin, higher inside seam)
  rCtx.fillStyle = '#5c5c5c'; // ~0.36 satin finish
  rCtx.fillRect(0, 0, size, size);
  rCtx.strokeStyle = '#c8c8c8';
  rCtx.lineWidth = 12;
  rCtx.strokeRect(6, 6, size - 12, size - 12);

  // Bump map (raised plateau, beveled chamfer border)
  bCtx.fillStyle = '#e8e8e8';
  bCtx.fillRect(0, 0, size, size);
  bCtx.strokeStyle = '#404040';
  bCtx.lineWidth = 14;
  bCtx.strokeRect(7, 7, size - 14, size - 14);
  bCtx.strokeStyle = '#b4b4b4';
  bCtx.lineWidth = 6;
  bCtx.strokeRect(14, 14, size - 28, size - 28);

  // Fine micro ceramic grain
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const alpha = 0.018 + Math.random() * 0.02;
    mCtx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(15,23,42,${alpha})`;
    mCtx.fillRect(x, y, 2, 2);
    const rv = Math.floor(82 + Math.random() * 28);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 3, 3);
  }

  return {
    map: finalizeTexture(mapC),
    roughnessMap: finalizeTexture(roughC, { colorSpace: THREE.NoColorSpace }),
    bumpMap: finalizeTexture(bumpC, { colorSpace: THREE.NoColorSpace }),
  };
}

/** Walnut/mahogany hardwood frame PBR maps with organic flowing grain. */
export function createWoodPBRTextures(): PBRMapSet {
  const size = 512;
  const [mapC, mCtx] = createCanvas(size, size);
  const [roughC, rCtx] = createCanvas(size, size);
  const [bumpC, bCtx] = createCanvas(size, size);

  mCtx.fillStyle = '#4b2814';
  mCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#4a4a4a';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Flowing wood grain bands
  for (let y = 0; y < size; y++) {
    const wave =
      Math.sin(y * 0.045) * 0.5 +
      Math.sin(y * 0.13 + 1.4) * 0.3 +
      Math.sin(y * 0.31) * 0.2;
    const shade = Math.floor(58 + wave * 24 + (Math.random() - 0.5) * 8);
    const r = Math.min(255, Math.max(0, shade + 28));
    const g = Math.min(255, Math.max(0, Math.floor(shade * 0.62)));
    const b = Math.min(255, Math.max(0, Math.floor(shade * 0.34)));
    mCtx.fillStyle = `rgb(${r},${g},${b})`;
    mCtx.fillRect(0, y, size, 1);

    const rv = Math.min(255, Math.max(0, Math.floor(78 + wave * 34)));
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, size, 1);

    const bv = Math.min(255, Math.max(0, Math.floor(128 + wave * 38)));
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, size, 1);
  }

  // Fine dark pore streaks
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 35 + Math.random() * 140;
    mCtx.fillStyle = `rgba(26, 11, 5, ${0.14 + Math.random() * 0.2})`;
    mCtx.fillRect(x, y, len, 1.5);
    bCtx.fillStyle = 'rgba(40,40,40,0.45)';
    bCtx.fillRect(x, y, len, 1.5);
  }

  // Subtle rich sheen diagonal modulation
  const sheen = mCtx.createLinearGradient(0, 0, size, size);
  sheen.addColorStop(0, 'rgba(255, 210, 165, 0.08)');
  sheen.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  sheen.addColorStop(1, 'rgba(18, 8, 4, 0.14)');
  mCtx.fillStyle = sheen;
  mCtx.fillRect(0, 0, size, size);

  return {
    map: finalizeTexture(mapC, { repeat: [2, 2] }),
    roughnessMap: finalizeTexture(roughC, { repeat: [2, 2], colorSpace: THREE.NoColorSpace }),
    bumpMap: finalizeTexture(bumpC, { repeat: [2, 2], colorSpace: THREE.NoColorSpace }),
  };
}

/** Dark royal blue geometric patterned Ludo King-inspired background surface PBR maps. */
export function createRoyalTablePBRTextures(): PBRMapSet {
  const size = 1024;
  const [mapC, mCtx] = createCanvas(size, size);
  const [roughC, rCtx] = createCanvas(size, size);
  const [bumpC, bCtx] = createCanvas(size, size);

  // Rich navy base gradient
  const bg = mCtx.createRadialGradient(size / 2, size / 2, 60, size / 2, size / 2, size * 0.72);
  bg.addColorStop(0, '#13316b');
  bg.addColorStop(0.55, '#0b1e48');
  bg.addColorStop(1, '#06112b');
  mCtx.fillStyle = bg;
  mCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#8a8a8a';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  // Crisp repeating royal diamond & octagon star lattice
  const step = 128;
  for (let gx = 0; gx < size + step; gx += step) {
    for (let gy = 0; gy < size + step; gy += step) {
      // Soft diamond tile fill
      mCtx.save();
      mCtx.translate(gx, gy);
      mCtx.rotate(Math.PI / 4);
      mCtx.fillStyle = 'rgba(56, 130, 246, 0.055)';
      mCtx.fillRect(-step * 0.34, -step * 0.34, step * 0.68, step * 0.68);
      mCtx.strokeStyle = 'rgba(125, 195, 255, 0.14)';
      mCtx.lineWidth = 2;
      mCtx.strokeRect(-step * 0.34, -step * 0.34, step * 0.68, step * 0.68);

      // Subtle inner gold filigree dot
      mCtx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      mCtx.beginPath();
      mCtx.arc(0, 0, 4, 0, Math.PI * 2);
      mCtx.fill();
      mCtx.restore();

      // Interlocking half-step subtle royal star
      const mx = gx + step / 2;
      const my = gy + step / 2;
      mCtx.save();
      mCtx.translate(mx, my);
      mCtx.strokeStyle = 'rgba(96, 165, 250, 0.11)';
      mCtx.lineWidth = 1.5;
      mCtx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 22 : 9;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) mCtx.moveTo(px, py);
        else mCtx.lineTo(px, py);
      }
      mCtx.closePath();
      mCtx.stroke();
      mCtx.restore();

      // Roughness & bump embossing
      rCtx.save();
      rCtx.translate(gx, gy);
      rCtx.rotate(Math.PI / 4);
      rCtx.strokeStyle = '#555555';
      rCtx.lineWidth = 3;
      rCtx.strokeRect(-step * 0.34, -step * 0.34, step * 0.68, step * 0.68);
      rCtx.restore();

      bCtx.save();
      bCtx.translate(gx, gy);
      bCtx.rotate(Math.PI / 4);
      bCtx.strokeStyle = '#b8b8b8';
      bCtx.lineWidth = 3;
      bCtx.strokeRect(-step * 0.34, -step * 0.34, step * 0.68, step * 0.68);
      bCtx.restore();
    }
  }

  // Ambient dark blue edge vignette baked into the surface
  const vig = mCtx.createRadialGradient(size / 2, size / 2, size * 0.22, size / 2, size / 2, size * 0.7);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2, 6, 23, 0.58)');
  mCtx.fillStyle = vig;
  mCtx.fillRect(0, 0, size, size);

  return {
    map: finalizeTexture(mapC),
    roughnessMap: finalizeTexture(roughC, { colorSpace: THREE.NoColorSpace }),
    bumpMap: finalizeTexture(bumpC, { colorSpace: THREE.NoColorSpace }),
  };
}

/** Crisp 5-point classic Ludo King safe-zone star icon texture. */
export function createStarIconTexture(strokeColor = '#334155', fillColor = '#E2E8F0'): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const outerR = 96;
  const innerR = 40;

  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const grad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, fillColor);
  grad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(15, 23, 42, 0.25)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = strokeColor;
  ctx.stroke();

  // Inner faceted star lines for luxury sheen
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * (outerR * 0.85), cy + Math.sin(angle) * (outerR * 0.85));
  }
  ctx.stroke();
  ctx.restore();

  return finalizeTexture(canvas);
}

/** Bold directional arrow texture pointing right (+X). Rotate mesh on Y to aim. */
export function createArrowIconTexture(color = '#FFFFFF', outlineColor = 'rgba(15,23,42,0.28)'): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.beginPath();
  ctx.moveTo(-78, -28);
  ctx.lineTo(6, -28);
  ctx.lineTo(6, -68);
  ctx.lineTo(86, 0);
  ctx.lineTo(6, 68);
  ctx.lineTo(6, 28);
  ctx.lineTo(-78, 28);
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(15,23,42,0.22)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outlineColor;
  ctx.stroke();
  ctx.restore();

  return finalizeTexture(canvas);
}

/** Ivory resin micro-texture for the high-poly 3D dice body. */
export function createIvoryDiceTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 256;
  const [mapC, mCtx] = createCanvas(size, size);
  const [roughC, rCtx] = createCanvas(size, size);

  const grad = mCtx.createRadialGradient(size * 0.4, size * 0.35, 10, size / 2, size / 2, size * 0.72);
  grad.addColorStop(0, '#fffdf7');
  grad.addColorStop(0.65, '#f8f2e4');
  grad.addColorStop(1, '#ebe2cf');
  mCtx.fillStyle = grad;
  mCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#242424'; // ultra-glossy ivory resin
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    mCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(180,158,122,0.04)';
    mCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(mapC),
    roughnessMap: finalizeTexture(roughC, { colorSpace: THREE.NoColorSpace }),
  };
}

/** Soft radial AO contact shadow disc under tokens and dice. */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.58)');
  grad.addColorStop(0.45, 'rgba(2, 6, 23, 0.34)');
  grad.addColorStop(0.78, 'rgba(2, 6, 23, 0.08)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(canvas);
}

/** Subtle circular recessed token pad texture inside white home boxes. */
export function createPadRingTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy - 12, 16, cx, cy, 118);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.72, '#e2e8f0');
  grad.addColorStop(1, '#94a3b8');

  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 102, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 6;
  ctx.stroke();

  return finalizeTexture(canvas);
}
