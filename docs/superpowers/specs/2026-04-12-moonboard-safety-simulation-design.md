# MoonBoard Safety Simulation — Design Specification

## Overview

A localhost web application that evaluates the structural safety of Mini and Standard MoonBoard constructions using real-time physics-based simulation. Targets DIY climbers building at home who need trustworthy safety guidance before construction.

## Architecture

**Monolithic SPA** — Single Vite + React application with clear module boundaries. No backend server. Simulation runs in a Web Worker for UI responsiveness.

**Tech Stack:**
- **Bundler:** Vite
- **Framework:** React 18+ with TypeScript
- **3D Rendering:** @react-three/fiber + @react-three/drei
- **State Management:** Zustand with persist middleware (localStorage)
- **Simulation:** Pure TypeScript in a Web Worker
- **i18n:** i18next with react-i18next
- **Styling:** CSS Modules or Tailwind CSS

## Data Flow

```
User Input (sidebar) → Zustand Store → Web Worker (simulation) → Results State → 3D View + Results Panel
                                                                              ↓
                                                                        localStorage (persist)
```

Parameter changes trigger a debounced message to the Web Worker. The Worker runs the 6-step analysis pipeline and posts results back. Zustand updates cause React re-renders in both the 3D viewport and results panel.

## UI Layout

Three-panel responsive layout:

- **Left Sidebar (~28% width):** Parameter controls
  - Preset selector (Mini MoonBoard 40°, Standard 25°, Standard 40°, Custom)
  - Beam configuration (count, dimensions, spacing)
  - Geometry (ceiling height, tilt angle, kickboard height, wall width/height)
  - Material selector (dropdown with presets)
  - Connection configuration (mount type, bolt count/size)
  - Load parameters (climber weight slider, dynamic multiplier)
  - Language toggle (EL/EN/DE) and unit toggle (mm-kg / in-lbs) at bottom

- **Right Top Panel (~66% height):** 3D viewport
  - Rotatable, zoomable, pannable (OrbitControls)
  - View presets: Front, Side, Top, Isometric, Reset
  - Toggle: Structural / Realistic view
  - Hover tooltips per beam (stress, safety factor)

- **Right Bottom Panel (~33% height):** Simulation results
  - Safety score (0-100, color-coded bar)
  - Safety factor (numeric)
  - Max stress vs allowable stress
  - Max deflection
  - Failure mode warnings (ranked by criticality)
  - Recommendations (sorted by impact)

- **Responsive:** On narrow screens, sidebar collapses to a top drawer.

## Simulation Engine

### Input Model

```typescript
interface SimulationInput {
  beamCount: number;           // 2-8
  beamWidth: number;           // mm
  beamHeight: number;          // mm
  beamSpacing: number;         // mm (auto or manual)
  ceilingHeight: number;       // mm
  wallTiltAngle: number;       // degrees (25° or 40°)
  kickboardHeight: number;     // mm
  wallWidth: number;           // mm
  wallHeight: number;          // mm (derived)
  material: MaterialProperties;
  ceilingMountType: 'bolt' | 'lag_screw' | 'through_bolt';
  ceilingMountCount: number;
  ceilingMountDiameter: number; // mm
  kickboardMountType: 'bolt' | 'lag_screw' | 'angle_bracket';
  climberWeight: number;       // kg
  dynamicMultiplier: number;   // 1.0-3.0
}
```

### 6-Step Analysis Pipeline

1. **Load Distribution** — Distribute climber weight across beams. Calculate both distributed case (P/n per beam) and worst-case (full P on single beam).

2. **Beam Analysis (Euler-Bernoulli)** — Per beam, modeled as cantilever fixed at ceiling:
   - Bending stress: σ = M·y/I where M = P·L·cos(θ)
   - Shear stress: τ = 3V/(2A) where V = P·cos(θ)
   - Deflection: δ = P·L³·cos(θ)/(3·E·I)
   - Moment of inertia: I = b·h³/12

3. **Connection Analysis** — At ceiling and kickboard:
   - Bolt shear: τ_bolt = V/(n·A_bolt)
   - Lag screw pull-out: F_pullout = π·d·L_embed·τ_wood
   - Bearing stress: σ_bearing = P/(d·t_member)
   - Through-bolt capacity per NDS design values

4. **Safety Factor Calculation:**
   - SF_bending = σ_allowable / σ_actual
   - SF_shear = τ_allowable / τ_actual
   - SF_deflection = δ_limit / δ_actual (L/180)
   - SF_connection = F_capacity / F_actual
   - SF_overall = min(all safety factors)

5. **Failure Mode Identification** — Rank all failure modes by proximity to failure: beam bending, beam shear, excessive deflection, bolt pull-out, bolt shear, bearing failure, kickboard buckling.

6. **Recommendations Engine** — Generate actionable suggestions targeting the weakest link. Examples: "Increase beam height from 95mm to 120mm (+40% bending strength)", "Use M10 through-bolts instead of lag screws (+80% pull-out resistance)".

### Output Model

```typescript
interface SimulationResult {
  overallSafetyFactor: number;
  safetyScore: number;            // 0-100
  status: 'safe' | 'marginal' | 'unsafe';
  beamResults: BeamResult[];
  connectionResults: {
    ceiling: ConnectionResult;
    kickboard: ConnectionResult;
  };
  failureModes: FailureMode[];
  recommendations: Recommendation[];
  stressDistribution: StressMap;  // For 3D color overlay
}
```

### Material Database

| Material | E (MPa) | σ_allow (MPa) | τ_allow (MPa) | Density (kg/m³) |
|----------|---------|----------------|----------------|-----------------|
| Softwood (Pine/Spruce) ★ | 11,000 | 10 | 1.5 | 450 |
| Hardwood (Oak) | 12,500 | 14 | 2.5 | 700 |
| LVL (Laminated Veneer) | 14,000 | 20 | 3.0 | 580 |
| Plywood (Structural) | 10,000 | 8 | 2.0 | 550 |
| Steel (Structural Tube) | 200,000 | 250 | 145 | 7,850 |
| Steel (Angle Iron) | 200,000 | 250 | 145 | 7,850 |

★ Default material. Wood values per Eurocode 5. Steel values per Eurocode 3.

## 3D Visualization

### Structural View (Phase 1 — Priority)
- Geometric beam representations with color-coded stress (green → yellow → red)
- Connection point indicators at ceiling & kickboard mounts
- Force arrows showing applied load direction/magnitude
- Dimension annotations (angle, heights, spacing)
- Stress gradient along beam length (concentration near ceiling)
- Toggleable deformation overlay (exaggerated deflection shape)

### Realistic View (Phase 2)
- PBR wood textures with normal maps for grain
- Semi-transparent plywood wall surface
- Metal hardware (bolt heads, angle brackets) at connections
- Ambient directional lighting for depth perception
- Optional stress color overlay on realistic materials

### Camera & Interaction
- OrbitControls: drag to rotate, scroll to zoom, right-drag to pan
- Preset viewpoints: Front, Side, Top, Isometric (animated transitions)
- Reset button: return to default isometric view
- Hover info: beam tooltip with individual stress/SF values

## Presets

### Mini MoonBoard 40°
- Height: 2020mm, Width: 2440mm, Tilt: 40°
- Kickboard: 150mm
- Beams: 4× (45×95mm), spacing: 813mm

### Standard MoonBoard 40°
- Height: 3150mm, Width: 2440mm, Tilt: 40°
- Kickboard: 370mm
- Beams: 4× (45×95mm), spacing: 813mm

### Standard MoonBoard 25°
- Height: 3700mm, Width: 2440mm, Tilt: 25°
- Kickboard: 370mm
- Beams: 4× (45×95mm), spacing: 813mm

## Internationalization

- Languages: Greek (default), English, German
- i18next with JSON translation files
- Dynamic switching without page reload
- All UI labels, tooltips, recommendations, and error messages translatable

## Units System

- Metric (default): mm, kg, MPa, N
- Imperial: inches, lbs, psi, lbf
- Automatic conversion between systems
- Stored preference persisted in localStorage

## Data Persistence

- Zustand persist middleware → localStorage
- Auto-save all parameter state on change
- Auto-restore last session on startup
- No server-side storage needed

## Module Structure

```
src/
├── simulation/           # Pure math — no UI dependencies
│   ├── beam-analysis.ts
│   ├── connection-analysis.ts
│   ├── dynamic-loads.ts
│   ├── safety-factors.ts
│   ├── recommendations.ts
│   ├── materials.ts
│   ├── worker.ts
│   └── types.ts
├── 3d/                   # Three.js rendering
│   ├── Scene.tsx
│   ├── StructuralView.tsx
│   ├── RealisticView.tsx
│   ├── StressOverlay.tsx
│   └── ViewControls.tsx
├── ui/                   # React components
│   ├── Sidebar.tsx
│   ├── ResultsPanel.tsx
│   ├── PresetSelector.tsx
│   ├── LanguageToggle.tsx
│   └── UnitToggle.tsx
├── store/                # Zustand state
│   ├── parameters.ts
│   └── simulation.ts
├── i18n/                 # Translations
│   ├── el.json
│   ├── en.json
│   ├── de.json
│   └── index.ts
├── utils/                # Shared utilities
│   └── unit-conversion.ts
├── App.tsx
└── main.tsx
```

## Performance Targets

- Simulation recompute: < 200ms (target < 50ms for beam theory)
- 3D render: 60fps with 4-8 beams
- Input debounce: 150ms to avoid redundant Worker calls (slider drag produces many events)
- First meaningful paint: < 2 seconds

## Safety Score Mapping

The safety score (0-100) is derived from the overall safety factor:
- **SF ≥ 3.0** → Score 90-100 (green, "Safe")
- **SF 2.0-3.0** → Score 70-89 (green, "Safe")
- **SF 1.5-2.0** → Score 50-69 (yellow, "Marginal — consider improvements")
- **SF 1.0-1.5** → Score 25-49 (orange, "Unsafe — modifications required")
- **SF < 1.0** → Score 0-24 (red, "Failure expected — do not build")

## Out of Scope (v1)

- PDF report export
- JSON config import/export
- Load case scenarios
- Deformation animation in realistic view
- Additional materials beyond the 6 listed
- Cloud deployment
