import { useEffect, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { GameState } from '../../game/types';
import { Board3D } from './Board3D';
import { Tokens3D } from './Tokens3D';
import { Dice3D } from './Dice3D';
import { ParticlesVFX, type ParticlesHandle } from './ParticlesVFX';

interface LudoSceneProps {
  state: GameState;
  cameraResetSignal: number;
  particlesRef: React.RefObject<ParticlesHandle | null>;
  onRollClick: () => void;
  onRollFinished: () => void;
  onSelectToken: (tokenId: string) => void;
  onMoveComplete: () => void;
}

const FOV_DEG = 40;
const BASE_CAM_DIR_Y = 0.855; // steeper angled-top-down angle ideal for portrait mobile readability
const BASE_CAM_DIR_Z = 0.518;

function CameraRig({ resetSignal }: { resetSignal: number }) {
  const { camera, size } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const vFovRad = (FOV_DEG * Math.PI) / 180;
    const tanHalfV = Math.tan(vFovRad / 2);
    const tanHalfH = tanHalfV * aspect;

    const isPortrait = aspect < 0.92;
    // Portrait: dice sit above/below the board, so horizontal span only needs the board frame (~9.35)
    // Landscape: dice sit beside the board (~11.4 half-width)
    const needHalfW = isPortrait ? 9.45 : 11.45;
    const needHalfH = isPortrait ? 12.8 : 9.85;

    const distForW = needHalfW / tanHalfH;
    const distForH = needHalfH / tanHalfV;
    const distance = Math.max(22.5, Math.min(46, Math.max(distForW, distForH)));

    camera.position.set(0, distance * BASE_CAM_DIR_Y, distance * BASE_CAM_DIR_Z);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, isPortrait ? 0.1 : 0.25);
      controlsRef.current.update();
    }
  }, [resetSignal, camera, size.width, size.height]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.075}
      minDistance={12}
      maxDistance={52}
      minPolarAngle={0.14}
      maxPolarAngle={Math.PI * 0.43}
      target={[0, 0, 0.15]}
    />
  );
}

export function LudoScene({
  state,
  cameraResetSignal,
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
        camera={{ position: [0, 21.5, 13.0], fov: FOV_DEG, near: 0.5, far: 160 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: 4, // THREE.ACESFilmicToneMapping
          toneMappingExposure: 1.08,
        }}
      >
        <color attach="background" args={['#07122a']} />
        <fog attach="fog" args={['#07122a', 36, 78]} />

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

        <CameraRig resetSignal={cameraResetSignal} />
      </Canvas>
    </div>
  );
}
