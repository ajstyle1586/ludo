import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getStepWorldPosition, getTileKey } from '../../game/boardData';
import { isBaseShared } from '../../game/engine';
import type {
  MoveAnimationData,
  PlayerConfig,
  TokenState,
  TokensPerPlayer,
} from '../../game/types';
import {
  createTokenBaseRingGeometry,
  createTokenCollarGeometry,
  createTokenPinGeometry,
} from '../../three/geometries';
import { createContactShadowTexture } from '../../three/textures';
import { soundEngine } from '../../audio/soundEngine';
import { triggerHaptic } from '../../utils/haptics';

interface Tokens3DProps {
  players: PlayerConfig[];
  tokens: TokenState[];
  tokensPerPlayer: TokensPerPlayer;
  legalTokenIds: string[];
  pendingMove: MoveAnimationData | null;
  onSelectToken: (tokenId: string) => void;
  onMoveComplete: () => void;
}

interface TokenRenderPose {
  x: number;
  z: number;
  scale: number;
}

const HOP_DURATION_PER_STEP = 0.215; // crisp bouncy pace

export function Tokens3D({
  players,
  tokens,
  tokensPerPlayer,
  legalTokenIds,
  pendingMove,
  onSelectToken,
  onMoveComplete,
}: Tokens3DProps) {
  const tokenRefs = useRef<Record<string, THREE.Group | null>>({});
  const ringRefs = useRef<Record<string, THREE.Mesh | null>>({});
  const animStateRef = useRef<{
    moveId: number | null;
    elapsed: number;
    lastHopIndex: number;
    completed: boolean;
  }>({ moveId: null, elapsed: 0, lastHopIndex: -1, completed: false });

  const moveCounterRef = useRef(0);

  useEffect(() => {
    if (pendingMove) {
      moveCounterRef.current += 1;
      animStateRef.current = {
        moveId: moveCounterRef.current,
        elapsed: 0,
        lastHopIndex: -1,
        completed: false,
      };
    } else {
      animStateRef.current = {
        moveId: null,
        elapsed: 0,
        lastHopIndex: -1,
        completed: false,
      };
    }
  }, [pendingMove]);

  // Shared high-poly geometries & contact shadow texture
  const resources = useMemo(() => {
    const pinGeom = createTokenPinGeometry();
    const collarGeom = createTokenCollarGeometry();
    const baseRingGeom = createTokenBaseRingGeometry();
    const shadowTex = createContactShadowTexture();
    const selectRingGeom = new THREE.RingGeometry(0.36, 0.49, 40);
    selectRingGeom.rotateX(-Math.PI / 2);
    const selectHaloGeom = new THREE.TorusGeometry(0.41, 0.032, 12, 48);
    selectHaloGeom.rotateX(Math.PI / 2);
    return { pinGeom, collarGeom, baseRingGeom, shadowTex, selectRingGeom, selectHaloGeom };
  }, []);

  useEffect(() => {
    return () => {
      resources.pinGeom.dispose();
      resources.collarGeom.dispose();
      resources.baseRingGeom.dispose();
      resources.shadowTex.dispose();
      resources.selectRingGeom.dispose();
      resources.selectHaloGeom.dispose();
    };
  }, [resources]);

  const playerMap = useMemo(() => {
    const m = new Map<string, PlayerConfig>();
    players.forEach((p) => m.set(p.id, p));
    return m;
  }, [players]);

  const legalSet = useMemo(() => new Set(legalTokenIds), [legalTokenIds]);

  // Compute rest poses with automatic side-by-side scaling when sharing a tile (incl. co-home zone!)
  const restPoses = useMemo(() => {
    const poses = new Map<string, TokenRenderPose>();
    const tileGroups = new Map<string, TokenState[]>();

    for (const tok of tokens) {
      const p = playerMap.get(tok.playerId);
      if (!p) continue;
      const key = getTileKey(p.baseId, tok.step);
      if (tok.step === -1 || tok.step === 56) {
        // Base pads and center finish already have unique per-token slots
        const shared = isBaseShared(players, p.baseId);
        const [x, z] = getStepWorldPosition(
          p.baseId,
          tok.step,
          tok.tokenIndex,
          shared,
          p.isPartner,
          tokensPerPlayer
        );
        const scale =
          tok.step === 56
            ? 0.72
            : shared && tokensPerPlayer === 4
              ? 0.8
              : 1.0;
        poses.set(tok.id, { x, z, scale });
      } else {
        const list = tileGroups.get(key) ?? [];
        list.push(tok);
        tileGroups.set(key, list);
      }
    }

    // Side-by-side offset & scale down when multiple tokens occupy the same track/stretch tile
    tileGroups.forEach((groupTokens) => {
      const count = groupTokens.length;
      groupTokens.forEach((tok, idx) => {
        const p = playerMap.get(tok.playerId)!;
        const shared = isBaseShared(players, p.baseId);
        const [cx, cz] = getStepWorldPosition(
          p.baseId,
          tok.step,
          tok.tokenIndex,
          shared,
          p.isPartner,
          tokensPerPlayer
        );

        if (count === 1) {
          poses.set(tok.id, { x: cx, z: cz, scale: 1.0 });
        } else if (count === 2) {
          const offset = 0.24;
          poses.set(tok.id, {
            x: cx + (idx === 0 ? -offset : offset),
            z: cz,
            scale: 0.78,
          });
        } else if (count === 3) {
          const ang = (idx * Math.PI * 2) / 3 - Math.PI / 2;
          poses.set(tok.id, {
            x: cx + Math.cos(ang) * 0.26,
            z: cz + Math.sin(ang) * 0.26,
            scale: 0.7,
          });
        } else {
          const ang = (idx * Math.PI * 2) / count + Math.PI / 4;
          const r = count <= 4 ? 0.27 : 0.31;
          poses.set(tok.id, {
            x: cx + Math.cos(ang) * r,
            z: cz + Math.sin(ang) * r,
            scale: count <= 4 ? 0.64 : 0.56,
          });
        }
      });
    });

    return poses;
  }, [tokens, players, playerMap, tokensPerPlayer]);

  // Animate parabolic arc hopping & pulsing selection rings
  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const tNow = clock.elapsedTime;

    // 1) Update legal movable selection rings & subtle ready bobbing
    tokens.forEach((tok) => {
      const grp = tokenRefs.current[tok.id];
      const ring = ringRefs.current[tok.id];
      const pose = restPoses.get(tok.id);
      if (!grp || !pose) return;

      const isMovingThis = pendingMove?.tokenId === tok.id;
      const isLegal = legalSet.has(tok.id);

      if (ring) {
        if (isLegal) {
          const pulse = 1 + Math.sin(tNow * 6.4) * 0.14;
          ring.scale.set(pulse, 1, pulse);
          const mat = ring.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = 1.0 + Math.sin(tNow * 6.4) * 0.55;
        }
      }

      if (!isMovingThis) {
        const baseOffsetY = tok.step === -1 ? 0.086 : tok.step === 56 ? 0.081 : 0.018;
        const bobY = isLegal ? Math.abs(Math.sin(tNow * 5.2 + tok.tokenIndex)) * 0.12 : 0;
        grp.position.set(pose.x, baseOffsetY + bobY, pose.z);
        grp.rotation.set(0, 0, 0);
        const s = pose.scale * (isLegal ? 1.06 + Math.sin(tNow * 5.2) * 0.04 : 1.0);
        grp.scale.set(s, s, s);
      }
    });

    // 2) Drive active token parabolic hop sequence
    if (pendingMove && !animStateRef.current.completed) {
      const anim = animStateRef.current;
      const grp = tokenRefs.current[pendingMove.tokenId];
      const mover = playerMap.get(pendingMove.playerId);
      const tok = tokens.find((t) => t.id === pendingMove.tokenId);
      if (!grp || !mover || !tok) return;

      const stepsCount = pendingMove.pathSteps.length;
      const stepDur = pendingMove.fromStep === -1 ? 0.34 : HOP_DURATION_PER_STEP;
      const totalDur = stepsCount * stepDur;

      anim.elapsed += dt;
      const clampedElapsed = Math.min(anim.elapsed, totalDur);
      const stepFloat = clampedElapsed / stepDur;
      const hopIndex = Math.min(stepsCount - 1, Math.floor(stepFloat));
      const localT = Math.min(1, stepFloat - hopIndex);

      if (hopIndex !== anim.lastHopIndex) {
        anim.lastHopIndex = hopIndex;
        soundEngine.playTokenHop(hopIndex);
        triggerHaptic(8);
      }

      const shared = isBaseShared(players, mover.baseId);
      const prevStep = hopIndex === 0 ? pendingMove.fromStep : pendingMove.pathSteps[hopIndex - 1];
      const nextStep = pendingMove.pathSteps[hopIndex];

      const [x0, z0] = getStepWorldPosition(
        mover.baseId,
        prevStep,
        tok.tokenIndex,
        shared,
        mover.isPartner,
        tokensPerPlayer
      );
      const [x1, z1] = getStepWorldPosition(
        mover.baseId,
        nextStep,
        tok.tokenIndex,
        shared,
        mover.isPartner,
        tokensPerPlayer
      );

      // Smooth eased XZ motion + crisp parabolic hop arc
      const smoothT = localT < 0.5 ? 2 * localT * localT : 1 - Math.pow(-2 * localT + 2, 2) / 2;
      const arcHeight = pendingMove.fromStep === -1 ? 1.55 : 1.05;
      const hopY = Math.sin(localT * Math.PI) * arcHeight;

      // Playful squash-and-stretch during hop
      const stretch = 1 + Math.sin(localT * Math.PI) * 0.14;
      const squash = 1 / Math.sqrt(stretch);

      grp.position.set(
        THREE.MathUtils.lerp(x0, x1, smoothT),
        0.04 + hopY,
        THREE.MathUtils.lerp(z0, z1, smoothT)
      );
      grp.scale.set(squash, stretch, squash);
      // Slight lean toward movement direction
      const dx = x1 - x0;
      const dz = z1 - z0;
      const tilt = Math.sin(localT * Math.PI * 2) * 0.14;
      grp.rotation.set(dz * tilt, 0, -dx * tilt);

      if (anim.elapsed >= totalDur + 0.04) {
        anim.completed = true;
        onMoveComplete();
      }
    }
  });

  return (
    <group name="ludo-tokens-root">
      {tokens.map((tok) => {
        const player = playerMap.get(tok.playerId);
        if (!player) return null;
        const isLegal = legalSet.has(tok.id);
        const pose = restPoses.get(tok.id) ?? { x: 0, z: 0, scale: 1 };

        return (
          <group
            key={tok.id}
            ref={(el) => {
              tokenRefs.current[tok.id] = el;
            }}
            position={[pose.x, 0.05, pose.z]}
            onClick={(e) => {
              if (!isLegal) return;
              e.stopPropagation();
              onSelectToken(tok.id);
            }}
            onPointerOver={(e) => {
              if (!isLegal) return;
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            {/* Baked soft contact AO shadow disc under each token */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
              <planeGeometry args={[0.92, 0.92]} />
              <meshBasicMaterial
                map={resources.shadowTex}
                transparent
                opacity={0.78}
                depthWrite={false}
              />
            </mesh>

            {/* Pulsing emissive movable selection ring */}
            {isLegal && (
              <mesh
                ref={(el) => {
                  ringRefs.current[tok.id] = el;
                }}
                geometry={resources.selectHaloGeom}
                position={[0, 0.06, 0]}
              >
                <meshStandardMaterial
                  color="#FEF08A"
                  emissive={player.lightHex}
                  emissiveIntensity={1.2}
                  roughness={0.18}
                  metalness={0.35}
                />
              </mesh>
            )}

            {/* High-Poly Teardrop Pin Body (LatheGeometry, 64 radial segments) */}
            <mesh
              geometry={resources.pinGeom}
              castShadow
              receiveShadow
            >
              <meshPhysicalMaterial
                color={player.hex}
                roughness={0.14}
                metalness={0.04}
                clearcoat={1.0}
                clearcoatRoughness={0.07}
                reflectivity={0.95}
                emissive={isLegal ? player.hex : '#000000'}
                emissiveIntensity={isLegal ? 0.28 : 0}
              />
            </mesh>

            {/* Metallic Gold / Chrome Beveled Neck Collar Ring */}
            <mesh
              geometry={resources.collarGeom}
              rotation={[Math.PI / 2, 0, 0]}
              position={[0, 0.64, 0]}
            >
              <meshStandardMaterial
                color={player.isPartner ? '#E2E8F0' : '#F4CE6A'}
                roughness={0.2}
                metalness={0.92}
              />
            </mesh>

            {/* Base Rim Accent Ring (Silver for Shared-Home Partner, Gold for Base Owner) */}
            <mesh
              geometry={resources.baseRingGeom}
              rotation={[Math.PI / 2, 0, 0]}
              position={[0, 0.148, 0]}
            >
              <meshStandardMaterial
                color={player.isPartner ? '#F1F5F9' : '#F4CE6A'}
                roughness={0.24}
                metalness={0.88}
              />
            </mesh>

            {/* Subtle top crown jewel dimple dot so partner tokens pop even from high angle */}
            {player.isPartner && (
              <mesh position={[0, 1.03, 0]}>
                <sphereGeometry args={[0.07, 16, 12]} />
                <meshStandardMaterial
                  color="#FFFFFF"
                  roughness={0.15}
                  metalness={0.5}
                />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}
