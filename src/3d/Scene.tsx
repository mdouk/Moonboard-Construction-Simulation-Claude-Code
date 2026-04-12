import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useRef, useCallback } from 'react';
import { useSimulationStore } from '@/store/simulation';
import { StructuralView } from './StructuralView';
import { getViewPresets } from './ViewControls';
import type { OrbitControls as OrbitControlsType } from 'three-stdlib';
import * as THREE from 'three';

export function Scene() {
  const result = useSimulationStore((s) => s.result);
  const controlsRef = useRef<OrbitControlsType>(null);

  const wallHeight = result?.geometry?.wallHeight ?? 2000;
  const presets = getViewPresets(wallHeight);

  const setView = useCallback((position: [number, number, number]) => {
    if (controlsRef.current) {
      const controls = controlsRef.current;
      const camera = controls.object as THREE.PerspectiveCamera;
      camera.position.set(...position);
      controls.target.set(0, wallHeight / 2, 0);
      controls.update();
    }
  }, [wallHeight]);

  return (
    <div className="relative w-full h-full">
      <Canvas
        camera={{
          position: [wallHeight, wallHeight * 0.8, wallHeight],
          fov: 50,
          near: 1,
          far: 50000,
        }}
      >
        <ambientLight intensity={0.4} />
        <directionalLight position={[5000, 5000, 5000]} intensity={0.8} />
        <directionalLight position={[-3000, 2000, -3000]} intensity={0.3} />

        <OrbitControls
          ref={controlsRef}
          target={[0, wallHeight / 2, 0]}
          enableDamping={false}
          minDistance={500}
          maxDistance={wallHeight * 5}
        />

        {result && <StructuralView result={result} />}

        {!result && (
          <mesh position={[0, 1000, 0]}>
            <boxGeometry args={[100, 2000, 100]} />
            <meshStandardMaterial color="#444" wireframe />
          </mesh>
        )}
      </Canvas>

      {/* View Preset Buttons — HTML overlay */}
      <div className="absolute top-2 right-2 flex gap-1">
        {(['front', 'side', 'top', 'isometric', 'reset'] as const).map((view) => (
          <button
            key={view}
            onClick={() => setView(presets[view])}
            className="px-2 py-1 text-xs bg-gray-800 bg-opacity-80 text-gray-300 rounded hover:bg-gray-700 border border-gray-600"
          >
            {view.charAt(0).toUpperCase() + view.slice(1)}
          </button>
        ))}
      </div>
    </div>
  );
}
