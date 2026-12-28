import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BASE_METADATA,
  BASE_ORDER,
  GLOBAL_SAFE_INDICES,
  INNER_BASE_BOX_SIZE,
  OUTER_TRACK,
  STAR_TRACK_INDICES,
  START_TRACK_INDICES,
  getBasePadRadius,
  getBasePadWorldPositions,
  getCoHomeSafeTrackIndices,
  gridToWorld,
} from '../../game/boardData';
import type { BaseId, PlayerConfig, TokensPerPlayer } from '../../game/types';
import {
  createArrowIconTexture,
  createPadRingTexture,
  createRoyalTablePBRTextures,
  createStarIconTexture,
  createTilePBRTextures,
  createWoodPBRTextures,
} from '../../three/textures';
import {
  createBoardFrameGeometry,
  createBrassTrimGeometry,
  createFinishTriangleGeometry,
  createRoundedPlateGeometry,
} from '../../three/geometries';

interface Board3DProps {
  players: PlayerConfig[];
  activePlayer: PlayerConfig | null;
  tokensPerPlayer: TokensPerPlayer;
}

interface TileEntry {
  x: number;
  z: number;
  color: string;
}

interface PadEntry {
  x: number;
  z: number;
  radius: number;
  color: string;
}

const TEMP_OBJ = new THREE.Object3D();
const TEMP_COLOR = new THREE.Color();

export function Board3D({ players, activePlayer, tokensPerPlayer }: Board3DProps) {
  const whiteTilesRef = useRef<THREE.InstancedMesh>(null);
  const coloredTilesRef = useRef<THREE.InstancedMesh>(null);
  const padBgRef = useRef<THREE.InstancedMesh>(null);
  const padRingRef = useRef<THREE.InstancedMesh>(null);
  const coHomeGlowRefs = useRef<Array<THREE.Mesh | null>>([]);

  // Shared procedural PBR textures & geometries (properly disposed on unmount)
  const resources = useMemo(() => {
    const tilePBR = createTilePBRTextures();
    const woodPBR = createWoodPBRTextures();
    const tablePBR = createRoyalTablePBRTextures();
    const starTex = createStarIconTexture('#334155', '#CBD5E1');
    const whiteArrowTex = createArrowIconTexture('#FFFFFF', 'rgba(15,23,42,0.35)');
    const arrowByBase: Record<BaseId, THREE.CanvasTexture> = {
      red: createArrowIconTexture(BASE_METADATA.red.hex, 'rgba(15,23,42,0.28)'),
      green: createArrowIconTexture(BASE_METADATA.green.hex, 'rgba(15,23,42,0.28)'),
      blue: createArrowIconTexture(BASE_METADATA.blue.hex, 'rgba(15,23,42,0.28)'),
      yellow: createArrowIconTexture(BASE_METADATA.yellow.hex, 'rgba(15,23,42,0.28)'),
    };
    const padTex = createPadRingTexture();

    const frameGeom = createBoardFrameGeometry(8.56, 7.62, 1.05, 0.24, 0.62);
    const brassGeom = createBrassTrimGeometry();
    const basePlateGeom = createRoundedPlateGeometry(2.96, 0.14, 0.08);
    const innerWhiteBoxGeom = createRoundedPlateGeometry(INNER_BASE_BOX_SIZE / 2, 0.34, 0.085);
    const finishTriGeom = createFinishTriangleGeometry(1.49, 0.09);
    const tileGeom = new THREE.BoxGeometry(0.985, 0.06, 0.985);
    const padDiscGeom = new THREE.CylinderGeometry(1, 1, 0.025, 36);
    const padRingGeom = new THREE.RingGeometry(0.84, 1.06, 36);
    padRingGeom.rotateX(-Math.PI / 2);

    return {
      tilePBR,
      woodPBR,
      tablePBR,
      starTex,
      whiteArrowTex,
      arrowByBase,
      padTex,
      frameGeom,
      brassGeom,
      basePlateGeom,
      innerWhiteBoxGeom,
      finishTriGeom,
      tileGeom,
      padDiscGeom,
      padRingGeom,
    };
  }, []);

  useEffect(() => {
    return () => {
      resources.tilePBR.map.dispose();
      resources.tilePBR.roughnessMap.dispose();
      resources.tilePBR.bumpMap.dispose();
      resources.woodPBR.map.dispose();
      resources.woodPBR.roughnessMap.dispose();
      resources.woodPBR.bumpMap.dispose();
      resources.tablePBR.map.dispose();
      resources.tablePBR.roughnessMap.dispose();
      resources.tablePBR.bumpMap.dispose();
      resources.starTex.dispose();
      resources.whiteArrowTex.dispose();
      Object.values(resources.arrowByBase).forEach((t) => t.dispose());
      resources.padTex.dispose();
      resources.frameGeom.dispose();
      resources.brassGeom.dispose();
      resources.basePlateGeom.dispose();
      resources.innerWhiteBoxGeom.dispose();
      resources.finishTriGeom.dispose();
      resources.tileGeom.dispose();
      resources.padDiscGeom.dispose();
      resources.padRingGeom.dispose();
    };
  }, [resources]);

  // Compute instanced tile lists (exact Ludo King 15x15 layout)
  const { whiteTiles, coloredTiles } = useMemo(() => {
    const white: TileEntry[] = [];
    const colored: TileEntry[] = [];

    OUTER_TRACK.forEach(([r, c], idx) => {
      const [x, z] = gridToWorld(r, c);
      if (START_TRACK_INDICES.has(idx)) {
        const base = BASE_ORDER.find((b) => BASE_METADATA[b].startIndex === idx)!;
        colored.push({ x, z, color: BASE_METADATA[base].hex });
      } else {
        white.push({ x, z, color: '#F8FAFC' });
      }
    });

    // 20 colored home-stretch tiles (5 per base)
    for (const baseId of BASE_ORDER) {
      const meta = BASE_METADATA[baseId];
      for (const [r, c] of meta.homeStretch) {
        const [x, z] = gridToWorld(r, c);
        colored.push({ x, z, color: meta.hex });
      }
    }

    return { whiteTiles: white, coloredTiles: colored };
  }, []);

  // Compute base info & dynamic circular token pads (adapts cleanly for 5–8P Shared-Home)
  const baseRenderInfo = useMemo(() => {
    const pads: PadEntry[] = [];
    const sharedBases = new Map<BaseId, { owner: PlayerConfig; partner: PlayerConfig }>();

    for (const baseId of BASE_ORDER) {
      const meta = BASE_METADATA[baseId];
      const basePlayers = players.filter((p) => p.baseId === baseId);
      const isShared = basePlayers.length > 1;
      const effectiveTokens: TokensPerPlayer = players.length === 0 ? 4 : tokensPerPlayer;
      const radius = getBasePadRadius(isShared, effectiveTokens);

      if (isShared) {
        const owner = basePlayers.find((p) => !p.isPartner) ?? basePlayers[0];
        const partner = basePlayers.find((p) => p.isPartner) ?? basePlayers[1];
        sharedBases.set(baseId, { owner, partner });

        const ownerPositions = getBasePadWorldPositions(baseId, true, false, effectiveTokens);
        ownerPositions.forEach(([x, z]) => pads.push({ x, z, radius, color: owner.hex }));

        const partnerPositions = getBasePadWorldPositions(baseId, true, true, effectiveTokens);
        partnerPositions.forEach(([x, z]) => pads.push({ x, z, radius, color: partner.hex }));
      } else {
        const padColor = basePlayers[0]?.hex ?? meta.hex;
        const positions = getBasePadWorldPositions(baseId, false, false, effectiveTokens);
        positions.forEach(([x, z]) => pads.push({ x, z, radius, color: padColor }));
      }
    }

    return { pads, sharedBases };
  }, [players, tokensPerPlayer]);

  // Populate white tiles InstancedMesh
  useEffect(() => {
    const mesh = whiteTilesRef.current;
    if (!mesh) return;
    whiteTiles.forEach((t, i) => {
      TEMP_OBJ.position.set(t.x, -0.025, t.z);
      TEMP_OBJ.rotation.set(0, 0, 0);
      TEMP_OBJ.scale.set(1, 1, 1);
      TEMP_OBJ.updateMatrix();
      mesh.setMatrixAt(i, TEMP_OBJ.matrix);
      TEMP_COLOR.set(t.color);
      mesh.setColorAt(i, TEMP_COLOR);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [whiteTiles]);

  // Populate colored tiles InstancedMesh
  useEffect(() => {
    const mesh = coloredTilesRef.current;
    if (!mesh) return;
    coloredTiles.forEach((t, i) => {
      TEMP_OBJ.position.set(t.x, -0.02, t.z);
      TEMP_OBJ.rotation.set(0, 0, 0);
      TEMP_OBJ.scale.set(1, 1, 1);
      TEMP_OBJ.updateMatrix();
      mesh.setMatrixAt(i, TEMP_OBJ.matrix);
      TEMP_COLOR.set(t.color);
      mesh.setColorAt(i, TEMP_COLOR);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [coloredTiles]);

  // Populate base circular token pads InstancedMesh
  useEffect(() => {
    const bgMesh = padBgRef.current;
    const ringMesh = padRingRef.current;
    if (!bgMesh || !ringMesh) return;

    const maxCount = baseRenderInfo.pads.length;
    bgMesh.count = maxCount;
    ringMesh.count = maxCount;

    baseRenderInfo.pads.forEach((p, i) => {
      // innerWhiteBoxGeom top face sits at y = 0.062; place pads proudly above it
      TEMP_OBJ.position.set(p.x, 0.074, p.z);
      TEMP_OBJ.rotation.set(0, 0, 0);
      TEMP_OBJ.scale.set(p.radius, 1, p.radius);
      TEMP_OBJ.updateMatrix();
      bgMesh.setMatrixAt(i, TEMP_OBJ.matrix);
      TEMP_COLOR.set(p.color);
      bgMesh.setColorAt(i, TEMP_COLOR);

      TEMP_OBJ.position.set(p.x, 0.089, p.z);
      TEMP_OBJ.scale.set(p.radius, 1, p.radius);
      TEMP_OBJ.updateMatrix();
      ringMesh.setMatrixAt(i, TEMP_OBJ.matrix);
      TEMP_COLOR.set(p.color).lerp(new THREE.Color('#0F172A'), 0.22);
      ringMesh.setColorAt(i, TEMP_COLOR);
    });

    bgMesh.instanceMatrix.needsUpdate = true;
    if (bgMesh.instanceColor) bgMesh.instanceColor.needsUpdate = true;
    ringMesh.instanceMatrix.needsUpdate = true;
    if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
  }, [baseRenderInfo]);

  // Compute active co-home 6-box friendly safe zone highlight tiles
  const coHomeHighlight = useMemo(() => {
    if (!activePlayer) return null;
    const pair = baseRenderInfo.sharedBases.get(activePlayer.baseId);
    if (!pair) return null;
    const indices = getCoHomeSafeTrackIndices(activePlayer.baseId);
    return {
      indices,
      ownerHex: pair.owner.hex,
      partnerHex: pair.partner.hex,
    };
  }, [activePlayer, baseRenderInfo.sharedBases]);

  // Gentle breathing pulse on the active co-home 6-box shield border
  useFrame(({ clock }) => {
    if (!coHomeHighlight) return;
    const pulse = 0.55 + Math.sin(clock.elapsedTime * 3.8) * 0.25;
    coHomeGlowRefs.current.forEach((mesh) => {
      if (!mesh) return;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = pulse;
      mat.opacity = 0.62 + Math.sin(clock.elapsedTime * 3.8) * 0.18;
    });
  });

  const finishRotationY: Record<BaseId, number> = {
    yellow: 0, // right (+X)
    green: Math.PI / 2, // top (-Z)
    red: Math.PI, // left (-X)
    blue: -Math.PI / 2, // bottom (+Z)
  };

  return (
    <group name="ludo-board-root">
      {/* Dark blue geometric patterned Ludo royal table surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.78, 0]} receiveShadow>
        <planeGeometry args={[86, 86]} />
        <meshStandardMaterial
          map={resources.tablePBR.map}
          roughnessMap={resources.tablePBR.roughnessMap}
          bumpMap={resources.tablePBR.bumpMap}
          bumpScale={0.04}
          roughness={0.72}
          metalness={0.14}
        />
      </mesh>

      {/* Solid board base backing plinth resting flush on table */}
      <mesh position={[0, -0.43, 0]} castShadow receiveShadow>
        <boxGeometry args={[16.1, 0.7, 16.1]} />
        <meshStandardMaterial color="#1e1b2e" roughness={0.62} metalness={0.12} />
      </mesh>

      {/* Beveled 3D Walnut Wooden Outer Frame with rounded corners */}
      <mesh geometry={resources.frameGeom} position={[0, 0.18, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={resources.woodPBR.map}
          roughnessMap={resources.woodPBR.roughnessMap}
          bumpMap={resources.woodPBR.bumpMap}
          bumpScale={0.035}
          roughness={0.34}
          metalness={0.08}
          clearcoat={0.55}
          clearcoatRoughness={0.22}
        />
      </mesh>

      {/* Brushed Gold / Brass Inner Trim Frame */}
      <mesh geometry={resources.brassGeom} position={[0, 0.02, 0]} receiveShadow>
        <meshStandardMaterial
          color="#E2B857"
          roughness={0.28}
          metalness={0.86}
        />
      </mesh>

      {/* 4 Brass Corner Ornaments on the Wooden Frame */}
      {(
        [
          [-8.05, -8.05],
          [8.05, -8.05],
          [8.05, 8.05],
          [-8.05, 8.05],
        ] as [number, number][]
      ).map(([cx, cz], i) => (
        <mesh key={i} position={[cx, 0.34, cz]} castShadow>
          <cylinderGeometry args={[0.16, 0.2, 0.08, 24]} />
          <meshStandardMaterial color="#F2CC6B" roughness={0.24} metalness={0.92} />
        </mesh>
      ))}

      {/* Board white grout under-surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.056, 0]} receiveShadow>
        <planeGeometry args={[15.1, 15.1]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>

      {/* GPU-Instanced White Path Tiles */}
      <instancedMesh
        ref={whiteTilesRef}
        args={[resources.tileGeom, undefined, whiteTiles.length]}
        receiveShadow
      >
        <meshStandardMaterial
          map={resources.tilePBR.map}
          roughnessMap={resources.tilePBR.roughnessMap}
          bumpMap={resources.tilePBR.bumpMap}
          bumpScale={0.018}
          roughness={0.38}
          metalness={0.03}
        />
      </instancedMesh>

      {/* GPU-Instanced Colored Safe Start & Home-Stretch Tiles */}
      <instancedMesh
        ref={coloredTilesRef}
        args={[resources.tileGeom, undefined, coloredTiles.length]}
        receiveShadow
      >
        <meshStandardMaterial
          map={resources.tilePBR.map}
          roughnessMap={resources.tilePBR.roughnessMap}
          bumpMap={resources.tilePBR.bumpMap}
          bumpScale={0.02}
          roughness={0.3}
          metalness={0.05}
        />
      </instancedMesh>

      {/* 4 Classic 6x6 Corner Bases with Raised Glossy White Inner Boxes */}
      {BASE_ORDER.map((baseId) => {
        const meta = BASE_METADATA[baseId];
        const [bx, bz] = meta.centerWorld;
        const sharedPair = baseRenderInfo.sharedBases.get(baseId);
        const isActiveBase = activePlayer?.baseId === baseId;

        return (
          <group key={baseId} position={[bx, 0, bz]}>
            {/* Outer colored 6x6 plate (top face at y = 0.05) */}
            <mesh geometry={resources.basePlateGeom} position={[0, 0.01, 0]} receiveShadow>
              <meshPhysicalMaterial
                color={meta.hex}
                roughness={0.28}
                metalness={0.04}
                clearcoat={0.35}
                clearcoatRoughness={0.24}
                emissive={isActiveBase ? meta.hex : '#000000'}
                emissiveIntensity={isActiveBase ? 0.14 : 0}
              />
            </mesh>

            {/* Inner crisp white box (top face at y = 0.062) */}
            <mesh geometry={resources.innerWhiteBoxGeom} position={[0, 0.022, 0]} receiveShadow>
              <meshPhysicalMaterial
                color="#F8FAFC"
                roughness={0.32}
                metalness={0.02}
                clearcoat={0.25}
                clearcoatRoughness={0.3}
              />
            </mesh>

            {/* In Shared-Home mode (5-8P), render a sleek partner zone tint & divider strip */}
            {sharedPair && (
              <>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.065, -0.94]}>
                  <planeGeometry args={[3.72, 1.7]} />
                  <meshStandardMaterial
                    color={sharedPair.owner.hex}
                    transparent
                    opacity={0.14}
                    roughness={0.5}
                  />
                </mesh>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.065, 0.94]}>
                  <planeGeometry args={[3.72, 1.7]} />
                  <meshStandardMaterial
                    color={sharedPair.partner.hex}
                    transparent
                    opacity={0.18}
                    roughness={0.5}
                  />
                </mesh>
                {/* Thin dual-color divider bar separating owner & partner halves */}
                <mesh position={[0, 0.071, 0]}>
                  <boxGeometry args={[3.76, 0.014, 0.06]} />
                  <meshStandardMaterial color="#CBD5E1" roughness={0.4} metalness={0.25} />
                </mesh>
                {/* Subtle partner accent border on bottom edge of the 6x6 plate */}
                <mesh position={[0, 0.064, 2.52]}>
                  <boxGeometry args={[4.4, 0.028, 0.24]} />
                  <meshPhysicalMaterial
                    color={sharedPair.partner.hex}
                    roughness={0.25}
                    clearcoat={0.45}
                    emissive={
                      activePlayer?.id === sharedPair.partner.id
                        ? sharedPair.partner.hex
                        : '#000000'
                    }
                    emissiveIntensity={activePlayer?.id === sharedPair.partner.id ? 0.32 : 0}
                  />
                </mesh>
              </>
            )}
          </group>
        );
      })}

      {/* GPU-Instanced Circular Token Pads (max 32 for 8-player 4-token Shared-Home) */}
      <instancedMesh
        ref={padBgRef}
        args={[resources.padDiscGeom, undefined, 32]}
        receiveShadow
      >
        <meshPhysicalMaterial
          map={resources.padTex}
          roughness={0.24}
          metalness={0.05}
          clearcoat={0.45}
          clearcoatRoughness={0.18}
        />
      </instancedMesh>

      <instancedMesh
        ref={padRingRef}
        args={[resources.padRingGeom, undefined, 32]}
      >
        <meshStandardMaterial roughness={0.35} metalness={0.2} />
      </instancedMesh>

      {/* Classic 4 White Star Safe-Zone Tiles */}
      {Array.from(STAR_TRACK_INDICES).map((trackIdx) => {
        const [r, c] = OUTER_TRACK[trackIdx];
        const [x, z] = gridToWorld(r, c);
        return (
          <mesh key={`star-${trackIdx}`} position={[x, 0.014, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.74, 0.74]} />
            <meshStandardMaterial
              map={resources.starTex}
              transparent
              roughness={0.3}
              metalness={0.25}
              depthWrite={false}
            />
          </mesh>
        );
      })}

      {/* 4 Colored Starting Arrow Tiles */}
      {BASE_ORDER.map((baseId) => {
        const meta = BASE_METADATA[baseId];
        const [r, c] = OUTER_TRACK[meta.startIndex];
        const [x, z] = gridToWorld(r, c);
        return (
          <group key={`start-arrow-${baseId}`} position={[x, 0.016, z]} rotation={[0, meta.arrowYaw, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.66, 0.66]} />
              <meshStandardMaterial
                map={resources.whiteArrowTex}
                transparent
                roughness={0.32}
                depthWrite={false}
              />
            </mesh>
          </group>
        );
      })}

      {/* 4 Home-Entry Arrow Markers */}
      {BASE_ORDER.map((baseId) => {
        const meta = BASE_METADATA[baseId];
        const [r, c] = OUTER_TRACK[meta.homeEntryIndex];
        const [x, z] = gridToWorld(r, c);
        return (
          <group key={`entry-arrow-${baseId}`} position={[x, 0.014, z]} rotation={[0, meta.homeEntryYaw, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.68, 0.68]} />
              <meshStandardMaterial
                map={resources.arrowByBase[baseId]}
                transparent
                roughness={0.32}
                depthWrite={false}
              />
            </mesh>
          </group>
        );
      })}

      {/* Center Finish Triangle (4 glossy beveled wedges meeting at center) */}
      <group position={[0, 0.03, 0]}>
        {BASE_ORDER.map((baseId) => {
          const meta = BASE_METADATA[baseId];
          return (
            <mesh
              key={`tri-${baseId}`}
              geometry={resources.finishTriGeom}
              rotation={[0, finishRotationY[baseId], 0]}
              position={[0, 0.025, 0]}
              castShadow
              receiveShadow
            >
              <meshPhysicalMaterial
                color={meta.hex}
                roughness={0.18}
                metalness={0.08}
                clearcoat={0.9}
                clearcoatRoughness={0.09}
              />
            </mesh>
          );
        })}

        {/* Raised Metallic Gold Center Medallion */}
        <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.32, 0.38, 0.075, 32]} />
          <meshStandardMaterial color="#F7C948" roughness={0.2} metalness={0.92} />
        </mesh>
        <mesh position={[0, 0.095, 0]}>
          <cylinderGeometry args={[0.2, 0.23, 0.03, 32]} />
          <meshPhysicalMaterial
            color="#FFFFFF"
            roughness={0.12}
            clearcoat={1}
            emissive="#FBBF24"
            emissiveIntensity={0.25}
          />
        </mesh>
      </group>

      {/* Active Co-Home 6-Box Friendly Safe Zone Shield Highlight (5-8 Player Mode) */}
      {coHomeHighlight &&
        coHomeHighlight.indices.map((trackIdx, i) => {
          const [r, c] = OUTER_TRACK[trackIdx];
          const [x, z] = gridToWorld(r, c);
          const isGlobal = GLOBAL_SAFE_INDICES.has(trackIdx);
          const rimColor = i % 2 === 0 ? coHomeHighlight.ownerHex : coHomeHighlight.partnerHex;
          return (
            <group key={`cohome-glow-${trackIdx}`} position={[x, 0.022, z]}>
              {/* Outer soft dual-color square shield border hugging tile perimeter */}
              <mesh
                ref={(el) => {
                  coHomeGlowRefs.current[i] = el;
                }}
                rotation={[-Math.PI / 2, 0, Math.PI / 4]}
              >
                <ringGeometry args={[0.57, 0.67, 4]} />
                <meshStandardMaterial
                  color={rimColor}
                  emissive={rimColor}
                  emissiveIntensity={0.62}
                  transparent
                  opacity={0.76}
                  roughness={0.2}
                  depthWrite={false}
                />
              </mesh>
              {/* Subtle translucent inner partner corner diamond */}
              {!isGlobal && (
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
                  <ringGeometry args={[0.31, 0.37, 4]} />
                  <meshStandardMaterial
                    color={i % 2 === 0 ? coHomeHighlight.partnerHex : coHomeHighlight.ownerHex}
                    emissive={i % 2 === 0 ? coHomeHighlight.partnerHex : coHomeHighlight.ownerHex}
                    emissiveIntensity={0.5}
                    transparent
                    opacity={0.52}
                    depthWrite={false}
                  />
                </mesh>
              )}
            </group>
          );
        })}
    </group>
  );
}
