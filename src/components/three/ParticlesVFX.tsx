import { useEffect, useImperativeHandle, useMemo, useRef, forwardRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface ParticlesHandle {
  spawnCaptureBurst: (pos: [number, number, number], primaryColor: string, secondaryColor: string) => void;
  spawnSparkleBurst: (pos: [number, number, number], color: string, count?: number) => void;
  startConfetti: () => void;
  stopConfetti: () => void;
}

const SPARK_COUNT = 160;
const CONFETTI_COUNT = 180;

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const CONFETTI_PALETTE = [
  '#E53935',
  '#009B4D',
  '#29B6F6',
  '#FDD835',
  '#8E24AA',
  '#FB8C00',
  '#D81B60',
  '#00897B',
  '#FFFFFF',
  '#FBBF24',
];

const TEMP_OBJ = new THREE.Object3D();

/**
 * GPU-Instanced Particle System for Capture/Cut Smash Sparks,
 * Star/Home Sparkles, and Victory Celebration Confetti.
 * Zero per-frame heap allocations for silky 60 FPS on mobile.
 */
export const ParticlesVFX = forwardRef<ParticlesHandle>((_, ref) => {
  const sparkMeshRef = useRef<THREE.InstancedMesh>(null);
  const confettiMeshRef = useRef<THREE.InstancedMesh>(null);
  const confettiActiveRef = useRef(false);
  const hadActiveSparksRef = useRef(false);
  const hadActiveConfettiRef = useRef(false);

  const geometries = useMemo(() => {
    const sparkGeom = new THREE.OctahedronGeometry(0.11, 0);
    const confettiGeom = new THREE.BoxGeometry(0.24, 0.025, 0.14);
    return { sparkGeom, confettiGeom };
  }, []);

  useEffect(() => {
    return () => {
      geometries.sparkGeom.dispose();
      geometries.confettiGeom.dispose();
    };
  }, [geometries]);

  const sparks = useMemo<Particle[]>(
    () =>
      Array.from({ length: SPARK_COUNT }, () => ({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        life: 0,
        maxLife: 1,
        scale: 1,
        color: new THREE.Color('#FFD54F'),
      })),
    []
  );

  const confetti = useMemo<Particle[]>(
    () =>
      Array.from({ length: CONFETTI_COUNT }, () => ({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        life: 0,
        maxLife: 4,
        scale: 1,
        color: new THREE.Color('#FFFFFF'),
      })),
    []
  );

  const respawnConfettiPiece = (p: Particle, randomY = false) => {
    p.active = true;
    p.x = (Math.random() - 0.5) * 16;
    p.z = (Math.random() - 0.5) * 16;
    p.y = randomY ? 3 + Math.random() * 11 : 11 + Math.random() * 4;
    p.vx = (Math.random() - 0.5) * 2.2;
    p.vy = -(1.4 + Math.random() * 2.1);
    p.vz = (Math.random() - 0.5) * 2.2;
    p.rx = Math.random() * Math.PI * 2;
    p.ry = Math.random() * Math.PI * 2;
    p.rz = Math.random() * Math.PI * 2;
    p.vrx = (Math.random() - 0.5) * 7;
    p.vry = (Math.random() - 0.5) * 7;
    p.vrz = (Math.random() - 0.5) * 7;
    p.life = 0;
    p.maxLife = 6 + Math.random() * 4;
    p.scale = 0.7 + Math.random() * 0.75;
    p.color.set(CONFETTI_PALETTE[Math.floor(Math.random() * CONFETTI_PALETTE.length)]);
  };

  useImperativeHandle(ref, () => ({
    spawnCaptureBurst(pos, primaryColor, secondaryColor) {
      let spawned = 0;
      const target = 42;
      for (let i = 0; i < sparks.length && spawned < target; i++) {
        const p = sparks[i];
        if (p.active) continue;
        p.active = true;
        const ang = Math.random() * Math.PI * 2;
        const speed = 2.6 + Math.random() * 4.8;
        p.x = pos[0];
        p.y = pos[1] + 0.12;
        p.z = pos[2];
        p.vx = Math.cos(ang) * speed;
        p.vy = 3.2 + Math.random() * 4.6;
        p.vz = Math.sin(ang) * speed;
        p.vrx = (Math.random() - 0.5) * 14;
        p.vry = (Math.random() - 0.5) * 14;
        p.vrz = (Math.random() - 0.5) * 14;
        p.life = 0;
        p.maxLife = 0.55 + Math.random() * 0.35;
        p.scale = 0.75 + Math.random() * 0.9;
        const r = Math.random();
        p.color.set(r < 0.38 ? primaryColor : r < 0.72 ? secondaryColor : '#FDE047');
        if (sparkMeshRef.current) sparkMeshRef.current.setColorAt(i, p.color);
        spawned++;
      }
      if (sparkMeshRef.current?.instanceColor) {
        sparkMeshRef.current.instanceColor.needsUpdate = true;
      }
    },

    spawnSparkleBurst(pos, color, count = 24) {
      let spawned = 0;
      for (let i = 0; i < sparks.length && spawned < count; i++) {
        const p = sparks[i];
        if (p.active) continue;
        p.active = true;
        const ang = Math.random() * Math.PI * 2;
        const speed = 0.8 + Math.random() * 2.4;
        p.x = pos[0];
        p.y = pos[1] + 0.1;
        p.z = pos[2];
        p.vx = Math.cos(ang) * speed;
        p.vy = 2.6 + Math.random() * 3.1;
        p.vz = Math.sin(ang) * speed;
        p.vrx = (Math.random() - 0.5) * 10;
        p.vry = (Math.random() - 0.5) * 10;
        p.vrz = (Math.random() - 0.5) * 10;
        p.life = 0;
        p.maxLife = 0.6 + Math.random() * 0.35;
        p.scale = 0.55 + Math.random() * 0.65;
        p.color.set(Math.random() < 0.5 ? '#FEF08A' : color);
        if (sparkMeshRef.current) sparkMeshRef.current.setColorAt(i, p.color);
        spawned++;
      }
      if (sparkMeshRef.current?.instanceColor) {
        sparkMeshRef.current.instanceColor.needsUpdate = true;
      }
    },

    startConfetti() {
      confettiActiveRef.current = true;
      confetti.forEach((p, i) => {
        respawnConfettiPiece(p, true);
        if (confettiMeshRef.current) confettiMeshRef.current.setColorAt(i, p.color);
      });
      if (confettiMeshRef.current?.instanceColor) {
        confettiMeshRef.current.instanceColor.needsUpdate = true;
      }
    },

    stopConfetti() {
      confettiActiveRef.current = false;
      confetti.forEach((p) => {
        p.active = false;
      });
    },
  }));

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    // Update Sparks InstancedMesh (skip GPU upload when idle)
    const sm = sparkMeshRef.current;
    if (sm) {
      let anyActive = false;
      for (let i = 0; i < sparks.length; i++) {
        const p = sparks[i];
        if (!p.active) continue;
        anyActive = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          TEMP_OBJ.position.set(0, -50, 0);
          TEMP_OBJ.scale.setScalar(0.001);
        } else {
          p.vy -= 12.5 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (p.y < 0.04) {
            p.y = 0.04;
            p.vy *= -0.45;
            p.vx *= 0.72;
            p.vz *= 0.72;
          }
          p.rx += p.vrx * dt;
          p.ry += p.vry * dt;
          p.rz += p.vrz * dt;
          const fade = 1 - p.life / p.maxLife;
          TEMP_OBJ.position.set(p.x, p.y, p.z);
          TEMP_OBJ.rotation.set(p.rx, p.ry, p.rz);
          TEMP_OBJ.scale.setScalar(p.scale * fade);
        }
        TEMP_OBJ.updateMatrix();
        sm.setMatrixAt(i, TEMP_OBJ.matrix);
      }
      if (anyActive || hadActiveSparksRef.current) {
        sm.instanceMatrix.needsUpdate = true;
        hadActiveSparksRef.current = anyActive;
      }
    }

    // Update Confetti InstancedMesh (skip GPU upload when idle)
    const cm = confettiMeshRef.current;
    if (cm && (confettiActiveRef.current || hadActiveConfettiRef.current)) {
      let colorDirty = false;
      let anyActive = false;
      for (let i = 0; i < confetti.length; i++) {
        const p = confetti[i];
        if (!p.active) {
          if (hadActiveConfettiRef.current) {
            TEMP_OBJ.position.set(0, -50, 0);
            TEMP_OBJ.scale.setScalar(0.001);
            TEMP_OBJ.updateMatrix();
            cm.setMatrixAt(i, TEMP_OBJ.matrix);
          }
          continue;
        }
        anyActive = true;
        p.life += dt;
        p.x += (p.vx + Math.sin(p.life * 3.1 + i) * 0.75) * dt;
        p.y += p.vy * dt;
        p.z += (p.vz + Math.cos(p.life * 2.4 + i) * 0.75) * dt;
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;

        if (p.y < -0.5 || p.life >= p.maxLife) {
          if (confettiActiveRef.current) {
            respawnConfettiPiece(p, false);
            cm.setColorAt(i, p.color);
            colorDirty = true;
          } else {
            p.active = false;
          }
        }

        TEMP_OBJ.position.set(p.x, p.y, p.z);
        TEMP_OBJ.rotation.set(p.rx, p.ry, p.rz);
        TEMP_OBJ.scale.setScalar(p.active ? p.scale : 0.001);
        TEMP_OBJ.updateMatrix();
        cm.setMatrixAt(i, TEMP_OBJ.matrix);
      }
      cm.instanceMatrix.needsUpdate = true;
      if (colorDirty && cm.instanceColor) cm.instanceColor.needsUpdate = true;
      hadActiveConfettiRef.current = anyActive;
    }
  });

  return (
    <group name="particles-vfx">
      <instancedMesh
        ref={sparkMeshRef}
        args={[geometries.sparkGeom, undefined, SPARK_COUNT]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          roughness={0.18}
          metalness={0.75}
          emissive="#FFFFFF"
          emissiveIntensity={0.28}
        />
      </instancedMesh>

      <instancedMesh
        ref={confettiMeshRef}
        args={[geometries.confettiGeom, undefined, CONFETTI_COUNT]}
        frustumCulled={false}
      >
        <meshStandardMaterial roughness={0.35} metalness={0.2} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
});

ParticlesVFX.displayName = 'ParticlesVFX';
