import * as THREE from 'three';

/**
 * High-poly classic Ludo King pin-style teardrop token geometry.
 * LatheGeometry with 64 radial segments (48+ requirement) and smooth beveled collar rings.
 */
export function createTokenPinGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.31, 0.0),
    new THREE.Vector2(0.34, 0.025),
    new THREE.Vector2(0.345, 0.075),
    new THREE.Vector2(0.32, 0.12),
    // Lower beveled collar step
    new THREE.Vector2(0.28, 0.145),
    new THREE.Vector2(0.285, 0.175),
    new THREE.Vector2(0.245, 0.21),
    // Swept concave teardrop neck
    new THREE.Vector2(0.20, 0.28),
    new THREE.Vector2(0.165, 0.37),
    new THREE.Vector2(0.14, 0.47),
    new THREE.Vector2(0.132, 0.56),
    // Upper collar ledge under crown head
    new THREE.Vector2(0.165, 0.61),
    new THREE.Vector2(0.185, 0.64),
    new THREE.Vector2(0.155, 0.67),
  ];

  // Plump glossy spherical crown dome
  const domeCenterY = 0.82;
  const domeR = 0.22;
  const domeSteps = 14;
  for (let i = 0; i <= domeSteps; i++) {
    const t = i / domeSteps;
    const angle = -Math.PI * 0.36 + t * (Math.PI * 0.86);
    const x = Math.max(0.001, Math.cos(angle) * domeR);
    const y = domeCenterY + Math.sin(angle) * domeR;
    pts.push(new THREE.Vector2(x, y));
  }

  const geom = new THREE.LatheGeometry(pts, 64);
  geom.computeVertexNormals();
  return geom;
}

/** Metallic brushed collar ring encircling the neck of each teardrop token. */
export function createTokenCollarGeometry(): THREE.TorusGeometry {
  return new THREE.TorusGeometry(0.172, 0.022, 16, 48);
}

/** Secondary base rim ring for luxury tabletop token aesthetic. */
export function createTokenBaseRingGeometry(): THREE.TorusGeometry {
  return new THREE.TorusGeometry(0.292, 0.017, 14, 48);
}

export interface PipPlacement {
  faceValue: number;
  normal: [number, number, number];
  position: [number, number, number];
  quaternion: THREE.Quaternion;
}

const PIP_OFFSET = 0.27;
const PIP_PATTERNS: Record<number, Array<[number, number]>> = {
  1: [[0, 0]],
  2: [
    [-PIP_OFFSET, -PIP_OFFSET],
    [PIP_OFFSET, PIP_OFFSET],
  ],
  3: [
    [-PIP_OFFSET, -PIP_OFFSET],
    [0, 0],
    [PIP_OFFSET, PIP_OFFSET],
  ],
  4: [
    [-PIP_OFFSET, -PIP_OFFSET],
    [PIP_OFFSET, -PIP_OFFSET],
    [-PIP_OFFSET, PIP_OFFSET],
    [PIP_OFFSET, PIP_OFFSET],
  ],
  5: [
    [-PIP_OFFSET, -PIP_OFFSET],
    [PIP_OFFSET, -PIP_OFFSET],
    [0, 0],
    [-PIP_OFFSET, PIP_OFFSET],
    [PIP_OFFSET, PIP_OFFSET],
  ],
  6: [
    [-PIP_OFFSET, -PIP_OFFSET],
    [PIP_OFFSET, -PIP_OFFSET],
    [-PIP_OFFSET, 0],
    [PIP_OFFSET, 0],
    [-PIP_OFFSET, PIP_OFFSET],
    [PIP_OFFSET, PIP_OFFSET],
  ],
};

/**
 * Standard dice face layout (opposite faces always sum to 7):
 * +Y = 1, -Y = 6
 * +Z = 2, -Z = 5
 * +X = 3, -X = 4
 */
export const DICE_FACES: Array<{
  value: number;
  normal: [number, number, number];
  tangent: [number, number, number];
  bitangent: [number, number, number];
}> = [
  { value: 1, normal: [0, 1, 0], tangent: [1, 0, 0], bitangent: [0, 0, 1] },
  { value: 6, normal: [0, -1, 0], tangent: [1, 0, 0], bitangent: [0, 0, -1] },
  { value: 2, normal: [0, 0, 1], tangent: [1, 0, 0], bitangent: [0, -1, 0] },
  { value: 5, normal: [0, 0, -1], tangent: [-1, 0, 0], bitangent: [0, -1, 0] },
  { value: 3, normal: [1, 0, 0], tangent: [0, 0, -1], bitangent: [0, -1, 0] },
  { value: 4, normal: [-1, 0, 0], tangent: [0, 0, 1], bitangent: [0, -1, 0] },
];

/** Exact target Euler/Quaternion rotating local face normal to world +Y (facing straight up). */
export function getDiceTargetQuaternion(value: number): THREE.Quaternion {
  const face = DICE_FACES.find((f) => f.value === value) ?? DICE_FACES[0];
  const n = new THREE.Vector3(...face.normal);
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(n, up);
  // Slight pleasing yaw variation or crisp aligned orientation
  return q;
}

/**
 * High-poly chamfered rounded dice body with REAL recessed 3D concave dimples carved into each face.
 * Uses analytic rounded-box SDF clamping + smooth spherical bowl indentation at every pip.
 */
export function createCarvedDiceGeometries(size = 1.0): {
  bodyGeometry: THREE.BufferGeometry;
  pipBowlGeometry: THREE.BufferGeometry;
  pips: PipPlacement[];
} {
  const half = size * 0.5;
  const cornerRadius = size * 0.165;
  const innerHalf = half - cornerRadius;

  const segs = 40;
  const bodyGeometry = new THREE.BoxGeometry(size, size, size, segs, segs, segs);
  const posAttr = bodyGeometry.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const clamped = new THREE.Vector3();
  const dir = new THREE.Vector3();

  // First pass: project vertices onto exact RoundedBox surface
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i);
    clamped.set(
      Math.max(-innerHalf, Math.min(innerHalf, v.x)),
      Math.max(-innerHalf, Math.min(innerHalf, v.y)),
      Math.max(-innerHalf, Math.min(innerHalf, v.z))
    );
    dir.subVectors(v, clamped);
    const len = dir.length();
    if (len > 1e-6) {
      dir.multiplyScalar(cornerRadius / len);
      v.addVectors(clamped, dir);
    }
    posAttr.setXYZ(i, v.x, v.y, v.z);
  }

  // Build pip centers on all 6 faces
  const pips: PipPlacement[] = [];
  const pipRadius = size * 0.108;
  const pipDepth = size * 0.056;
  const upVec = new THREE.Vector3(0, 1, 0);

  for (const face of DICE_FACES) {
    const n = new THREE.Vector3(...face.normal);
    const t = new THREE.Vector3(...face.tangent);
    const b = new THREE.Vector3(...face.bitangent);
    const quat = new THREE.Quaternion().setFromUnitVectors(upVec, n);

    for (const [pu, pv] of PIP_PATTERNS[face.value]) {
      const center = n
        .clone()
        .multiplyScalar(half)
        .addScaledVector(t, pu * size)
        .addScaledVector(b, pv * size);

      pips.push({
        faceValue: face.value,
        normal: face.normal,
        position: [center.x, center.y, center.z],
        quaternion: quat.clone(),
      });
    }
  }

  // Second pass: carve smooth concave spherical bowls into the rounded cube faces
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i);
    for (const face of DICE_FACES) {
      const n = face.normal;
      const dot = v.x * n[0] + v.y * n[1] + v.z * n[2];
      // Only affect vertices on this face
      if (dot < half - size * 0.08) continue;

      const patterns = PIP_PATTERNS[face.value];
      for (const [pu, pv] of patterns) {
        const cx = n[0] * half + face.tangent[0] * pu * size + face.bitangent[0] * pv * size;
        const cy = n[1] * half + face.tangent[1] * pu * size + face.bitangent[1] * pv * size;
        const cz = n[2] * half + face.tangent[2] * pu * size + face.bitangent[2] * pv * size;

        const dx = v.x - cx;
        const dy = v.y - cy;
        const dz = v.z - cz;
        // Distance projected onto face tangent plane
        const proj = dx * n[0] + dy * n[1] + dz * n[2];
        const tx = dx - proj * n[0];
        const ty = dy - proj * n[1];
        const tz = dz - proj * n[2];
        const dist = Math.sqrt(tx * tx + ty * ty + tz * tz);

        const bevelR = pipRadius * 1.18;
        if (dist < bevelR) {
          const normD = dist / bevelR;
          // Smooth raised-edge bowl transition
          const bowl = Math.cos(normD * Math.PI * 0.5);
          const carve = pipDepth * bowl * bowl;
          v.x -= n[0] * carve;
          v.y -= n[1] * carve;
          v.z -= n[2] * carve;
        }
      }
    }
    posAttr.setXYZ(i, v.x, v.y, v.z);
  }

  posAttr.needsUpdate = true;
  bodyGeometry.computeVertexNormals();

  // Concave glossy dark pip inlay dish seated accurately inside each carved dimple
  const pipBowlGeometry = new THREE.SphereGeometry(pipRadius * 0.86, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
  // Invert vertically so it curves smoothly downward like a recessed glossy enamel dot
  pipBowlGeometry.scale(1, -0.38, 1);
  pipBowlGeometry.translate(0, -pipDepth * 0.16, 0);
  pipBowlGeometry.computeVertexNormals();

  return { bodyGeometry, pipBowlGeometry, pips };
}

/** Rounded rectangle helper for beveled wooden outer board frame and brass inlay trim. */
function makeRoundedRectShape(halfW: number, halfH: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const r = Math.min(radius, halfW, halfH);
  s.moveTo(-halfW + r, -halfH);
  s.lineTo(halfW - r, -halfH);
  s.quadraticCurveTo(halfW, -halfH, halfW, -halfH + r);
  s.lineTo(halfW, halfH - r);
  s.quadraticCurveTo(halfW, halfH, halfW - r, halfH);
  s.lineTo(-halfW + r, halfH);
  s.quadraticCurveTo(-halfW, halfH, -halfW, halfH - r);
  s.lineTo(-halfW, -halfH + r);
  s.quadraticCurveTo(-halfW, -halfH, -halfW + r, -halfH);
  return s;
}

function makeRoundedRectHole(halfW: number, halfH: number, radius: number): THREE.Path {
  const p = new THREE.Path();
  const r = Math.min(radius, halfW, halfH);
  p.moveTo(-halfW + r, -halfH);
  p.lineTo(halfW - r, -halfH);
  p.quadraticCurveTo(halfW, -halfH, halfW, -halfH + r);
  p.lineTo(halfW, halfH - r);
  p.quadraticCurveTo(halfW, halfH, halfW - r, halfH);
  p.lineTo(-halfW + r, halfH);
  p.quadraticCurveTo(-halfW, halfH, -halfW, halfH - r);
  p.lineTo(-halfW, -halfH + r);
  p.quadraticCurveTo(-halfW, -halfH, -halfW + r, -halfH);
  return p;
}

/** Beveled 3D wooden outer board frame with crisp rounded corners. */
export function createBoardFrameGeometry(
  outerHalf = 8.48,
  innerHalf = 7.62,
  outerRadius = 1.0,
  innerRadius = 0.24,
  depth = 0.56
): THREE.ExtrudeGeometry {
  const shape = makeRoundedRectShape(outerHalf, outerHalf, outerRadius);
  shape.holes.push(makeRoundedRectHole(innerHalf, innerHalf, innerRadius));
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize: 0.16,
    bevelThickness: 0.15,
    curveSegments: 24,
  });
  geom.rotateX(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/** Slender brushed-brass inlay frame encircling the 15x15 play surface. */
export function createBrassTrimGeometry(): THREE.ExtrudeGeometry {
  return createBoardFrameGeometry(7.64, 7.52, 0.22, 0.1, 0.22);
}

/** Beveled glossy inner white box inside each 6x6 corner base. */
export function createRoundedPlateGeometry(halfSize: number, radius: number, height: number): THREE.ExtrudeGeometry {
  const shape = makeRoundedRectShape(halfSize, halfSize, radius);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.06,
    bevelThickness: 0.04,
    curveSegments: 16,
  });
  geom.rotateX(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/** Single beveled center finish triangle wedge pointing from center (0,0) toward +X side edge. */
export function createFinishTriangleGeometry(halfSpan = 1.49, height = 0.08): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(halfSpan, -halfSpan);
  shape.lineTo(halfSpan, halfSpan);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
  geom.rotateX(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}
