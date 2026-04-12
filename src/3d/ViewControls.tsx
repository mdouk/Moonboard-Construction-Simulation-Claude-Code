import { useThree } from '@react-three/fiber';
import { useCallback } from 'react';

interface ViewControlsProps {
  wallHeight: number;
}

export function ViewControls({ wallHeight }: ViewControlsProps) {
  const { camera } = useThree();
  const _distance = wallHeight * 1.5;
  const center = wallHeight / 2;

  const _setView = useCallback((position: [number, number, number]) => {
    camera.position.set(...position);
    camera.lookAt(0, center, 0);
    camera.updateProjectionMatrix();
  }, [camera, center]);

  return (
    <group>
      {/* View controls are rendered as HTML overlay — see Scene.tsx */}
    </group>
  );
}

// Exported as a plain function for the HTML overlay
export function getViewPresets(wallHeight: number) {
  const distance = wallHeight * 1.5;
  const center = wallHeight / 2;

  return {
    front: [0, center, distance] as [number, number, number],
    side: [distance, center, 0] as [number, number, number],
    top: [0, wallHeight * 2, 0.1] as [number, number, number],
    isometric: [distance * 0.7, center + distance * 0.4, distance * 0.7] as [number, number, number],
    reset: [distance * 0.7, center + distance * 0.4, distance * 0.7] as [number, number, number],
  };
}
