import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { BaseId, GamePhase, PlayerConfig } from '../../game/types';
import { createCarvedDiceGeometries, getDiceTargetQuaternion } from '../../three/geometries';
import { createContactShadowTexture, createIvoryDiceTextures } from '../../three/textures';
import { soundEngine } from '../../audio/soundEngine';
import { triggerHaptic } from '../../utils/haptics';

interface Dice3DProps {
  activePlayer: PlayerConfig | null;
  phase: GamePhase;
  diceValue: number | null;
  rollId: number;
  onRollClick: () => void;
  onRollFinished: () => void;
}

const ROLL_DURATION = 0.86;
const DICE_SIZE = 1.38;

/**
 * Elevated corner dice pedestal position outside each corner base.
 * Automatically tucks top/bottom on portrait phones so the 15x15 board renders ~25% larger.
 */
function getDicePedestalPos(baseId: BaseId, isPortrait: boolean): [number, number] {
  if (isPortrait) {
    switch (baseId) {
      case 'red':
        return [-5.2, -10.35];
      case 'green':
        return [5.2, -10.35];
      case 'blue':
        return [-5.2, 10.35];
      case 'yellow':
        return [5.2, 10.35];
    }
  }
  switch (baseId) {
    case 'red':
      return [-9.85, -4.4];
    case 'green':
      return [9.85, -4.4];
    case 'blue':
      return [-9.85, 4.4];
    case 'yellow':
      return [9.85, 4.4];
  }
}

export function Dice3D({
  activePlayer,
  phase,
  diceValue,
  rollId,
  onRollClick,
  onRollFinished,
}: Dice3DProps) {
  const dieGroupRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const pedestalRingRef = useRef<THREE.Mesh>(null);

  const rollAnimRef = useRef<{
    active: boolean;
    rollId: number;
    elapsed: number;
    landedPlayed: boolean;
    finishedCalled: boolean;
    startQuat: THREE.Quaternion;
    targetQuat: THREE.Quaternion;
    spinAxis: THREE.Vector3;
    spinSpeed: number;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
  }>({
    active: false,
    rollId: -1,
    elapsed: 0,
    landedPlayed: false,
    finishedCalled: false,
    startQuat: new THREE.Quaternion(),
    targetQuat: getDiceTargetQuaternion(6),
    spinAxis: new THREE.Vector3(1, 0.7, 0.4).normalize(),
    spinSpeed: 18,
    startPos: new THREE.Vector3(-9.85, DICE_SIZE * 0.5, 4.4),
    endPos: new THREE.Vector3(-9.85, DICE_SIZE * 0.5, 4.4),
  });

  const resources = useMemo(() => {
    const dice = createCarvedDiceGeometries(DICE_SIZE);
    const ivory = createIvoryDiceTextures();
    const shadowTex = createContactShadowTexture();
    return { ...dice, ivory, shadowTex };
  }, []);

  useEffect(() => {
    return () => {
      resources.bodyGeometry.dispose();
      resources.pipBowlGeometry.dispose();
      resources.ivory.map.dispose();
      resources.ivory.roughnessMap.dispose();
      resources.shadowTex.dispose();
    };
  }, [resources]);

  const { size } = useThree();
  const isPortrait = size.width / Math.max(1, size.height) < 0.92;
  const baseId: BaseId = activePlayer?.baseId ?? 'blue';
  const [pedX, pedZ] = getDicePedestalPos(baseId, isPortrait);
  const restY = DICE_SIZE * 0.5 + 0.02;

  // Trigger physics-like tumble whenever a new roll begins
  useEffect(() => {
    if (phase === 'ROLLING' && diceValue !== null && rollId !== rollAnimRef.current.rollId) {
      soundEngine.playDiceRattle();
      const targetQ = getDiceTargetQuaternion(diceValue);
      const startQ = dieGroupRef.current
        ? dieGroupRef.current.quaternion.clone()
        : new THREE.Quaternion();
      const axis = new THREE.Vector3(
        0.55 + Math.random() * 0.85,
        0.35 + Math.random() * 0.75,
        0.45 + Math.random() * 0.85
      ).normalize();

      rollAnimRef.current = {
        active: true,
        rollId,
        elapsed: 0,
        landedPlayed: false,
        finishedCalled: false,
        startQuat: startQ,
        targetQuat: targetQ,
        spinAxis: axis,
        spinSpeed: 16 + Math.random() * 5,
        startPos: new THREE.Vector3(pedX, restY, pedZ),
        endPos: new THREE.Vector3(pedX, restY, pedZ),
      };
    }
  }, [phase, diceValue, rollId, pedX, pedZ, restY]);

  const tempSpinQ = useMemo(() => new THREE.Quaternion(), []);
  const tempBlendQ = useMemo(() => new THREE.Quaternion(), []);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const die = dieGroupRef.current;
    const sh = shadowRef.current;
    const ring = pedestalRingRef.current;
    if (!die) return;

    const anim = rollAnimRef.current;

    // Gentle glowing pedestal ring pulse when waiting to roll
    if (ring) {
      const mat = ring.material as THREE.MeshStandardMaterial;
      if (phase === 'WAITING_ROLL') {
        mat.emissiveIntensity = 0.75 + Math.sin(clock.elapsedTime * 5.0) * 0.35;
      } else {
        mat.emissiveIntensity = 0.18;
      }
    }

    if (anim.active) {
      anim.elapsed += dt;
      const t = Math.min(1, anim.elapsed / ROLL_DURATION);

      // Multi-bounce vertical drop trajectory peaking high above the corner pedestal
      let bounceY = 0;
      if (t < 0.56) {
        const u = t / 0.56;
        bounceY = Math.sin(u * Math.PI) * 3.85;
      } else if (t < 0.82) {
        if (!anim.landedPlayed) {
          anim.landedPlayed = true;
          soundEngine.playDiceLand();
          triggerHaptic(18);
        }
        const u = (t - 0.56) / 0.26;
        bounceY = Math.sin(u * Math.PI) * 0.92;
      } else {
        const u = (t - 0.82) / 0.18;
        bounceY = Math.sin(u * Math.PI) * 0.22;
      }

      // Slight horizontal wobble settling cleanly onto pedestal center
      const wobble = (1 - t) * Math.sin(t * 24) * 0.42;
      die.position.set(pedX + wobble, restY + bounceY, pedZ);

      // Fast 3-axis tumble smoothly braking straight onto the exact target face quaternion!
      const spinFade = Math.pow(1 - t, 1.9);
      const angle = (1 - spinFade) * Math.PI * 6 * (1 - t);
      tempSpinQ.setFromAxisAngle(anim.spinAxis, angle);

      if (t < 0.68) {
        tempBlendQ.multiplyQuaternions(tempSpinQ, anim.startQuat);
        die.quaternion.slerp(tempBlendQ, 0.45);
      } else {
        const settleT = (t - 0.68) / 0.32;
        const eased = 1 - Math.pow(1 - settleT, 3);
        die.quaternion.slerpQuaternions(die.quaternion, anim.targetQuat, Math.max(0.28, eased));
      }

      if (sh) {
        const sScale = Math.max(0.45, 1 - bounceY * 0.11);
        sh.position.set(die.position.x, 0.024, die.position.z);
        sh.scale.setScalar(sScale);
      }

      if (t >= 1) {
        anim.active = false;
        die.position.set(pedX, restY, pedZ);
        die.quaternion.copy(anim.targetQuat);
        if (sh) {
          sh.position.set(pedX, 0.024, pedZ);
          sh.scale.setScalar(1);
        }
        if (!anim.finishedCalled) {
          anim.finishedCalled = true;
          onRollFinished();
        }
      }
    } else {
      // Smoothly glide pedestal die to the active player's corner
      die.position.x = THREE.MathUtils.lerp(die.position.x, pedX, 0.16);
      die.position.z = THREE.MathUtils.lerp(die.position.z, pedZ, 0.16);
      const hover = phase === 'WAITING_ROLL' ? Math.sin(clock.elapsedTime * 3.4) * 0.08 + 0.09 : 0;
      die.position.y = THREE.MathUtils.lerp(die.position.y, restY + hover, 0.18);

      if (diceValue !== null) {
        die.quaternion.slerp(getDiceTargetQuaternion(diceValue), 0.25);
      }

      if (sh) {
        sh.position.set(die.position.x, 0.024, die.position.z);
        sh.scale.setScalar(1 - hover * 0.4);
      }
    }
  });

  if (!activePlayer || phase === 'LOBBY') return null;

  const canRoll = phase === 'WAITING_ROLL';

  return (
    <group name="ludo-dice-root">
      {/* Sleek Brass-Rimmed Corner Pedestal Pad resting flush on table */}
      <group position={[pedX, -0.02, pedZ]}>
        <mesh position={[0, -0.36, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.28, 1.38, 0.8, 48]} />
          <meshStandardMaterial color="#132347" roughness={0.5} metalness={0.22} />
        </mesh>
        <mesh
          ref={pedestalRingRef}
          position={[0, 0.05, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry args={[1.22, 0.06, 16, 48]} />
          <meshStandardMaterial
            color={activePlayer.hex}
            emissive={activePlayer.hex}
            emissiveIntensity={0.65}
            roughness={0.24}
            metalness={0.5}
          />
        </mesh>
      </group>

      {/* Soft grounding contact shadow under the die */}
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[pedX, 0.024, pedZ]}>
        <planeGeometry args={[2.1, 2.1]} />
        <meshBasicMaterial
          map={resources.shadowTex}
          transparent
          opacity={0.72}
          depthWrite={false}
        />
      </mesh>

      {/* High-Poly Carved Chamfered 3D Die with REAL Recessed Concave Pips */}
      <group
        ref={dieGroupRef}
        position={[pedX, restY, pedZ]}
        onClick={(e) => {
          if (!canRoll) return;
          e.stopPropagation();
          onRollClick();
        }}
        onPointerOver={(e) => {
          if (!canRoll) return;
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Ivory Resin Rounded Chamfered Body */}
        <mesh geometry={resources.bodyGeometry} castShadow receiveShadow>
          <meshPhysicalMaterial
            map={resources.ivory.map}
            roughnessMap={resources.ivory.roughnessMap}
            roughness={0.14}
            metalness={0.02}
            clearcoat={1.0}
            clearcoatRoughness={0.06}
            reflectivity={0.95}
          />
        </mesh>

        {/* Glossy Recessed Enamel Pip Dishes seated inside carved spherical dimples */}
        {resources.pips.map((pip, i) => (
          <mesh
            key={i}
            geometry={resources.pipBowlGeometry}
            position={pip.position}
            quaternion={pip.quaternion}
          >
            <meshPhysicalMaterial
              color={pip.faceValue === 1 ? '#C62828' : '#111827'}
              roughness={0.12}
              metalness={0.08}
              clearcoat={1.0}
              clearcoatRoughness={0.05}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
