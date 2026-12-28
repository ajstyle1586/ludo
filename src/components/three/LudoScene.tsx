import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { GameState } from '../../game/types';
import { Board3D } from './Board3D';
import { Tokens3D } from './Tokens3D';
import { Dice3D } from './Dice3D';
import { ParticlesVFX, type ParticlesHandle } from './ParticlesVFX';

export type CameraViewMode = '2d' | '3d';

interface LudoSceneProps {
  state: GameState;
  cameraResetSignal: number;
  viewMode: CameraViewMode;
  particlesRef: React.RefObject<ParticlesHandle | null>;
  onRollClick: () => void;
  onRollFinished: () => void;
  onSelectToken: (tokenId: string) => void;
  onMoveComplete: () => void;
}

const FOV_DEG_3D = 40;
const FOV_DEG_2D = 22; // Crisp low-FOV top-down view looks virtually flat like classic Ludo King
const BASE_CAM_DIR_Y = 0.855;
const BASE_CAM_DIR_Z = 0.518;

function CameraRig({ resetSignal, viewMode }: { resetSignal: number; viewMode: CameraViewMode }) {
  const { camera, size } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const desiredPosRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 21.5, 13.0));
  const desiredTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 0.15));
  const desiredFovRef = useRef<number>(FOV_DEG_3D);
  const animatingRef = useRef<boolean>(false);

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const isPortrait = aspect < 0.92;
    const is2D = viewMode === '2d';
    const fov = is2D ? FOV_DEG_2D : FOV_DEG_3D;
    const vFovRad = (fov * Math.PI) / 180;
    const tanHalfV = Math.tan(vFovRad / 2);
    const tanHalfH = tanHalfV * aspect;

    // Portrait: dice sit above/below the board, so horizontal span only needs board frame (~9.35)
    // Landscape: dice sit beside the board (~11.45 half-width)
    const needHalfW = isPortrait ? 9.4 : 11.45;
    const needHalfH = isPortrait ? 12.6 : 9.85;

    const distForW = needHalfW / tanHalfH;
    const distForH = needHalfH / tanHalfV;
    const distance = Math.max(is2D ? 42 : 22.5, Math.min(is2D ? 96 : 46, Math.max(distForW, distForH)));

    if (is2D) {
      // Straight overhead vertical top-down view (tiny Z offset prevents gimbal singularity)
      desiredPosRef.current.set(0, distance, 0.001);
      desiredTargetRef.current.set(0, 0, 0);
    } else {
      desiredPosRef.current.set(0, distance * BASE_CAM_DIR_Y, distance * BASE_CAM_DIR_Z);
      desiredTargetRef.current.set(0, 0, isPortrait ? 0.1 : 0.25);
    }
    desiredFovRef.current = fov;
    animatingRef.current = true;
  }, [resetSignal, viewMode, size.width, size.height]);

  useFrame((_, rawDelta) => {
    if (!animatingRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const alpha = 1 - Math.exp(-9.5 * dt);

    camera.position.lerp(desiredPosRef.current, alpha);

    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, desiredFovRef.current, alpha);
      camera.updateProjectionMatrix();
    }

    if (controlsRef.current) {
      controlsRef.current.target.lerp(desiredTargetRef.current, alpha);
      controlsRef.current.update();
    }

    if (
      camera.position.distanceTo(desiredPosRef.current) < 0.08 &&
      camera instanceof THREE.PerspectiveCamera &&
      Math.abs(camera.fov - desiredFovRef.current) < 0.08
    ) {
      camera.position.copy(desiredPosRef.current);
      camera.fov = desiredFovRef.current;
      camera.updateProjectionMatrix();
      if (controlsRef.current) {
        controlsRef.current.target.copy(desiredTargetRef.current);
        controlsRef.current.update();
      }
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableRotate={viewMode === '3d'}
      enableZoom={viewMode === '3d'}
      enableDamping
      dampingFactor={0.075}
      minDistance={12}
      maxDistance={96}
      minPolarAngle={0.0}
      maxPolarAngle={Math.PI * 0.43}
      target={[0, 0, 0.15]}
    />
  );
}

export function LudoScene({
  state,
  cameraResetSignal,
  viewMode,
  particlesRef,
  onRollClick,
  onRollFinished,
  onSelectToken,
  onMoveComplete,
}: LudoSceneProps) {
  const activePlayer =
    state.phase !== 'LOBBY' && state.players.length > 0
      ? state.players[state.currentPlayerIndex] ?? null
      : null;

  return (
    <div className="absolute inset-0 w-full h-full touch-none">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [0, 21.5, 13.0], fov: FOV_DEG_3D, near: 0.5, far: 180 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: 4, // THREE.ACESFilmicToneMapping
          toneMappingExposure: 1.08,
        }}
      >
        <color attach="background" args={['#0b192c']} />
        <fog attach="fog" args={['#0b192c', 65, 150]} />

        {/* Lightweight Procedural Studio Environment (zero external HDR fetch) */}
        <Environment resolution={128} frames={1} environmentIntensity={0.62}>
          <Lightformer
            form="rect"
            intensity={2.1}
            position={[0, 14, 4]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[22, 16, 1]}
            color="#fff7ed"
          />
          <Lightformer
            form="rect"
            intensity={1.3}
            position={[-14, 8, -8]}
            rotation={[0.4, 0.8, 0]}
            scale={[14, 10, 1]}
            color="#93c5fd"
          />
          <Lightformer
            form="circle"
            intensity={1.2}
            position={[12, 9, 10]}
            rotation={[0, -0.8, 0]}
            scale={10}
            color="#fef3c7"
          />
        </Environment>

        {/* Balanced Luxury Tabletop 3-Point Lighting */}
        <ambientLight intensity={0.34} color="#dbeafe" />
        <hemisphereLight args={['#f0f9ff', '#0b1936', 0.48]} />

        <directionalLight
          position={[9, 22, 11]}
          intensity={1.65}
          color="#fffaf0"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-left={-13}
          shadow-camera-right={13}
          shadow-camera-top={13}
          shadow-camera-bottom={-13}
          shadow-camera-near={5}
          shadow-camera-far={48}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
        />

        <directionalLight position={[-12, 10, -10]} intensity={0.55} color="#93c5fd" />

        <Board3D
          players={state.players}
          activePlayer={activePlayer}
          tokensPerPlayer={state.tokensPerPlayer}
        />

        <Tokens3D
          players={state.players}
          tokens={state.tokens}
          tokensPerPlayer={state.tokensPerPlayer}
          legalTokenIds={state.legalTokenIds}
          pendingMove={state.pendingMove}
          onSelectToken={onSelectToken}
          onMoveComplete={onMoveComplete}
        />

        <Dice3D
          activePlayer={activePlayer}
          phase={state.phase}
          diceValue={state.diceValue}
          rollId={state.lastRollId}
          onRollClick={onRollClick}
          onRollFinished={onRollFinished}
        />

        <ParticlesVFX ref={particlesRef} />

        <CameraRig resetSignal={cameraResetSignal} viewMode={viewMode} />
      </Canvas>
    </div>
  );
}
