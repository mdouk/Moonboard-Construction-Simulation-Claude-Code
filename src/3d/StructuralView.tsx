import { useMemo, useState } from 'react';
import { Html } from '@react-three/drei';
import type { SimulationResult } from '@/simulation/types';

interface StructuralViewProps {
  result: SimulationResult;
}

function stressToColor(normalizedStress: number): string {
  if (normalizedStress < 0.5) {
    // Green to Yellow
    const g = 255;
    const r = Math.round(normalizedStress * 2 * 255);
    return `rgb(${r}, ${g}, 0)`;
  } else {
    // Yellow to Red
    const r = 255;
    const g = Math.round((1 - (normalizedStress - 0.5) * 2) * 255);
    return `rgb(${r}, ${g}, 0)`;
  }
}

function averageStress(stresses: number[]): number {
  if (stresses.length === 0) return 0;
  return stresses.reduce((a, b) => a + b, 0) / stresses.length;
}

export function StructuralView({ result }: StructuralViewProps) {
  const [hoveredBeam, setHoveredBeam] = useState<number | null>(null);
  const geometry = result.geometry;
  const { beamLength, wallHeight, beamPositions } = geometry;

  // Wall tilt angle from geometry factors
  const tiltAngle = useMemo(
    () => Math.atan2(geometry.transverseLoadFactor, geometry.axialLoadFactor),
    [geometry.transverseLoadFactor, geometry.axialLoadFactor],
  );

  // Beam dimensions — default sizes for visualization
  const beamWidth = 45;
  const beamHeight = 95;

  // Kickboard width spans all beams
  const kickboardWidth = useMemo(() => {
    if (beamPositions.length > 1) {
      return Math.abs(beamPositions[beamPositions.length - 1].xOffset - beamPositions[0].xOffset) + 200;
    }
    return 500;
  }, [beamPositions]);

  // Kickboard Y position (bottom of the wall span)
  const kickboardY = useMemo(
    () => wallHeight - geometry.wallHeight,
    [wallHeight, geometry.wallHeight],
  );

  return (
    <group>
      {/* Floor plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[5000, 3000]} />
        <meshStandardMaterial color="#1a1a2e" transparent opacity={0.5} />
      </mesh>

      {/* Ceiling plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, wallHeight, 0]}>
        <planeGeometry args={[5000, 3000]} />
        <meshStandardMaterial color="#16213e" transparent opacity={0.3} />
      </mesh>

      {/* Kickboard */}
      <mesh position={[0, kickboardY + 75, 0]}>
        <boxGeometry args={[kickboardWidth, 150, 30]} />
        <meshStandardMaterial color="#4a3728" />
      </mesh>

      {/* Beams */}
      {beamPositions.map((bp) => {
        const stressData = result.stressDistribution.beams.find(b => b.beamIndex === bp.index);
        const avgStress = stressData ? averageStress(stressData.normalizedStresses) : 0;
        const color = stressToColor(avgStress);

        // Beam center position: starts at kickboard height, tilts upward to ceiling
        const midY = kickboardY + geometry.wallHeight / 2;
        const midZ = -(geometry.wallHeight / 2) * Math.tan(tiltAngle);

        return (
          <group key={bp.index}>
            <mesh
              position={[bp.xOffset, midY, midZ]}
              rotation={[tiltAngle, 0, 0]}
              onPointerOver={() => setHoveredBeam(bp.index)}
              onPointerOut={() => setHoveredBeam(null)}
            >
              <boxGeometry args={[beamWidth, beamLength, beamHeight]} />
              <meshStandardMaterial color={color} />
            </mesh>

            {/* Hover tooltip */}
            {hoveredBeam === bp.index && (
              <Html position={[bp.xOffset, midY + beamLength / 2 + 100, midZ]}>
                <div className="bg-gray-900 text-white px-2 py-1 rounded text-xs whitespace-nowrap border border-gray-600">
                  <div>Beam {bp.index + 1}</div>
                  {result.beamResults[bp.index] && (
                    <>
                      <div>SF Bending: {result.beamResults[bp.index].safetyFactorBending.toFixed(2)}</div>
                      <div>SF Shear: {result.beamResults[bp.index].safetyFactorShear.toFixed(2)}</div>
                    </>
                  )}
                </div>
              </Html>
            )}

            {/* Ceiling connection point */}
            <mesh position={[bp.xOffset, wallHeight, 0]}>
              <sphereGeometry args={[20, 16, 16]} />
              <meshStandardMaterial
                color={stressToColor(result.stressDistribution.ceilingConnections[bp.index] ?? 0)}
              />
            </mesh>

            {/* Kickboard connection point */}
            <mesh position={[bp.xOffset, kickboardY, 0]}>
              <sphereGeometry args={[15, 16, 16]} />
              <meshStandardMaterial
                color={stressToColor(result.stressDistribution.kickboardConnections[bp.index] ?? 0)}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
