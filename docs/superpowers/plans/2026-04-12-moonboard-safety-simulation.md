# MoonBoard Safety Simulation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a localhost web app that evaluates the structural safety of Mini and Standard MoonBoard constructions using real-time Euler-Bernoulli beam analysis, with 3D visualization and multilingual UI.

**Architecture:** Monolithic SPA. Vite + React 18 + TypeScript. Simulation runs in a Web Worker (pure math, no DOM). Zustand stores connect UI ↔ Worker ↔ 3D. All values stored internally in metric; UI converts on display/input.

**Tech Stack:** Vite, React 18, TypeScript (strict), @react-three/fiber, @react-three/drei, Zustand, i18next, Vitest, Tailwind CSS

**Design Spec:** `docs/superpowers/specs/2026-04-12-moonboard-safety-simulation-design.md`

---

## Dependency Graph

```
Layer 0:  T1 Project Scaffold
Layer 1:  T2 Types  |  T3 i18n  |  T4 Unit Conversion     (parallel)
Layer 2:  T5 Materials  |  T6 Stores                       (parallel)
Layer 3:  T7 Beam Analysis  |  T8 Connection Analysis  |  T9 Dynamic Loads  (parallel)
Layer 4:  T10 Safety + Recommendations (pipeline orchestration)
Layer 5:  T11 Web Worker  |  T12 UI Components             (parallel)
Layer 6:  T13 3D Visualization
Layer 7:  T14 App Shell + Integration
```

## Critical Conventions

1. **Metric-canonical storage:** Zustand stores always hold metric values (mm, kg). UI converts to/from Imperial for display only. Never store converted values.
2. **i18n for all text:** No hardcoded user-facing strings. Recommendations use structured `{ messageKey, params }` — UI calls `t(messageKey, params)`.
3. **3D scale:** 1 Three.js unit = 1 mm. Camera and controls configured accordingly.

---

### Task 1: Project Scaffold

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `index.html`, `tailwind.config.js`, `postcss.config.js`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `.gitignore`

- [ ] **Step 1: Initialize Vite project**

```bash
npm create vite@latest . -- --template react-ts
```

Select React + TypeScript when prompted. This scaffolds `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, and `src/` with placeholder files.

- [ ] **Step 2: Install dependencies**

```bash
npm install three @react-three/fiber @react-three/drei zustand i18next react-i18next
npm install -D @types/three vitest @testing-library/react @testing-library/jest-dom jsdom tailwindcss @tailwindcss/vite
```

- [ ] **Step 3: Configure Vite for workers and Tailwind**

Update `vite.config.ts`:

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  worker: {
    format: 'es',
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
  },
});
```

- [ ] **Step 4: Configure TypeScript path aliases**

Update `tsconfig.json` compilerOptions:

```json
{
  "compilerOptions": {
    "strict": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

- [ ] **Step 5: Create test setup file**

Create `src/test-setup.ts`:

```typescript
import '@testing-library/jest-dom';
```

- [ ] **Step 6: Create Tailwind entry CSS**

Replace `src/index.css`:

```css
@import "tailwindcss";
```

- [ ] **Step 7: Create placeholder App**

Replace `src/App.tsx`:

```tsx
function App() {
  return (
    <div className="h-screen bg-gray-900 text-white flex items-center justify-center">
      <h1 className="text-3xl font-bold">MoonBoard Safety Simulation</h1>
    </div>
  );
}

export default App;
```

- [ ] **Step 8: Update .gitignore**

Append to `.gitignore`:

```
.superpowers/
```

- [ ] **Step 9: Verify dev server starts**

```bash
npm run dev
```

Expected: Vite dev server starts, browser shows "MoonBoard Safety Simulation" centered on a dark background.

- [ ] **Step 10: Initialize git and commit**

```bash
git init
git add -A
git commit -m "chore: scaffold Vite + React + TypeScript project with dependencies"
```

---

### Task 2: Shared Types

**Files:**
- Create: `src/simulation/types.ts`

- [ ] **Step 1: Define material and input types**

Create `src/simulation/types.ts`:

```typescript
// --- Material ---

export interface MaterialProperties {
  id: string;
  nameKey: string; // i18n key
  elasticModulus: number; // E in MPa
  allowableBendingStress: number; // σ_allow in MPa
  allowableShearStress: number; // τ_allow in MPa
  density: number; // kg/m³
  type: 'wood' | 'steel';
  // Connection-specific properties
  lagScrewShearStrength: number; // τ_wood for pullout, MPa (0 for steel)
  boltBearingStrength: number; // MPa
}

// --- Simulation Input ---

export type CeilingMountType = 'bolt' | 'lag_screw' | 'through_bolt';
export type KickboardMountType = 'bolt' | 'lag_screw' | 'angle_bracket';

export interface SimulationInput {
  beamCount: number;
  beamWidth: number; // mm
  beamHeight: number; // mm
  beamSpacing: number; // mm
  ceilingHeight: number; // mm
  wallTiltAngle: number; // degrees
  kickboardHeight: number; // mm
  wallWidth: number; // mm
  wallHeight: number; // mm (derived: ceilingHeight - kickboardHeight)
  material: MaterialProperties;
  ceilingMountType: CeilingMountType;
  ceilingMountCount: number; // per beam
  ceilingMountDiameter: number; // mm
  kickboardMountType: KickboardMountType;
  climberWeight: number; // kg
  dynamicMultiplier: number; // 1.0-3.0
}

// --- Beam Results ---

export interface StressPoint {
  position: number; // 0.0 (ceiling) to 1.0 (tip)
  bendingStress: number; // MPa
  shearStress: number; // MPa
}

export interface BeamResult {
  beamIndex: number;
  maxBendingStress: number; // MPa
  maxShearStress: number; // MPa
  maxDeflection: number; // mm
  safetyFactorBending: number;
  safetyFactorShear: number;
  safetyFactorDeflection: number;
  stressProfile: StressPoint[]; // For 3D gradient overlay
}

// --- Connection Results ---

export interface ConnectionResult {
  location: 'ceiling' | 'kickboard';
  mountType: string;
  actualShearPerBolt: number; // N
  allowableShearPerBolt: number; // N
  safetyFactorShear: number;
  actualPullout: number; // N (0 for angle_bracket)
  allowablePullout: number; // N
  safetyFactorPullout: number;
  actualBearing: number; // MPa
  allowableBearing: number; // MPa
  safetyFactorBearing: number;
  overallSafetyFactor: number;
}

// --- Failure Modes ---

export type FailureModeType =
  | 'beam_bending'
  | 'beam_shear'
  | 'excessive_deflection'
  | 'bolt_pullout'
  | 'bolt_shear'
  | 'bearing_failure'
  | 'kickboard_buckling';

export interface FailureMode {
  type: FailureModeType;
  descriptionKey: string; // i18n key
  safetyFactor: number;
  severity: 'safe' | 'marginal' | 'critical';
  beamIndex?: number; // Which beam, if beam-specific
  location?: 'ceiling' | 'kickboard';
}

// --- Recommendations ---

export interface Recommendation {
  messageKey: string; // i18n key
  params: Record<string, string | number>; // For interpolation
  impactPercent: number; // Estimated improvement
  priority: number; // 1 = highest
}

// --- Stress Map (for 3D overlay) ---

export interface StressMap {
  beams: {
    beamIndex: number;
    normalizedStresses: number[]; // 0.0-1.0 along beam length, values 0.0 (safe) to 1.0 (at limit)
  }[];
  ceilingConnections: number[]; // One per beam, 0.0-1.0
  kickboardConnections: number[]; // One per beam, 0.0-1.0
}

// --- Overall Result ---

export type SafetyStatus = 'safe' | 'marginal' | 'unsafe';

export interface SimulationResult {
  overallSafetyFactor: number;
  safetyScore: number; // 0-100
  status: SafetyStatus;
  beamResults: BeamResult[];
  connectionResults: {
    ceiling: ConnectionResult;
    kickboard: ConnectionResult;
  };
  failureModes: FailureMode[];
  recommendations: Recommendation[];
  stressDistribution: StressMap;
}

// --- Worker Protocol ---

export interface WorkerRequest {
  type: 'simulate';
  input: SimulationInput;
}

export interface WorkerSuccessResponse {
  type: 'result';
  result: SimulationResult;
}

export interface WorkerErrorResponse {
  type: 'error';
  message: string;
}

export type WorkerResponse = WorkerSuccessResponse | WorkerErrorResponse;

// --- Presets ---

export interface MoonBoardPreset {
  id: string;
  nameKey: string; // i18n key
  beamCount: number;
  beamWidth: number;
  beamHeight: number;
  beamSpacing: number;
  ceilingHeight: number;
  wallTiltAngle: number;
  kickboardHeight: number;
  wallWidth: number;
}

export const PRESETS: MoonBoardPreset[] = [
  {
    id: 'mini-40',
    nameKey: 'presets.mini40',
    beamCount: 4,
    beamWidth: 45,
    beamHeight: 95,
    beamSpacing: 813,
    ceilingHeight: 2020,
    wallTiltAngle: 40,
    kickboardHeight: 150,
    wallWidth: 2440,
  },
  {
    id: 'standard-40',
    nameKey: 'presets.standard40',
    beamCount: 4,
    beamWidth: 45,
    beamHeight: 95,
    beamSpacing: 813,
    ceilingHeight: 3150,
    wallTiltAngle: 40,
    kickboardHeight: 370,
    wallWidth: 2440,
  },
  {
    id: 'standard-25',
    nameKey: 'presets.standard25',
    beamCount: 4,
    beamWidth: 45,
    beamHeight: 95,
    beamSpacing: 813,
    ceilingHeight: 3700,
    wallTiltAngle: 25,
    kickboardHeight: 370,
    wallWidth: 2440,
  },
];

// --- Unit System ---

export type UnitSystem = 'metric' | 'imperial';
```

- [ ] **Step 2: Commit**

```bash
git add src/simulation/types.ts
git commit -m "feat: define shared type interfaces for simulation engine"
```

---

### Task 3: i18n Setup + Translation Files

**Files:**
- Create: `src/i18n/index.ts`, `src/i18n/en.json`, `src/i18n/el.json`, `src/i18n/de.json`

- [ ] **Step 1: Create English translations**

Create `src/i18n/en.json`:

```json
{
  "app": {
    "title": "MoonBoard Safety Simulation"
  },
  "presets": {
    "label": "Preset Configuration",
    "mini40": "Mini MoonBoard 40°",
    "standard40": "Standard MoonBoard 40°",
    "standard25": "Standard MoonBoard 25°",
    "custom": "Custom"
  },
  "sidebar": {
    "beams": "Beams",
    "beamCount": "Number of Beams",
    "beamWidth": "Beam Width",
    "beamHeight": "Beam Height",
    "beamSpacing": "Beam Spacing",
    "geometry": "Geometry",
    "ceilingHeight": "Ceiling Height",
    "wallTiltAngle": "Wall Tilt Angle",
    "kickboardHeight": "Kickboard Height",
    "wallWidth": "Wall Width",
    "material": "Material",
    "connections": "Connections",
    "ceilingMount": "Ceiling Mount",
    "ceilingMountCount": "Bolts per Beam",
    "ceilingMountDiameter": "Bolt Diameter",
    "kickboardMount": "Kickboard Mount",
    "load": "Load",
    "climberWeight": "Climber Weight",
    "dynamicMultiplier": "Dynamic Multiplier"
  },
  "mountTypes": {
    "bolt": "Bolt",
    "lag_screw": "Lag Screw",
    "through_bolt": "Through-Bolt",
    "angle_bracket": "Angle Bracket"
  },
  "materials": {
    "softwood": "Softwood (Pine/Spruce)",
    "hardwood": "Hardwood (Oak)",
    "lvl": "LVL (Laminated Veneer)",
    "plywood": "Plywood (Structural)",
    "steel_tube": "Steel (Structural Tube)",
    "steel_angle": "Steel (Angle Iron)"
  },
  "results": {
    "title": "Simulation Results",
    "safetyScore": "Safety Score",
    "safetyFactor": "Safety Factor",
    "maxStress": "Max Stress",
    "allowableStress": "Allowable Stress",
    "maxDeflection": "Max Deflection",
    "failureModes": "Failure Modes",
    "recommendations": "Recommendations",
    "status": {
      "safe": "Structure is safe",
      "marginal": "Marginal — consider improvements",
      "unsafe": "Unsafe — modifications required"
    }
  },
  "failureModes": {
    "beam_bending": "Beam bending failure",
    "beam_shear": "Beam shear failure",
    "excessive_deflection": "Excessive deflection",
    "bolt_pullout": "Bolt pull-out at {{location}}",
    "bolt_shear": "Bolt shear failure at {{location}}",
    "bearing_failure": "Bearing failure at {{location}}",
    "kickboard_buckling": "Kickboard buckling"
  },
  "recommendations": {
    "increase_beam_height": "Increase beam height from {{current}}mm to {{suggested}}mm (+{{improvement}}% bending strength)",
    "increase_beam_count": "Add beam ({{current}} → {{suggested}}) for +{{improvement}}% load distribution",
    "upgrade_ceiling_bolts": "Use {{suggested}} instead of {{current}} at ceiling (+{{improvement}}% pull-out resistance)",
    "increase_bolt_diameter": "Increase bolt diameter from {{current}}mm to {{suggested}}mm (+{{improvement}}% shear capacity)",
    "increase_bolt_count": "Add bolts per beam ({{current}} → {{suggested}}) for +{{improvement}}% connection strength",
    "reduce_tilt_angle": "Reduce wall angle from {{current}}° to {{suggested}}° to decrease bending load by {{improvement}}%",
    "adjust_spacing": "Adjust beam spacing to {{suggested}}mm for more even load distribution"
  },
  "units": {
    "metric": "mm / kg",
    "imperial": "in / lbs",
    "mm": "mm",
    "in": "in",
    "kg": "kg",
    "lbs": "lbs",
    "mpa": "MPa",
    "psi": "psi",
    "degrees": "°"
  },
  "views": {
    "structural": "Structural",
    "realistic": "Realistic",
    "front": "Front",
    "side": "Side",
    "top": "Top",
    "isometric": "3D",
    "reset": "Reset"
  },
  "locations": {
    "ceiling": "ceiling",
    "kickboard": "kickboard"
  }
}
```

- [ ] **Step 2: Create Greek translations**

Create `src/i18n/el.json`:

```json
{
  "app": {
    "title": "Προσομοίωση Ασφάλειας MoonBoard"
  },
  "presets": {
    "label": "Προεπιλεγμένη Διαμόρφωση",
    "mini40": "Mini MoonBoard 40°",
    "standard40": "Standard MoonBoard 40°",
    "standard25": "Standard MoonBoard 25°",
    "custom": "Προσαρμοσμένο"
  },
  "sidebar": {
    "beams": "Δοκοί",
    "beamCount": "Αριθμός Δοκών",
    "beamWidth": "Πλάτος Δοκού",
    "beamHeight": "Ύψος Δοκού",
    "beamSpacing": "Απόσταση Δοκών",
    "geometry": "Γεωμετρία",
    "ceilingHeight": "Ύψος Οροφής",
    "wallTiltAngle": "Γωνία Κλίσης",
    "kickboardHeight": "Ύψος Σοβατεπί",
    "wallWidth": "Πλάτος Τοίχου",
    "material": "Υλικό",
    "connections": "Συνδέσεις",
    "ceilingMount": "Στήριξη Οροφής",
    "ceilingMountCount": "Βίδες ανά Δοκό",
    "ceilingMountDiameter": "Διάμετρος Βίδας",
    "kickboardMount": "Στήριξη Σοβατεπί",
    "load": "Φορτίο",
    "climberWeight": "Βάρος Αναρριχητή",
    "dynamicMultiplier": "Δυναμικός Πολλαπλασιαστής"
  },
  "mountTypes": {
    "bolt": "Μπουλόνι",
    "lag_screw": "Βίδα Αγκύρωσης",
    "through_bolt": "Διαμπερές Μπουλόνι",
    "angle_bracket": "Γωνία Στήριξης"
  },
  "materials": {
    "softwood": "Μαλακό Ξύλο (Πεύκο/Ερυθρελάτη)",
    "hardwood": "Σκληρό Ξύλο (Δρυς)",
    "lvl": "LVL (Στρωματοποιημένος Καπλαμάς)",
    "plywood": "Κόντρα Πλακέ (Δομικό)",
    "steel_tube": "Χάλυβας (Δομικός Σωλήνας)",
    "steel_angle": "Χάλυβας (Γωνιακό Προφίλ)"
  },
  "results": {
    "title": "Αποτελέσματα Προσομοίωσης",
    "safetyScore": "Βαθμολογία Ασφάλειας",
    "safetyFactor": "Συντελεστής Ασφάλειας",
    "maxStress": "Μέγιστη Τάση",
    "allowableStress": "Επιτρεπόμενη Τάση",
    "maxDeflection": "Μέγιστη Βέλος Κάμψης",
    "failureModes": "Τρόποι Αστοχίας",
    "recommendations": "Συστάσεις",
    "status": {
      "safe": "Η κατασκευή είναι ασφαλής",
      "marginal": "Οριακή — εξετάστε βελτιώσεις",
      "unsafe": "Μη ασφαλής — απαιτούνται τροποποιήσεις"
    }
  },
  "failureModes": {
    "beam_bending": "Αστοχία κάμψης δοκού",
    "beam_shear": "Αστοχία διάτμησης δοκού",
    "excessive_deflection": "Υπερβολική παραμόρφωση",
    "bolt_pullout": "Εξόλκευση βίδας στο {{location}}",
    "bolt_shear": "Αστοχία διάτμησης βίδας στο {{location}}",
    "bearing_failure": "Αστοχία αντοχής σε σύνθλιψη στο {{location}}",
    "kickboard_buckling": "Λυγισμός σοβατεπί"
  },
  "recommendations": {
    "increase_beam_height": "Αυξήστε το ύψος δοκού από {{current}}mm σε {{suggested}}mm (+{{improvement}}% αντοχή κάμψης)",
    "increase_beam_count": "Προσθέστε δοκό ({{current}} → {{suggested}}) για +{{improvement}}% κατανομή φορτίου",
    "upgrade_ceiling_bolts": "Χρησιμοποιήστε {{suggested}} αντί {{current}} στην οροφή (+{{improvement}}% αντοχή εξόλκευσης)",
    "increase_bolt_diameter": "Αυξήστε τη διάμετρο βίδας από {{current}}mm σε {{suggested}}mm (+{{improvement}}% αντοχή διάτμησης)",
    "increase_bolt_count": "Προσθέστε βίδες ανά δοκό ({{current}} → {{suggested}}) για +{{improvement}}% αντοχή σύνδεσης",
    "reduce_tilt_angle": "Μειώστε τη γωνία τοίχου από {{current}}° σε {{suggested}}° για μείωση φορτίου κάμψης κατά {{improvement}}%",
    "adjust_spacing": "Ρυθμίστε την απόσταση δοκών σε {{suggested}}mm για πιο ομοιόμορφη κατανομή φορτίου"
  },
  "units": {
    "metric": "mm / kg",
    "imperial": "in / lbs",
    "mm": "mm",
    "in": "in",
    "kg": "kg",
    "lbs": "lbs",
    "mpa": "MPa",
    "psi": "psi",
    "degrees": "°"
  },
  "views": {
    "structural": "Δομικό",
    "realistic": "Ρεαλιστικό",
    "front": "Μπροστά",
    "side": "Πλάι",
    "top": "Πάνω",
    "isometric": "3D",
    "reset": "Επαναφορά"
  },
  "locations": {
    "ceiling": "οροφή",
    "kickboard": "σοβατεπί"
  }
}
```

- [ ] **Step 3: Create German translations**

Create `src/i18n/de.json`:

```json
{
  "app": {
    "title": "MoonBoard Sicherheitssimulation"
  },
  "presets": {
    "label": "Voreinstellung",
    "mini40": "Mini MoonBoard 40°",
    "standard40": "Standard MoonBoard 40°",
    "standard25": "Standard MoonBoard 25°",
    "custom": "Benutzerdefiniert"
  },
  "sidebar": {
    "beams": "Balken",
    "beamCount": "Anzahl der Balken",
    "beamWidth": "Balkenbreite",
    "beamHeight": "Balkenhöhe",
    "beamSpacing": "Balkenabstand",
    "geometry": "Geometrie",
    "ceilingHeight": "Deckenhöhe",
    "wallTiltAngle": "Wandneigung",
    "kickboardHeight": "Sockelleistenhöhe",
    "wallWidth": "Wandbreite",
    "material": "Material",
    "connections": "Verbindungen",
    "ceilingMount": "Deckenbefestigung",
    "ceilingMountCount": "Schrauben pro Balken",
    "ceilingMountDiameter": "Schraubendurchmesser",
    "kickboardMount": "Sockelbefestigung",
    "load": "Last",
    "climberWeight": "Kletterergewicht",
    "dynamicMultiplier": "Dynamischer Multiplikator"
  },
  "mountTypes": {
    "bolt": "Schraube",
    "lag_screw": "Ankerschraube",
    "through_bolt": "Durchgangsschraube",
    "angle_bracket": "Winkelkonsole"
  },
  "materials": {
    "softwood": "Weichholz (Kiefer/Fichte)",
    "hardwood": "Hartholz (Eiche)",
    "lvl": "LVL (Furnierschichtholz)",
    "plywood": "Sperrholz (Konstruktion)",
    "steel_tube": "Stahl (Konstruktionsrohr)",
    "steel_angle": "Stahl (Winkelstahl)"
  },
  "results": {
    "title": "Simulationsergebnisse",
    "safetyScore": "Sicherheitsbewertung",
    "safetyFactor": "Sicherheitsfaktor",
    "maxStress": "Maximale Spannung",
    "allowableStress": "Zulässige Spannung",
    "maxDeflection": "Maximale Durchbiegung",
    "failureModes": "Versagensmodi",
    "recommendations": "Empfehlungen",
    "status": {
      "safe": "Konstruktion ist sicher",
      "marginal": "Grenzwertig — Verbesserungen prüfen",
      "unsafe": "Unsicher — Änderungen erforderlich"
    }
  },
  "failureModes": {
    "beam_bending": "Biegeversagen des Balkens",
    "beam_shear": "Schubversagen des Balkens",
    "excessive_deflection": "Übermäßige Durchbiegung",
    "bolt_pullout": "Schraubenauszug an der {{location}}",
    "bolt_shear": "Schraubenscherversagen an der {{location}}",
    "bearing_failure": "Lochleibungsversagen an der {{location}}",
    "kickboard_buckling": "Sockelknicken"
  },
  "recommendations": {
    "increase_beam_height": "Balkenhöhe von {{current}}mm auf {{suggested}}mm erhöhen (+{{improvement}}% Biegefestigkeit)",
    "increase_beam_count": "Balken hinzufügen ({{current}} → {{suggested}}) für +{{improvement}}% Lastverteilung",
    "upgrade_ceiling_bolts": "{{suggested}} statt {{current}} an der Decke verwenden (+{{improvement}}% Auszugswiderstand)",
    "increase_bolt_diameter": "Schraubendurchmesser von {{current}}mm auf {{suggested}}mm erhöhen (+{{improvement}}% Scherfestigkeit)",
    "increase_bolt_count": "Schrauben pro Balken erhöhen ({{current}} → {{suggested}}) für +{{improvement}}% Verbindungsfestigkeit",
    "reduce_tilt_angle": "Wandwinkel von {{current}}° auf {{suggested}}° reduzieren, um Biegelast um {{improvement}}% zu senken",
    "adjust_spacing": "Balkenabstand auf {{suggested}}mm anpassen für gleichmäßigere Lastverteilung"
  },
  "units": {
    "metric": "mm / kg",
    "imperial": "in / lbs",
    "mm": "mm",
    "in": "in",
    "kg": "kg",
    "lbs": "lbs",
    "mpa": "MPa",
    "psi": "psi",
    "degrees": "°"
  },
  "views": {
    "structural": "Struktur",
    "realistic": "Realistisch",
    "front": "Vorne",
    "side": "Seite",
    "top": "Oben",
    "isometric": "3D",
    "reset": "Zurücksetzen"
  },
  "locations": {
    "ceiling": "Decke",
    "kickboard": "Sockelleiste"
  }
}
```

- [ ] **Step 4: Configure i18next**

Create `src/i18n/index.ts`:

```typescript
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import el from './el.json';
import de from './de.json';

i18n.use(initReactI18next).init({
  resources: {
    el: { translation: el },
    en: { translation: en },
    de: { translation: de },
  },
  lng: 'el', // Greek default
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false, // React already escapes
  },
});

export default i18n;
```

- [ ] **Step 5: Import i18n in main.tsx**

Add to the top of `src/main.tsx`:

```typescript
import './i18n';
```

- [ ] **Step 6: Verify i18n loads**

Update `src/App.tsx` temporarily to test:

```tsx
import { useTranslation } from 'react-i18next';

function App() {
  const { t } = useTranslation();
  return (
    <div className="h-screen bg-gray-900 text-white flex items-center justify-center">
      <h1 className="text-3xl font-bold">{t('app.title')}</h1>
    </div>
  );
}

export default App;
```

Expected: Browser shows "Προσομοίωση Ασφάλειας MoonBoard" (Greek default).

- [ ] **Step 7: Commit**

```bash
git add src/i18n/ src/main.tsx src/App.tsx
git commit -m "feat: add i18n setup with Greek, English, German translations"
```

---

### Task 4: Unit Conversion Utility

**Files:**
- Create: `src/utils/unit-conversion.ts`, `src/utils/__tests__/unit-conversion.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/utils/__tests__/unit-conversion.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import {
  mmToInches,
  inchesToMm,
  kgToLbs,
  lbsToKg,
  mpaToPs,
  psiToMpa,
  nToLbf,
  lbfToN,
  convertLength,
  convertWeight,
  convertStress,
  formatValue,
} from '../unit-conversion';

describe('unit-conversion', () => {
  describe('length conversions', () => {
    it('converts mm to inches', () => {
      expect(mmToInches(25.4)).toBeCloseTo(1.0, 4);
    });

    it('converts inches to mm', () => {
      expect(inchesToMm(1.0)).toBeCloseTo(25.4, 4);
    });

    it('round-trips mm → inches → mm', () => {
      expect(inchesToMm(mmToInches(95))).toBeCloseTo(95, 4);
    });
  });

  describe('weight conversions', () => {
    it('converts kg to lbs', () => {
      expect(kgToLbs(1.0)).toBeCloseTo(2.20462, 3);
    });

    it('converts lbs to kg', () => {
      expect(lbsToKg(2.20462)).toBeCloseTo(1.0, 3);
    });
  });

  describe('stress conversions', () => {
    it('converts MPa to psi', () => {
      expect(mpaToPs(1.0)).toBeCloseTo(145.038, 0);
    });

    it('converts psi to MPa', () => {
      expect(psiToMpa(145.038)).toBeCloseTo(1.0, 3);
    });
  });

  describe('force conversions', () => {
    it('converts N to lbf', () => {
      expect(nToLbf(4.44822)).toBeCloseTo(1.0, 3);
    });

    it('converts lbf to N', () => {
      expect(lbfToN(1.0)).toBeCloseTo(4.44822, 3);
    });
  });

  describe('generic converters', () => {
    it('convertLength passes through for metric', () => {
      expect(convertLength(100, 'metric')).toBe(100);
    });

    it('convertLength converts for imperial', () => {
      expect(convertLength(25.4, 'imperial')).toBeCloseTo(1.0, 4);
    });

    it('convertWeight passes through for metric', () => {
      expect(convertWeight(80, 'metric')).toBe(80);
    });

    it('convertWeight converts for imperial', () => {
      expect(convertWeight(1, 'imperial')).toBeCloseTo(2.20462, 3);
    });
  });

  describe('formatValue', () => {
    it('formats length in metric', () => {
      expect(formatValue(95, 'length', 'metric')).toBe('95.0 mm');
    });

    it('formats length in imperial', () => {
      expect(formatValue(25.4, 'length', 'imperial')).toBe('1.0 in');
    });

    it('formats weight in metric', () => {
      expect(formatValue(80, 'weight', 'metric')).toBe('80.0 kg');
    });

    it('formats stress in metric', () => {
      expect(formatValue(10, 'stress', 'metric')).toBe('10.0 MPa');
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/utils/__tests__/unit-conversion.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement unit conversion**

Create `src/utils/unit-conversion.ts`:

```typescript
import type { UnitSystem } from '@/simulation/types';

// --- Primitive converters ---

const MM_PER_INCH = 25.4;
const KG_PER_LB = 0.453592;
const MPA_PER_PSI = 0.00689476;
const N_PER_LBF = 4.44822;

export const mmToInches = (mm: number): number => mm / MM_PER_INCH;
export const inchesToMm = (inches: number): number => inches * MM_PER_INCH;

export const kgToLbs = (kg: number): number => kg / KG_PER_LB;
export const lbsToKg = (lbs: number): number => lbs * KG_PER_LB;

export const mpaToPs = (mpa: number): number => mpa / MPA_PER_PSI;
export const psiToMpa = (psi: number): number => psi * MPA_PER_PSI;

export const nToLbf = (n: number): number => n / N_PER_LBF;
export const lbfToN = (lbf: number): number => lbf * N_PER_LBF;

// --- Generic converters (metric value in, display value out) ---

export const convertLength = (mm: number, system: UnitSystem): number =>
  system === 'metric' ? mm : mmToInches(mm);

export const convertWeight = (kg: number, system: UnitSystem): number =>
  system === 'metric' ? kg : kgToLbs(kg);

export const convertStress = (mpa: number, system: UnitSystem): number =>
  system === 'metric' ? mpa : mpaToPs(mpa);

export const convertForce = (n: number, system: UnitSystem): number =>
  system === 'metric' ? n : nToLbf(n);

// --- Reverse converters (display value in, metric value out) ---

export const inputToMetricLength = (value: number, system: UnitSystem): number =>
  system === 'metric' ? value : inchesToMm(value);

export const inputToMetricWeight = (value: number, system: UnitSystem): number =>
  system === 'metric' ? value : lbsToKg(value);

// --- Formatting ---

type ValueType = 'length' | 'weight' | 'stress' | 'force' | 'angle';

const UNITS: Record<ValueType, Record<UnitSystem, string>> = {
  length: { metric: 'mm', imperial: 'in' },
  weight: { metric: 'kg', imperial: 'lbs' },
  stress: { metric: 'MPa', imperial: 'psi' },
  force: { metric: 'N', imperial: 'lbf' },
  angle: { metric: '°', imperial: '°' },
};

const CONVERTERS: Record<ValueType, (v: number, s: UnitSystem) => number> = {
  length: convertLength,
  weight: convertWeight,
  stress: convertStress,
  force: convertForce,
  angle: (v) => v, // Degrees are universal
};

export const formatValue = (
  metricValue: number,
  type: ValueType,
  system: UnitSystem,
  decimals: number = 1,
): string => {
  const converted = CONVERTERS[type](metricValue, system);
  return `${converted.toFixed(decimals)} ${UNITS[type][system]}`;
};
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/utils/__tests__/unit-conversion.test.ts
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/utils/
git commit -m "feat: add unit conversion utilities with metric/imperial support"
```

---

### Task 5: Materials Database

**Files:**
- Create: `src/simulation/materials.ts`, `src/simulation/__tests__/materials.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/simulation/__tests__/materials.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { MATERIALS, getMaterialById, getDefaultMaterial } from '../materials';

describe('materials', () => {
  it('contains 6 materials', () => {
    expect(MATERIALS).toHaveLength(6);
  });

  it('all materials have positive values', () => {
    for (const mat of MATERIALS) {
      expect(mat.elasticModulus).toBeGreaterThan(0);
      expect(mat.allowableBendingStress).toBeGreaterThan(0);
      expect(mat.allowableShearStress).toBeGreaterThan(0);
      expect(mat.density).toBeGreaterThan(0);
      expect(mat.boltBearingStrength).toBeGreaterThan(0);
    }
  });

  it('wood materials have lagScrewShearStrength > 0', () => {
    const woods = MATERIALS.filter((m) => m.type === 'wood');
    expect(woods.length).toBe(4);
    for (const mat of woods) {
      expect(mat.lagScrewShearStrength).toBeGreaterThan(0);
    }
  });

  it('steel materials have lagScrewShearStrength = 0', () => {
    const steels = MATERIALS.filter((m) => m.type === 'steel');
    expect(steels.length).toBe(2);
    for (const mat of steels) {
      expect(mat.lagScrewShearStrength).toBe(0);
    }
  });

  it('getMaterialById returns correct material', () => {
    const mat = getMaterialById('softwood');
    expect(mat.elasticModulus).toBe(11000);
  });

  it('getMaterialById throws for unknown id', () => {
    expect(() => getMaterialById('unobtainium')).toThrow();
  });

  it('getDefaultMaterial returns softwood', () => {
    expect(getDefaultMaterial().id).toBe('softwood');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/simulation/__tests__/materials.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement materials database**

Create `src/simulation/materials.ts`:

```typescript
import type { MaterialProperties } from './types';

export const MATERIALS: MaterialProperties[] = [
  {
    id: 'softwood',
    nameKey: 'materials.softwood',
    elasticModulus: 11000,
    allowableBendingStress: 10,
    allowableShearStress: 1.5,
    density: 450,
    type: 'wood',
    lagScrewShearStrength: 3.5, // MPa, conservative for softwood
    boltBearingStrength: 12, // MPa per Eurocode 5
  },
  {
    id: 'hardwood',
    nameKey: 'materials.hardwood',
    elasticModulus: 12500,
    allowableBendingStress: 14,
    allowableShearStress: 2.5,
    density: 700,
    type: 'wood',
    lagScrewShearStrength: 5.5,
    boltBearingStrength: 18,
  },
  {
    id: 'lvl',
    nameKey: 'materials.lvl',
    elasticModulus: 14000,
    allowableBendingStress: 20,
    allowableShearStress: 3.0,
    density: 580,
    type: 'wood',
    lagScrewShearStrength: 4.5,
    boltBearingStrength: 16,
  },
  {
    id: 'plywood',
    nameKey: 'materials.plywood',
    elasticModulus: 10000,
    allowableBendingStress: 8,
    allowableShearStress: 2.0,
    density: 550,
    type: 'wood',
    lagScrewShearStrength: 3.0,
    boltBearingStrength: 10,
  },
  {
    id: 'steel_tube',
    nameKey: 'materials.steel_tube',
    elasticModulus: 200000,
    allowableBendingStress: 250,
    allowableShearStress: 145,
    density: 7850,
    type: 'steel',
    lagScrewShearStrength: 0, // Not applicable for steel
    boltBearingStrength: 400, // MPa per Eurocode 3
  },
  {
    id: 'steel_angle',
    nameKey: 'materials.steel_angle',
    elasticModulus: 200000,
    allowableBendingStress: 250,
    allowableShearStress: 145,
    density: 7850,
    type: 'steel',
    lagScrewShearStrength: 0,
    boltBearingStrength: 400,
  },
];

export function getMaterialById(id: string): MaterialProperties {
  const material = MATERIALS.find((m) => m.id === id);
  if (!material) {
    throw new Error(`Unknown material: ${id}`);
  }
  return material;
}

export function getDefaultMaterial(): MaterialProperties {
  return getMaterialById('softwood');
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/simulation/__tests__/materials.test.ts
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/simulation/materials.ts src/simulation/__tests__/materials.test.ts
git commit -m "feat: add material database with 6 materials (4 wood + 2 steel)"
```

---

### Task 6: Zustand Stores

**Files:**
- Create: `src/store/parameters.ts`, `src/store/simulation.ts`

- [ ] **Step 1: Create parameters store**

Create `src/store/parameters.ts`:

```typescript
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SimulationInput, UnitSystem, MoonBoardPreset, CeilingMountType, KickboardMountType } from '@/simulation/types';
import { PRESETS } from '@/simulation/types';
import { getDefaultMaterial } from '@/simulation/materials';

interface ParametersState {
  input: SimulationInput;
  activePreset: string; // preset id or 'custom'
  unitSystem: UnitSystem;
  language: string;

  setParameter: <K extends keyof SimulationInput>(key: K, value: SimulationInput[K]) => void;
  applyPreset: (presetId: string) => void;
  setUnitSystem: (system: UnitSystem) => void;
  setLanguage: (lang: string) => void;
}

const defaultMaterial = getDefaultMaterial();
const defaultPreset = PRESETS[0]; // Mini MoonBoard 40°

const defaultInput: SimulationInput = {
  beamCount: defaultPreset.beamCount,
  beamWidth: defaultPreset.beamWidth,
  beamHeight: defaultPreset.beamHeight,
  beamSpacing: defaultPreset.beamSpacing,
  ceilingHeight: defaultPreset.ceilingHeight,
  wallTiltAngle: defaultPreset.wallTiltAngle,
  kickboardHeight: defaultPreset.kickboardHeight,
  wallWidth: defaultPreset.wallWidth,
  wallHeight: defaultPreset.ceilingHeight - defaultPreset.kickboardHeight,
  material: defaultMaterial,
  ceilingMountType: 'lag_screw',
  ceilingMountCount: 2,
  ceilingMountDiameter: 10,
  kickboardMountType: 'angle_bracket',
  climberWeight: 80,
  dynamicMultiplier: 1.5,
};

export const useParametersStore = create<ParametersState>()(
  persist(
    (set) => ({
      input: defaultInput,
      activePreset: 'mini-40',
      unitSystem: 'metric',
      language: 'el',

      setParameter: (key, value) =>
        set((state) => ({
          input: {
            ...state.input,
            [key]: value,
            // Recalculate wallHeight when dependencies change
            ...(key === 'ceilingHeight' || key === 'kickboardHeight'
              ? {
                  wallHeight:
                    (key === 'ceilingHeight' ? (value as number) : state.input.ceilingHeight) -
                    (key === 'kickboardHeight' ? (value as number) : state.input.kickboardHeight),
                }
              : {}),
          },
          activePreset: 'custom',
        })),

      applyPreset: (presetId) => {
        const preset = PRESETS.find((p) => p.id === presetId);
        if (!preset) return;
        set((state) => ({
          input: {
            ...state.input,
            beamCount: preset.beamCount,
            beamWidth: preset.beamWidth,
            beamHeight: preset.beamHeight,
            beamSpacing: preset.beamSpacing,
            ceilingHeight: preset.ceilingHeight,
            wallTiltAngle: preset.wallTiltAngle,
            kickboardHeight: preset.kickboardHeight,
            wallWidth: preset.wallWidth,
            wallHeight: preset.ceilingHeight - preset.kickboardHeight,
          },
          activePreset: presetId,
        }));
      },

      setUnitSystem: (system) => set({ unitSystem: system }),
      setLanguage: (lang) => set({ language: lang }),
    }),
    {
      name: 'moonboard-params',
      partialize: (state) => ({
        input: state.input,
        activePreset: state.activePreset,
        unitSystem: state.unitSystem,
        language: state.language,
      }),
    },
  ),
);
```

- [ ] **Step 2: Create simulation store**

Create `src/store/simulation.ts`:

```typescript
import { create } from 'zustand';
import type { SimulationResult, WorkerRequest, WorkerResponse } from '@/simulation/types';

interface SimulationState {
  result: SimulationResult | null;
  isRunning: boolean;
  error: string | null;

  setResult: (result: SimulationResult) => void;
  setRunning: (running: boolean) => void;
  setError: (error: string | null) => void;
}

export const useSimulationStore = create<SimulationState>()((set) => ({
  result: null,
  isRunning: false,
  error: null,

  setResult: (result) => set({ result, isRunning: false, error: null }),
  setRunning: (isRunning) => set({ isRunning }),
  setError: (error) => set({ error, isRunning: false }),
}));

// --- Worker Bridge ---

let worker: Worker | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

export function initWorker(): void {
  if (worker) return;

  worker = new Worker(new URL('@/simulation/worker.ts', import.meta.url), {
    type: 'module',
  });

  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const data = event.data;
    if (data.type === 'result') {
      useSimulationStore.getState().setResult(data.result);
    } else if (data.type === 'error') {
      useSimulationStore.getState().setError(data.message);
    }
  };

  worker.onerror = (event) => {
    useSimulationStore.getState().setError(event.message);
  };
}

export function requestSimulation(): void {
  if (!worker) return;

  if (debounceTimer) clearTimeout(debounceTimer);

  debounceTimer = setTimeout(() => {
    const { input } = useParametersStoreRef();
    useSimulationStore.getState().setRunning(true);

    const message: WorkerRequest = { type: 'simulate', input };
    worker!.postMessage(message);
  }, 150);
}

// Lazy import to avoid circular dependency
function useParametersStoreRef() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useParametersStore } = require('./parameters');
  return useParametersStore.getState();
}
```

- [ ] **Step 3: Commit**

```bash
git add src/store/
git commit -m "feat: add Zustand stores for parameters and simulation results with persistence"
```

---

### Task 7: Beam Analysis Module

**Files:**
- Create: `src/simulation/beam-analysis.ts`, `src/simulation/__tests__/beam-analysis.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/simulation/__tests__/beam-analysis.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import {
  calculateMomentOfInertia,
  calculateBendingStress,
  calculateShearStress,
  calculateDeflection,
  analyzeBeam,
} from '../beam-analysis';
import { getDefaultMaterial } from '../materials';
import type { SimulationInput } from '../types';

describe('beam-analysis', () => {
  describe('calculateMomentOfInertia', () => {
    it('calculates I for 45x95mm beam', () => {
      // I = b*h^3/12 = 45 * 95^3 / 12 = 3,214,218.75 mm^4
      const I = calculateMomentOfInertia(45, 95);
      expect(I).toBeCloseTo(3214218.75, 0);
    });

    it('calculates I for 45x120mm beam', () => {
      const I = calculateMomentOfInertia(45, 120);
      expect(I).toBeCloseTo(6480000, 0);
    });
  });

  describe('calculateBendingStress', () => {
    it('calculates bending stress at ceiling for 40° tilt', () => {
      // P=800N, L=2000mm, theta=40°, b=45, h=95
      // M = P * L * cos(40°) = 800 * 2000 * 0.766 = 1,225,600 N·mm
      // y = h/2 = 47.5
      // I = 3,214,218.75
      // σ = M * y / I = 1,225,600 * 47.5 / 3,214,218.75 ≈ 18.12 MPa
      const I = calculateMomentOfInertia(45, 95);
      const sigma = calculateBendingStress(800, 2000, 40, I, 95);
      expect(sigma).toBeCloseTo(18.12, 0);
    });
  });

  describe('calculateShearStress', () => {
    it('calculates max shear stress for rectangular section', () => {
      // τ = 3*V/(2*A) where V = P*cos(θ)
      // P=800N, theta=40°, A=45*95=4275 mm²
      // V = 800 * cos(40°) = 612.8 N
      // τ = 3*612.8 / (2*4275) = 0.215 MPa
      const tau = calculateShearStress(800, 40, 45, 95);
      expect(tau).toBeCloseTo(0.215, 2);
    });
  });

  describe('calculateDeflection', () => {
    it('calculates tip deflection for cantilever', () => {
      // δ = P*L³*cos(θ)/(3*E*I)
      // P=800, L=2000, theta=40°, E=11000, I=3214218.75
      // δ = 800*2000³*cos(40°) / (3*11000*3214218.75)
      // δ = 800*8e9*0.766 / (3*11000*3214218.75)
      // δ = 4.9024e12 / 1.060693e11 ≈ 46.22 mm
      const I = calculateMomentOfInertia(45, 95);
      const delta = calculateDeflection(800, 2000, 40, 11000, I);
      expect(delta).toBeCloseTo(46.22, 0);
    });
  });

  describe('analyzeBeam', () => {
    const defaultInput: SimulationInput = {
      beamCount: 4,
      beamWidth: 45,
      beamHeight: 95,
      beamSpacing: 813,
      ceilingHeight: 2020,
      wallTiltAngle: 40,
      kickboardHeight: 150,
      wallWidth: 2440,
      wallHeight: 1870,
      material: getDefaultMaterial(),
      ceilingMountType: 'lag_screw',
      ceilingMountCount: 2,
      ceilingMountDiameter: 10,
      kickboardMountType: 'angle_bracket',
      climberWeight: 80,
      dynamicMultiplier: 1.5,
    };

    it('returns a BeamResult for each beam', () => {
      const result = analyzeBeam(defaultInput, 0, 800);
      expect(result.beamIndex).toBe(0);
      expect(result.maxBendingStress).toBeGreaterThan(0);
      expect(result.maxShearStress).toBeGreaterThan(0);
      expect(result.maxDeflection).toBeGreaterThan(0);
    });

    it('has stress profile with multiple points', () => {
      const result = analyzeBeam(defaultInput, 0, 800);
      expect(result.stressProfile.length).toBeGreaterThanOrEqual(10);
      // Stress should be highest near ceiling (position 0)
      const first = result.stressProfile[0];
      const last = result.stressProfile[result.stressProfile.length - 1];
      expect(first.bendingStress).toBeGreaterThan(last.bendingStress);
    });

    it('calculates safety factors against material allowables', () => {
      const result = analyzeBeam(defaultInput, 0, 800);
      expect(result.safetyFactorBending).toBe(
        defaultInput.material.allowableBendingStress / result.maxBendingStress,
      );
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/simulation/__tests__/beam-analysis.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement beam analysis**

Create `src/simulation/beam-analysis.ts`:

```typescript
import type { SimulationInput, BeamResult, StressPoint } from './types';

const DEG_TO_RAD = Math.PI / 180;
const STRESS_SAMPLE_COUNT = 20;

/**
 * Moment of inertia for rectangular cross-section.
 * I = b * h³ / 12
 */
export function calculateMomentOfInertia(b: number, h: number): number {
  return (b * Math.pow(h, 3)) / 12;
}

/**
 * Maximum bending stress at the fixed end (ceiling) of a cantilever beam.
 * σ = M * y / I, where M = P * L * cos(θ), y = h/2
 */
export function calculateBendingStress(
  P: number, // Applied force (N)
  L: number, // Beam length (mm)
  thetaDeg: number, // Tilt angle (degrees)
  I: number, // Moment of inertia (mm⁴)
  h: number, // Beam height (mm)
): number {
  const theta = thetaDeg * DEG_TO_RAD;
  const M = P * L * Math.cos(theta);
  const y = h / 2;
  return (M * y) / I;
}

/**
 * Maximum shear stress for rectangular cross-section.
 * τ = 3V / (2A), where V = P * cos(θ)
 */
export function calculateShearStress(
  P: number,
  thetaDeg: number,
  b: number,
  h: number,
): number {
  const theta = thetaDeg * DEG_TO_RAD;
  const V = P * Math.cos(theta);
  const A = b * h;
  return (3 * V) / (2 * A);
}

/**
 * Tip deflection of a cantilever beam under point load.
 * δ = P * L³ * cos(θ) / (3 * E * I)
 */
export function calculateDeflection(
  P: number,
  L: number,
  thetaDeg: number,
  E: number,
  I: number,
): number {
  const theta = thetaDeg * DEG_TO_RAD;
  return (P * Math.pow(L, 3) * Math.cos(theta)) / (3 * E * I);
}

/**
 * Full beam analysis. Models beam as cantilever fixed at ceiling.
 * L = wallHeight (distance from ceiling mount to kickboard).
 */
export function analyzeBeam(
  input: SimulationInput,
  beamIndex: number,
  loadPerBeam: number, // N
): BeamResult {
  const { beamWidth: b, beamHeight: h, wallTiltAngle, material } = input;
  const L = input.wallHeight; // Beam effective length
  const I = calculateMomentOfInertia(b, h);

  const maxBendingStress = calculateBendingStress(loadPerBeam, L, wallTiltAngle, I, h);
  const maxShearStress = calculateShearStress(loadPerBeam, wallTiltAngle, b, h);
  const maxDeflection = calculateDeflection(loadPerBeam, L, wallTiltAngle, material.elasticModulus, I);

  // Deflection limit: L/180
  const deflectionLimit = L / 180;

  const safetyFactorBending = material.allowableBendingStress / maxBendingStress;
  const safetyFactorShear = material.allowableShearStress / maxShearStress;
  const safetyFactorDeflection = deflectionLimit / maxDeflection;

  // Generate stress profile along beam length
  const stressProfile: StressPoint[] = [];
  for (let i = 0; i < STRESS_SAMPLE_COUNT; i++) {
    const position = i / (STRESS_SAMPLE_COUNT - 1); // 0.0 = ceiling, 1.0 = tip
    const distFromCeiling = position * L;
    const remainingLength = L - distFromCeiling;

    // Bending stress varies linearly — max at ceiling, zero at tip
    const M_at_point = loadPerBeam * remainingLength * Math.cos(wallTiltAngle * DEG_TO_RAD);
    const bendingStress = (M_at_point * (h / 2)) / I;

    // Shear stress is constant along the beam for a point load at the tip
    const V = loadPerBeam * Math.cos(wallTiltAngle * DEG_TO_RAD);
    const shearStress = (3 * V) / (2 * b * h);

    stressProfile.push({ position, bendingStress, shearStress });
  }

  return {
    beamIndex,
    maxBendingStress,
    maxShearStress,
    maxDeflection,
    safetyFactorBending,
    safetyFactorShear,
    safetyFactorDeflection,
    stressProfile,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/simulation/__tests__/beam-analysis.test.ts
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/simulation/beam-analysis.ts src/simulation/__tests__/beam-analysis.test.ts
git commit -m "feat: implement Euler-Bernoulli beam analysis with stress profiling"
```

---

### Task 8: Connection Analysis Module

**Files:**
- Create: `src/simulation/connection-analysis.ts`, `src/simulation/__tests__/connection-analysis.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/simulation/__tests__/connection-analysis.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import {
  calculateBoltShearCapacity,
  calculateLagScrewPullout,
  calculateBearingCapacity,
  analyzeCeilingConnection,
  analyzeKickboardConnection,
} from '../connection-analysis';
import { getDefaultMaterial } from '../materials';
import type { SimulationInput } from '../types';

describe('connection-analysis', () => {
  describe('calculateBoltShearCapacity', () => {
    it('calculates shear capacity of M10 bolt in softwood', () => {
      // A_bolt = π * (10/2)² = 78.54 mm²
      // τ_allow for grade 4.6 bolt ≈ 160 MPa (conservative)
      // Capacity = A_bolt * τ_allow = 78.54 * 160 = 12,566 N
      const capacity = calculateBoltShearCapacity(10);
      expect(capacity).toBeCloseTo(12566, -1);
    });
  });

  describe('calculateLagScrewPullout', () => {
    it('calculates pullout resistance for 10mm lag screw in softwood', () => {
      // F = π * d * L_embed * τ_wood
      // d=10mm, L_embed=80mm (typical), τ_wood=3.5 MPa
      // F = π * 10 * 80 * 3.5 = 8796 N
      const pullout = calculateLagScrewPullout(10, 80, 3.5);
      expect(pullout).toBeCloseTo(8796, -1);
    });
  });

  describe('calculateBearingCapacity', () => {
    it('calculates bearing capacity', () => {
      // σ_bearing_allow * d * t
      // For M10 in 45mm softwood: 12 * 10 * 45 = 5400 N
      const capacity = calculateBearingCapacity(10, 45, 12);
      expect(capacity).toBe(5400);
    });
  });

  const defaultInput: SimulationInput = {
    beamCount: 4,
    beamWidth: 45,
    beamHeight: 95,
    beamSpacing: 813,
    ceilingHeight: 2020,
    wallTiltAngle: 40,
    kickboardHeight: 150,
    wallWidth: 2440,
    wallHeight: 1870,
    material: getDefaultMaterial(),
    ceilingMountType: 'lag_screw',
    ceilingMountCount: 2,
    ceilingMountDiameter: 10,
    kickboardMountType: 'angle_bracket',
    climberWeight: 80,
    dynamicMultiplier: 1.5,
  };

  describe('analyzeCeilingConnection', () => {
    it('returns a ConnectionResult with safety factors', () => {
      const totalLoad = 80 * 9.81 * 1.5; // 1177.2 N
      const result = analyzeCeilingConnection(defaultInput, totalLoad);
      expect(result.location).toBe('ceiling');
      expect(result.overallSafetyFactor).toBeGreaterThan(0);
      expect(result.safetyFactorShear).toBeGreaterThan(0);
      expect(result.safetyFactorPullout).toBeGreaterThan(0);
    });

    it('through-bolt has higher safety than lag screw for same diameter', () => {
      const totalLoad = 80 * 9.81 * 1.5;
      const lagResult = analyzeCeilingConnection(defaultInput, totalLoad);
      const throughInput = { ...defaultInput, ceilingMountType: 'through_bolt' as const };
      const throughResult = analyzeCeilingConnection(throughInput, totalLoad);
      expect(throughResult.overallSafetyFactor).toBeGreaterThan(lagResult.overallSafetyFactor);
    });
  });

  describe('analyzeKickboardConnection', () => {
    it('returns a ConnectionResult for kickboard', () => {
      const totalLoad = 80 * 9.81 * 1.5;
      const result = analyzeKickboardConnection(defaultInput, totalLoad);
      expect(result.location).toBe('kickboard');
      expect(result.overallSafetyFactor).toBeGreaterThan(0);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/simulation/__tests__/connection-analysis.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement connection analysis**

Create `src/simulation/connection-analysis.ts`:

```typescript
import type { SimulationInput, ConnectionResult } from './types';

const DEG_TO_RAD = Math.PI / 180;
const BOLT_SHEAR_STRENGTH = 160; // MPa, grade 4.6 bolt (conservative)
const THROUGH_BOLT_PULLOUT_MULTIPLIER = 3.0; // Through-bolts have much higher pullout resistance
const DEFAULT_LAG_EMBED_DEPTH = 80; // mm, typical embedment
const ANGLE_BRACKET_CAPACITY = 15000; // N, typical steel angle bracket rated capacity

/**
 * Single bolt shear capacity.
 * F = A_bolt * τ_bolt_allow
 */
export function calculateBoltShearCapacity(diameterMm: number): number {
  const area = Math.PI * Math.pow(diameterMm / 2, 2);
  return area * BOLT_SHEAR_STRENGTH;
}

/**
 * Lag screw withdrawal (pull-out) resistance.
 * F = π * d * L_embed * τ_wood
 */
export function calculateLagScrewPullout(
  diameterMm: number,
  embedDepthMm: number,
  woodShearStrength: number, // MPa
): number {
  return Math.PI * diameterMm * embedDepthMm * woodShearStrength;
}

/**
 * Bearing capacity of bolt against wood.
 * F = σ_bearing * d * t
 */
export function calculateBearingCapacity(
  diameterMm: number,
  memberThickness: number, // mm
  bearingStrength: number, // MPa
): number {
  return bearingStrength * diameterMm * memberThickness;
}

/**
 * Analyze ceiling connection.
 * The ceiling connection resists both shear (from weight component parallel to ceiling)
 * and pull-out (from weight component perpendicular to ceiling).
 */
export function analyzeCeilingConnection(
  input: SimulationInput,
  totalLoad: number, // N, total dynamic load
): ConnectionResult {
  const { ceilingMountType, ceilingMountCount, ceilingMountDiameter, beamCount, material } = input;
  const theta = input.wallTiltAngle * DEG_TO_RAD;

  // Total bolts across all beams
  const totalBolts = ceilingMountCount * beamCount;

  // Force components at the ceiling
  const shearForce = totalLoad * Math.sin(theta); // Parallel to ceiling
  const pulloutForce = totalLoad * Math.cos(theta); // Perpendicular (pulling away from ceiling)

  // Shear check
  const actualShearPerBolt = shearForce / totalBolts;
  const allowableShearPerBolt = calculateBoltShearCapacity(ceilingMountDiameter);
  const safetyFactorShear = allowableShearPerBolt / actualShearPerBolt;

  // Pull-out check
  const actualPulloutPerBolt = pulloutForce / totalBolts;
  let allowablePulloutPerBolt: number;

  if (ceilingMountType === 'through_bolt') {
    // Through-bolt: limited by bearing, not pull-out
    allowablePulloutPerBolt = calculateBearingCapacity(
      ceilingMountDiameter,
      material.type === 'wood' ? input.beamHeight : input.beamWidth,
      material.boltBearingStrength,
    ) * THROUGH_BOLT_PULLOUT_MULTIPLIER;
  } else if (ceilingMountType === 'lag_screw') {
    allowablePulloutPerBolt = calculateLagScrewPullout(
      ceilingMountDiameter,
      DEFAULT_LAG_EMBED_DEPTH,
      material.lagScrewShearStrength,
    );
  } else {
    // Regular bolt — treat as lag screw with reduced capacity
    allowablePulloutPerBolt = calculateLagScrewPullout(
      ceilingMountDiameter,
      DEFAULT_LAG_EMBED_DEPTH * 0.7,
      material.lagScrewShearStrength,
    );
  }

  const safetyFactorPullout = allowablePulloutPerBolt / actualPulloutPerBolt;

  // Bearing check
  const actualBearing = pulloutForce / (totalBolts * ceilingMountDiameter * input.beamWidth);
  const allowableBearing = material.boltBearingStrength;
  const safetyFactorBearing = allowableBearing / actualBearing;

  const overallSafetyFactor = Math.min(safetyFactorShear, safetyFactorPullout, safetyFactorBearing);

  return {
    location: 'ceiling',
    mountType: ceilingMountType,
    actualShearPerBolt,
    allowableShearPerBolt,
    safetyFactorShear,
    actualPullout: actualPulloutPerBolt,
    allowablePullout: allowablePulloutPerBolt,
    safetyFactorPullout,
    actualBearing,
    allowableBearing,
    safetyFactorBearing,
    overallSafetyFactor,
  };
}

/**
 * Analyze kickboard connection.
 * Kickboard connection primarily resists the horizontal reaction force at the base.
 */
export function analyzeKickboardConnection(
  input: SimulationInput,
  totalLoad: number,
): ConnectionResult {
  const { kickboardMountType, beamCount, material } = input;
  const theta = input.wallTiltAngle * DEG_TO_RAD;

  // The kickboard resists the horizontal component of the load
  const horizontalForce = totalLoad * Math.sin(theta);
  const boltsPerBeam = 2; // Assumed 2 fasteners per beam at kickboard
  const totalBolts = boltsPerBeam * beamCount;
  const boltDiameter = 8; // mm, typical kickboard fastener

  const actualShearPerBolt = horizontalForce / totalBolts;

  let allowableShearPerBolt: number;
  let actualPullout = 0;
  let allowablePullout = 0;
  let safetyFactorPullout = Infinity;

  if (kickboardMountType === 'angle_bracket') {
    allowableShearPerBolt = ANGLE_BRACKET_CAPACITY / boltsPerBeam;
    // Angle brackets don't have pull-out concern
    safetyFactorPullout = 10; // Effectively infinite
    allowablePullout = ANGLE_BRACKET_CAPACITY;
  } else {
    allowableShearPerBolt = calculateBoltShearCapacity(boltDiameter);
    actualPullout = totalLoad * Math.cos(theta) * 0.3 / totalBolts; // Reduced vertical component at base
    if (kickboardMountType === 'lag_screw') {
      allowablePullout = calculateLagScrewPullout(boltDiameter, 60, material.lagScrewShearStrength);
    } else {
      allowablePullout = calculateLagScrewPullout(boltDiameter, 60 * 0.7, material.lagScrewShearStrength);
    }
    safetyFactorPullout = actualPullout > 0 ? allowablePullout / actualPullout : 10;
  }

  const safetyFactorShear = allowableShearPerBolt / actualShearPerBolt;

  const actualBearing = horizontalForce / (totalBolts * boltDiameter * input.beamWidth);
  const allowableBearing = material.boltBearingStrength;
  const safetyFactorBearing = allowableBearing / actualBearing;

  const overallSafetyFactor = Math.min(safetyFactorShear, safetyFactorPullout, safetyFactorBearing);

  return {
    location: 'kickboard',
    mountType: kickboardMountType,
    actualShearPerBolt,
    allowableShearPerBolt,
    safetyFactorShear,
    actualPullout,
    allowablePullout,
    safetyFactorPullout,
    actualBearing,
    allowableBearing,
    safetyFactorBearing,
    overallSafetyFactor,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/simulation/__tests__/connection-analysis.test.ts
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/simulation/connection-analysis.ts src/simulation/__tests__/connection-analysis.test.ts
git commit -m "feat: implement connection analysis for ceiling and kickboard mounts"
```

---

### Task 9: Dynamic Loads Module

**Files:**
- Create: `src/simulation/dynamic-loads.ts`, `src/simulation/__tests__/dynamic-loads.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/simulation/__tests__/dynamic-loads.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import {
  calculateStaticLoad,
  applyDynamicMultiplier,
  distributeLoad,
} from '../dynamic-loads';

describe('dynamic-loads', () => {
  describe('calculateStaticLoad', () => {
    it('converts kg to Newtons', () => {
      expect(calculateStaticLoad(80)).toBeCloseTo(784.8, 1);
    });

    it('returns 0 for 0 kg', () => {
      expect(calculateStaticLoad(0)).toBe(0);
    });
  });

  describe('applyDynamicMultiplier', () => {
    it('multiplies static load by factor', () => {
      expect(applyDynamicMultiplier(784.8, 1.5)).toBeCloseTo(1177.2, 1);
    });

    it('returns same load for multiplier of 1.0', () => {
      expect(applyDynamicMultiplier(784.8, 1.0)).toBeCloseTo(784.8, 1);
    });
  });

  describe('distributeLoad', () => {
    it('distributes load evenly across beams', () => {
      const result = distributeLoad(1200, 4);
      expect(result.perBeam).toBeCloseTo(300, 1);
      expect(result.worstCaseSingleBeam).toBe(1200);
    });

    it('worst case equals total load', () => {
      const result = distributeLoad(1000, 3);
      expect(result.worstCaseSingleBeam).toBe(1000);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/simulation/__tests__/dynamic-loads.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement dynamic loads**

Create `src/simulation/dynamic-loads.ts`:

```typescript
const GRAVITY = 9.81; // m/s²

/**
 * Convert climber mass to static weight force.
 */
export function calculateStaticLoad(massKg: number): number {
  return massKg * GRAVITY;
}

/**
 * Apply dynamic amplification factor.
 */
export function applyDynamicMultiplier(staticLoad: number, multiplier: number): number {
  return staticLoad * multiplier;
}

/**
 * Distribute total load across beams.
 * Returns both the evenly distributed per-beam load and the worst-case
 * scenario where the full load is on a single beam.
 */
export function distributeLoad(
  totalLoad: number,
  beamCount: number,
): { perBeam: number; worstCaseSingleBeam: number } {
  return {
    perBeam: totalLoad / beamCount,
    worstCaseSingleBeam: totalLoad,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/simulation/__tests__/dynamic-loads.test.ts
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/simulation/dynamic-loads.ts src/simulation/__tests__/dynamic-loads.test.ts
git commit -m "feat: implement dynamic load distribution module"
```

---

### Task 10: Safety Factors, Failure Modes & Recommendations

**Files:**
- Create: `src/simulation/safety-factors.ts`, `src/simulation/recommendations.ts`, `src/simulation/__tests__/safety-factors.test.ts`, `src/simulation/__tests__/recommendations.test.ts`

- [ ] **Step 1: Write safety factor tests**

Create `src/simulation/__tests__/safety-factors.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import {
  identifyFailureModes,
  calculateSafetyScore,
  calculateOverallSafetyFactor,
} from '../safety-factors';
import type { BeamResult, ConnectionResult } from '../types';

describe('safety-factors', () => {
  const mockBeamResult: BeamResult = {
    beamIndex: 0,
    maxBendingStress: 5,
    maxShearStress: 0.5,
    maxDeflection: 3,
    safetyFactorBending: 2.0,
    safetyFactorShear: 3.0,
    safetyFactorDeflection: 3.5,
    stressProfile: [],
  };

  const mockCeiling: ConnectionResult = {
    location: 'ceiling',
    mountType: 'lag_screw',
    actualShearPerBolt: 100,
    allowableShearPerBolt: 500,
    safetyFactorShear: 5.0,
    actualPullout: 200,
    allowablePullout: 400,
    safetyFactorPullout: 2.0,
    actualBearing: 1,
    allowableBearing: 12,
    safetyFactorBearing: 12.0,
    overallSafetyFactor: 2.0,
  };

  const mockKickboard: ConnectionResult = {
    location: 'kickboard',
    mountType: 'angle_bracket',
    actualShearPerBolt: 50,
    allowableShearPerBolt: 7500,
    safetyFactorShear: 150,
    actualPullout: 0,
    allowablePullout: 15000,
    safetyFactorPullout: 10,
    actualBearing: 0.5,
    allowableBearing: 12,
    safetyFactorBearing: 24,
    overallSafetyFactor: 10,
  };

  describe('calculateOverallSafetyFactor', () => {
    it('returns the minimum SF across all checks', () => {
      const sf = calculateOverallSafetyFactor([mockBeamResult], mockCeiling, mockKickboard);
      expect(sf).toBe(2.0); // min of beam bending (2.0) and ceiling pullout (2.0)
    });
  });

  describe('identifyFailureModes', () => {
    it('returns failure modes sorted by safety factor ascending', () => {
      const modes = identifyFailureModes([mockBeamResult], mockCeiling, mockKickboard);
      expect(modes.length).toBeGreaterThan(0);
      // First mode should have the lowest SF
      for (let i = 1; i < modes.length; i++) {
        expect(modes[i].safetyFactor).toBeGreaterThanOrEqual(modes[i - 1].safetyFactor);
      }
    });

    it('assigns correct severity based on SF', () => {
      const modes = identifyFailureModes([mockBeamResult], mockCeiling, mockKickboard);
      for (const mode of modes) {
        if (mode.safetyFactor < 1.5) expect(mode.severity).toBe('critical');
        else if (mode.safetyFactor < 2.0) expect(mode.severity).toBe('marginal');
        else expect(mode.severity).toBe('safe');
      }
    });
  });

  describe('calculateSafetyScore', () => {
    it('returns 0-24 for SF < 1.0', () => {
      expect(calculateSafetyScore(0.5)).toBeLessThanOrEqual(24);
      expect(calculateSafetyScore(0.5)).toBeGreaterThanOrEqual(0);
    });

    it('returns 90-100 for SF >= 3.0', () => {
      expect(calculateSafetyScore(3.0)).toBeGreaterThanOrEqual(90);
      expect(calculateSafetyScore(5.0)).toBeLessThanOrEqual(100);
    });

    it('returns 70-89 for SF 2.0-3.0', () => {
      expect(calculateSafetyScore(2.5)).toBeGreaterThanOrEqual(70);
      expect(calculateSafetyScore(2.5)).toBeLessThanOrEqual(89);
    });

    it('returns 50-69 for SF 1.5-2.0', () => {
      expect(calculateSafetyScore(1.75)).toBeGreaterThanOrEqual(50);
      expect(calculateSafetyScore(1.75)).toBeLessThanOrEqual(69);
    });

    it('returns 25-49 for SF 1.0-1.5', () => {
      expect(calculateSafetyScore(1.25)).toBeGreaterThanOrEqual(25);
      expect(calculateSafetyScore(1.25)).toBeLessThanOrEqual(49);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/simulation/__tests__/safety-factors.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement safety factors**

Create `src/simulation/safety-factors.ts`:

```typescript
import type { BeamResult, ConnectionResult, FailureMode, FailureModeType, SafetyStatus } from './types';

function severity(sf: number): 'safe' | 'marginal' | 'critical' {
  if (sf < 1.5) return 'critical';
  if (sf < 2.0) return 'marginal';
  return 'safe';
}

/**
 * Calculate the overall (minimum) safety factor across all checks.
 */
export function calculateOverallSafetyFactor(
  beamResults: BeamResult[],
  ceiling: ConnectionResult,
  kickboard: ConnectionResult,
): number {
  const factors: number[] = [];

  for (const beam of beamResults) {
    factors.push(beam.safetyFactorBending, beam.safetyFactorShear, beam.safetyFactorDeflection);
  }
  factors.push(ceiling.safetyFactorShear, ceiling.safetyFactorPullout, ceiling.safetyFactorBearing);
  factors.push(kickboard.safetyFactorShear, kickboard.safetyFactorPullout, kickboard.safetyFactorBearing);

  return Math.min(...factors);
}

/**
 * Identify and rank all failure modes by proximity to failure.
 */
export function identifyFailureModes(
  beamResults: BeamResult[],
  ceiling: ConnectionResult,
  kickboard: ConnectionResult,
): FailureMode[] {
  const modes: FailureMode[] = [];

  for (const beam of beamResults) {
    modes.push({
      type: 'beam_bending',
      descriptionKey: 'failureModes.beam_bending',
      safetyFactor: beam.safetyFactorBending,
      severity: severity(beam.safetyFactorBending),
      beamIndex: beam.beamIndex,
    });
    modes.push({
      type: 'beam_shear',
      descriptionKey: 'failureModes.beam_shear',
      safetyFactor: beam.safetyFactorShear,
      severity: severity(beam.safetyFactorShear),
      beamIndex: beam.beamIndex,
    });
    modes.push({
      type: 'excessive_deflection',
      descriptionKey: 'failureModes.excessive_deflection',
      safetyFactor: beam.safetyFactorDeflection,
      severity: severity(beam.safetyFactorDeflection),
      beamIndex: beam.beamIndex,
    });
  }

  modes.push({
    type: 'bolt_shear',
    descriptionKey: 'failureModes.bolt_shear',
    safetyFactor: ceiling.safetyFactorShear,
    severity: severity(ceiling.safetyFactorShear),
    location: 'ceiling',
  });
  modes.push({
    type: 'bolt_pullout',
    descriptionKey: 'failureModes.bolt_pullout',
    safetyFactor: ceiling.safetyFactorPullout,
    severity: severity(ceiling.safetyFactorPullout),
    location: 'ceiling',
  });
  modes.push({
    type: 'bearing_failure',
    descriptionKey: 'failureModes.bearing_failure',
    safetyFactor: ceiling.safetyFactorBearing,
    severity: severity(ceiling.safetyFactorBearing),
    location: 'ceiling',
  });

  modes.push({
    type: 'bolt_shear',
    descriptionKey: 'failureModes.bolt_shear',
    safetyFactor: kickboard.safetyFactorShear,
    severity: severity(kickboard.safetyFactorShear),
    location: 'kickboard',
  });

  // Sort by safety factor ascending (most critical first)
  modes.sort((a, b) => a.safetyFactor - b.safetyFactor);

  return modes;
}

/**
 * Map overall safety factor to a 0-100 safety score.
 */
export function calculateSafetyScore(overallSF: number): number {
  if (overallSF >= 3.0) {
    // 90-100
    return Math.min(100, 90 + (overallSF - 3.0) * 5);
  } else if (overallSF >= 2.0) {
    // 70-89
    return 70 + ((overallSF - 2.0) / 1.0) * 19;
  } else if (overallSF >= 1.5) {
    // 50-69
    return 50 + ((overallSF - 1.5) / 0.5) * 19;
  } else if (overallSF >= 1.0) {
    // 25-49
    return 25 + ((overallSF - 1.0) / 0.5) * 24;
  } else {
    // 0-24
    return Math.max(0, overallSF * 24);
  }
}

/**
 * Map safety factor to status label.
 */
export function safetyStatus(sf: number): SafetyStatus {
  if (sf >= 2.0) return 'safe';
  if (sf >= 1.5) return 'marginal';
  return 'unsafe';
}
```

- [ ] **Step 4: Run safety factor tests**

```bash
npx vitest run src/simulation/__tests__/safety-factors.test.ts
```

Expected: All tests PASS.

- [ ] **Step 5: Write recommendations tests**

Create `src/simulation/__tests__/recommendations.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { generateRecommendations } from '../recommendations';
import { getDefaultMaterial } from '../materials';
import type { SimulationInput, SimulationResult, BeamResult, ConnectionResult } from '../types';

describe('recommendations', () => {
  const input: SimulationInput = {
    beamCount: 4,
    beamWidth: 45,
    beamHeight: 95,
    beamSpacing: 813,
    ceilingHeight: 2020,
    wallTiltAngle: 40,
    kickboardHeight: 150,
    wallWidth: 2440,
    wallHeight: 1870,
    material: getDefaultMaterial(),
    ceilingMountType: 'lag_screw',
    ceilingMountCount: 2,
    ceilingMountDiameter: 10,
    kickboardMountType: 'angle_bracket',
    climberWeight: 80,
    dynamicMultiplier: 1.5,
  };

  it('suggests increasing beam height when bending is the weakest link', () => {
    const weakBeam: BeamResult = {
      beamIndex: 0,
      maxBendingStress: 8,
      maxShearStress: 0.3,
      maxDeflection: 5,
      safetyFactorBending: 1.25, // Weakest
      safetyFactorShear: 5.0,
      safetyFactorDeflection: 2.0,
      stressProfile: [],
    };

    const result = generateRecommendations(input, [weakBeam]);
    const beamRec = result.find((r) => r.messageKey === 'recommendations.increase_beam_height');
    expect(beamRec).toBeDefined();
    expect(beamRec!.priority).toBe(1);
  });

  it('suggests upgrading ceiling bolts when pullout is weak', () => {
    const beam: BeamResult = {
      beamIndex: 0,
      maxBendingStress: 3,
      maxShearStress: 0.2,
      maxDeflection: 2,
      safetyFactorBending: 3.3,
      safetyFactorShear: 7.5,
      safetyFactorDeflection: 5.0,
      stressProfile: [],
    };

    const result = generateRecommendations(input, [beam], {
      ceiling: {
        location: 'ceiling',
        mountType: 'lag_screw',
        actualShearPerBolt: 100,
        allowableShearPerBolt: 500,
        safetyFactorShear: 5.0,
        actualPullout: 300,
        allowablePullout: 450,
        safetyFactorPullout: 1.5, // Weakest
        actualBearing: 1,
        allowableBearing: 12,
        safetyFactorBearing: 12,
        overallSafetyFactor: 1.5,
      },
      kickboard: {
        location: 'kickboard',
        mountType: 'angle_bracket',
        actualShearPerBolt: 50,
        allowableShearPerBolt: 7500,
        safetyFactorShear: 150,
        actualPullout: 0,
        allowablePullout: 15000,
        safetyFactorPullout: 10,
        actualBearing: 0.5,
        allowableBearing: 12,
        safetyFactorBearing: 24,
        overallSafetyFactor: 10,
      },
    });

    const boltRec = result.find((r) => r.messageKey === 'recommendations.upgrade_ceiling_bolts');
    expect(boltRec).toBeDefined();
  });

  it('returns recommendations sorted by priority', () => {
    const beam: BeamResult = {
      beamIndex: 0,
      maxBendingStress: 8,
      maxShearStress: 0.3,
      maxDeflection: 5,
      safetyFactorBending: 1.25,
      safetyFactorShear: 5.0,
      safetyFactorDeflection: 2.0,
      stressProfile: [],
    };

    const result = generateRecommendations(input, [beam]);
    for (let i = 1; i < result.length; i++) {
      expect(result[i].priority).toBeGreaterThanOrEqual(result[i - 1].priority);
    }
  });
});
```

- [ ] **Step 6: Implement recommendations**

Create `src/simulation/recommendations.ts`:

```typescript
import type { SimulationInput, BeamResult, ConnectionResult, Recommendation } from './types';

interface ConnectionResults {
  ceiling: ConnectionResult;
  kickboard: ConnectionResult;
}

/**
 * Generate actionable recommendations based on the weakest links.
 */
export function generateRecommendations(
  input: SimulationInput,
  beamResults: BeamResult[],
  connections?: ConnectionResults,
): Recommendation[] {
  const recs: Recommendation[] = [];

  // Find weakest beam factors
  const minBending = Math.min(...beamResults.map((b) => b.safetyFactorBending));
  const minShear = Math.min(...beamResults.map((b) => b.safetyFactorShear));
  const minDeflection = Math.min(...beamResults.map((b) => b.safetyFactorDeflection));

  // Beam bending recommendations
  if (minBending < 2.5) {
    const suggestedHeight = Math.ceil(input.beamHeight * Math.sqrt(2.5 / minBending));
    const improvement = Math.round(((suggestedHeight / input.beamHeight) ** 2 - 1) * 100);
    recs.push({
      messageKey: 'recommendations.increase_beam_height',
      params: { current: input.beamHeight, suggested: suggestedHeight, improvement },
      impactPercent: improvement,
      priority: minBending < 1.5 ? 1 : 2,
    });
  }

  // Beam count recommendations
  if (minBending < 2.5 || minDeflection < 2.5) {
    const suggestedCount = Math.min(8, input.beamCount + 1);
    if (suggestedCount > input.beamCount) {
      const improvement = Math.round(((suggestedCount / input.beamCount) - 1) * 100);
      recs.push({
        messageKey: 'recommendations.increase_beam_count',
        params: { current: input.beamCount, suggested: suggestedCount, improvement },
        impactPercent: improvement,
        priority: 2,
      });
    }
  }

  // Connection recommendations
  if (connections) {
    const ceilingSF = connections.ceiling.overallSafetyFactor;

    if (ceilingSF < 2.5 && input.ceilingMountType !== 'through_bolt') {
      recs.push({
        messageKey: 'recommendations.upgrade_ceiling_bolts',
        params: {
          current: input.ceilingMountType,
          suggested: 'through_bolt',
          improvement: 80,
        },
        impactPercent: 80,
        priority: ceilingSF < 1.5 ? 1 : 2,
      });
    }

    if (ceilingSF < 2.5) {
      const suggestedDiameter = Math.ceil(input.ceilingMountDiameter * 1.5);
      const improvement = Math.round(((suggestedDiameter / input.ceilingMountDiameter) ** 2 - 1) * 100);
      recs.push({
        messageKey: 'recommendations.increase_bolt_diameter',
        params: { current: input.ceilingMountDiameter, suggested: suggestedDiameter, improvement },
        impactPercent: improvement,
        priority: 3,
      });
    }

    if (connections.ceiling.safetyFactorPullout < 2.5 || connections.ceiling.safetyFactorShear < 2.5) {
      const suggestedCount = input.ceilingMountCount + 1;
      const improvement = Math.round(((suggestedCount / input.ceilingMountCount) - 1) * 100);
      recs.push({
        messageKey: 'recommendations.increase_bolt_count',
        params: { current: input.ceilingMountCount, suggested: suggestedCount, improvement },
        impactPercent: improvement,
        priority: 2,
      });
    }
  }

  // Angle recommendation
  if (minBending < 2.0 && input.wallTiltAngle > 25) {
    const improvement = Math.round((1 - Math.cos(25 * Math.PI / 180) / Math.cos(input.wallTiltAngle * Math.PI / 180)) * 100);
    recs.push({
      messageKey: 'recommendations.reduce_tilt_angle',
      params: { current: input.wallTiltAngle, suggested: 25, improvement: Math.abs(improvement) },
      impactPercent: Math.abs(improvement),
      priority: 3,
    });
  }

  // Sort by priority, then by impact
  recs.sort((a, b) => a.priority - b.priority || b.impactPercent - a.impactPercent);

  return recs;
}
```

- [ ] **Step 7: Run all tests**

```bash
npx vitest run src/simulation/__tests__/safety-factors.test.ts src/simulation/__tests__/recommendations.test.ts
```

Expected: All tests PASS.

- [ ] **Step 8: Commit**

```bash
git add src/simulation/safety-factors.ts src/simulation/recommendations.ts src/simulation/__tests__/safety-factors.test.ts src/simulation/__tests__/recommendations.test.ts
git commit -m "feat: implement safety factor calculation, failure mode ranking, and recommendations engine"
```

---

### Task 11: Web Worker Integration

**Files:**
- Create: `src/simulation/worker.ts`

- [ ] **Step 1: Implement the Web Worker**

Create `src/simulation/worker.ts`:

```typescript
import type { WorkerRequest, WorkerResponse, SimulationInput, SimulationResult, StressMap } from './types';
import { calculateStaticLoad, applyDynamicMultiplier, distributeLoad } from './dynamic-loads';
import { analyzeBeam } from './beam-analysis';
import { analyzeCeilingConnection, analyzeKickboardConnection } from './connection-analysis';
import { calculateOverallSafetyFactor, identifyFailureModes, calculateSafetyScore, safetyStatus } from './safety-factors';
import { generateRecommendations } from './recommendations';

function runSimulation(input: SimulationInput): SimulationResult {
  // Step 1: Load Distribution
  const staticLoad = calculateStaticLoad(input.climberWeight);
  const dynamicLoad = applyDynamicMultiplier(staticLoad, input.dynamicMultiplier);
  const { perBeam } = distributeLoad(dynamicLoad, input.beamCount);

  // Step 2: Beam Analysis (per beam — worst case uses full load on single beam)
  const beamResults = [];
  for (let i = 0; i < input.beamCount; i++) {
    beamResults.push(analyzeBeam(input, i, perBeam));
  }

  // Step 3: Connection Analysis
  const ceiling = analyzeCeilingConnection(input, dynamicLoad);
  const kickboard = analyzeKickboardConnection(input, dynamicLoad);

  // Step 4: Safety Factors
  const overallSafetyFactor = calculateOverallSafetyFactor(beamResults, ceiling, kickboard);
  const safetyScore = calculateSafetyScore(overallSafetyFactor);
  const status = safetyStatus(overallSafetyFactor);

  // Step 5: Failure Modes
  const failureModes = identifyFailureModes(beamResults, ceiling, kickboard);

  // Step 6: Recommendations
  const recommendations = generateRecommendations(input, beamResults, { ceiling, kickboard });

  // Build stress map for 3D overlay
  const stressDistribution: StressMap = {
    beams: beamResults.map((br) => ({
      beamIndex: br.beamIndex,
      normalizedStresses: br.stressProfile.map((sp) =>
        Math.min(1.0, sp.bendingStress / input.material.allowableBendingStress),
      ),
    })),
    ceilingConnections: beamResults.map(() =>
      Math.min(1.0, 1.0 / ceiling.overallSafetyFactor),
    ),
    kickboardConnections: beamResults.map(() =>
      Math.min(1.0, 1.0 / kickboard.overallSafetyFactor),
    ),
  };

  return {
    overallSafetyFactor,
    safetyScore,
    status,
    beamResults,
    connectionResults: { ceiling, kickboard },
    failureModes,
    recommendations,
    stressDistribution,
  };
}

// Worker message handler
self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { type, input } = event.data;

  if (type === 'simulate') {
    try {
      const result = runSimulation(input);
      const response: WorkerResponse = { type: 'result', result };
      self.postMessage(response);
    } catch (error) {
      const response: WorkerResponse = {
        type: 'error',
        message: error instanceof Error ? error.message : 'Unknown simulation error',
      };
      self.postMessage(response);
    }
  }
};
```

- [ ] **Step 2: Verify worker loads in Vite**

Start the dev server and open the browser console. The worker should load without errors when the app initializes (we'll wire this up fully in Task 14, but verify the file compiles):

```bash
npx tsc --noEmit
```

Expected: No TypeScript errors.

- [ ] **Step 3: Commit**

```bash
git add src/simulation/worker.ts
git commit -m "feat: implement Web Worker entry point orchestrating 6-step simulation pipeline"
```

---

### Task 12: UI Components

**Files:**
- Create: `src/ui/Sidebar.tsx`, `src/ui/ResultsPanel.tsx`, `src/ui/PresetSelector.tsx`, `src/ui/LanguageToggle.tsx`, `src/ui/UnitToggle.tsx`

- [ ] **Step 1: Create PresetSelector**

Create `src/ui/PresetSelector.tsx`:

```tsx
import { useTranslation } from 'react-i18next';
import { useParametersStore } from '@/store/parameters';
import { PRESETS } from '@/simulation/types';

export function PresetSelector() {
  const { t } = useTranslation();
  const activePreset = useParametersStore((s) => s.activePreset);
  const applyPreset = useParametersStore((s) => s.applyPreset);

  return (
    <div className="space-y-2">
      <label className="text-xs uppercase tracking-wider text-gray-400">
        {t('presets.label')}
      </label>
      <div className="flex flex-wrap gap-1">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            onClick={() => applyPreset(preset.id)}
            className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
              activePreset === preset.id
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            {t(preset.nameKey)}
          </button>
        ))}
        <button
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
            activePreset === 'custom'
              ? 'bg-indigo-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
          disabled
        >
          {t('presets.custom')}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create LanguageToggle**

Create `src/ui/LanguageToggle.tsx`:

```tsx
import { useTranslation } from 'react-i18next';
import { useParametersStore } from '@/store/parameters';

const LANGUAGES = [
  { code: 'el', label: 'EL' },
  { code: 'en', label: 'EN' },
  { code: 'de', label: 'DE' },
];

export function LanguageToggle() {
  const { i18n } = useTranslation();
  const setLanguage = useParametersStore((s) => s.setLanguage);
  const language = useParametersStore((s) => s.language);

  const handleChange = (lang: string) => {
    i18n.changeLanguage(lang);
    setLanguage(lang);
  };

  return (
    <div className="flex gap-1">
      {LANGUAGES.map((lang) => (
        <button
          key={lang.code}
          onClick={() => handleChange(lang.code)}
          className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
            language === lang.code
              ? 'bg-indigo-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          {lang.label}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create UnitToggle**

Create `src/ui/UnitToggle.tsx`:

```tsx
import { useTranslation } from 'react-i18next';
import { useParametersStore } from '@/store/parameters';
import type { UnitSystem } from '@/simulation/types';

export function UnitToggle() {
  const { t } = useTranslation();
  const unitSystem = useParametersStore((s) => s.unitSystem);
  const setUnitSystem = useParametersStore((s) => s.setUnitSystem);

  const options: { value: UnitSystem; label: string }[] = [
    { value: 'metric', label: t('units.metric') },
    { value: 'imperial', label: t('units.imperial') },
  ];

  return (
    <div className="flex gap-1">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => setUnitSystem(opt.value)}
          className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
            unitSystem === opt.value
              ? 'bg-indigo-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Create Sidebar**

Create `src/ui/Sidebar.tsx`:

```tsx
import { useTranslation } from 'react-i18next';
import { useParametersStore } from '@/store/parameters';
import { MATERIALS } from '@/simulation/materials';
import { convertLength, convertWeight, inputToMetricLength, inputToMetricWeight } from '@/utils/unit-conversion';
import { PresetSelector } from './PresetSelector';
import { LanguageToggle } from './LanguageToggle';
import { UnitToggle } from './UnitToggle';
import type { CeilingMountType, KickboardMountType } from '@/simulation/types';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 border-b border-gray-700 pb-3">
      <h3 className="text-xs uppercase tracking-wider text-gray-400 font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function SliderInput({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-gray-400">{label}</span>
        <span className="text-gray-200">{value.toFixed(1)} {unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 rounded-lg appearance-none bg-gray-600 accent-indigo-500"
      />
    </div>
  );
}

function NumberInput({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-gray-400 flex-shrink-0">{label}</span>
      <div className="flex items-center gap-1">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value.toFixed(1)}
          onChange={(e) => onChange(parseFloat(e.target.value) || min)}
          className="w-20 px-2 py-1 rounded bg-gray-700 text-gray-200 text-xs text-right border border-gray-600 focus:border-indigo-500 focus:outline-none"
        />
        <span className="text-xs text-gray-500 w-6">{unit}</span>
      </div>
    </div>
  );
}

export function Sidebar() {
  const { t } = useTranslation();
  const input = useParametersStore((s) => s.input);
  const unitSystem = useParametersStore((s) => s.unitSystem);
  const setParameter = useParametersStore((s) => s.setParameter);

  const lengthUnit = unitSystem === 'metric' ? t('units.mm') : t('units.in');
  const weightUnit = unitSystem === 'metric' ? t('units.kg') : t('units.lbs');

  const displayLength = (mm: number) => convertLength(mm, unitSystem);
  const toMetricLength = (display: number) => inputToMetricLength(display, unitSystem);
  const displayWeight = (kg: number) => convertWeight(kg, unitSystem);
  const toMetricWeight = (display: number) => inputToMetricWeight(display, unitSystem);

  return (
    <div className="h-full overflow-y-auto p-3 space-y-3 bg-gray-800">
      <PresetSelector />

      <Section title={t('sidebar.beams')}>
        <NumberInput
          label={t('sidebar.beamCount')}
          value={input.beamCount}
          min={2}
          max={8}
          step={1}
          unit=""
          onChange={(v) => setParameter('beamCount', Math.round(v))}
        />
        <NumberInput
          label={t('sidebar.beamWidth')}
          value={displayLength(input.beamWidth)}
          min={displayLength(30)}
          max={displayLength(200)}
          step={displayLength(5)}
          unit={lengthUnit}
          onChange={(v) => setParameter('beamWidth', toMetricLength(v))}
        />
        <NumberInput
          label={t('sidebar.beamHeight')}
          value={displayLength(input.beamHeight)}
          min={displayLength(50)}
          max={displayLength(300)}
          step={displayLength(5)}
          unit={lengthUnit}
          onChange={(v) => setParameter('beamHeight', toMetricLength(v))}
        />
        <NumberInput
          label={t('sidebar.beamSpacing')}
          value={displayLength(input.beamSpacing)}
          min={displayLength(200)}
          max={displayLength(1500)}
          step={displayLength(10)}
          unit={lengthUnit}
          onChange={(v) => setParameter('beamSpacing', toMetricLength(v))}
        />
      </Section>

      <Section title={t('sidebar.geometry')}>
        <NumberInput
          label={t('sidebar.ceilingHeight')}
          value={displayLength(input.ceilingHeight)}
          min={displayLength(1500)}
          max={displayLength(5000)}
          step={displayLength(10)}
          unit={lengthUnit}
          onChange={(v) => setParameter('ceilingHeight', toMetricLength(v))}
        />
        <SliderInput
          label={t('sidebar.wallTiltAngle')}
          value={input.wallTiltAngle}
          min={15}
          max={50}
          step={1}
          unit={t('units.degrees')}
          onChange={(v) => setParameter('wallTiltAngle', v)}
        />
        <NumberInput
          label={t('sidebar.kickboardHeight')}
          value={displayLength(input.kickboardHeight)}
          min={displayLength(0)}
          max={displayLength(500)}
          step={displayLength(10)}
          unit={lengthUnit}
          onChange={(v) => setParameter('kickboardHeight', toMetricLength(v))}
        />
        <NumberInput
          label={t('sidebar.wallWidth')}
          value={displayLength(input.wallWidth)}
          min={displayLength(1000)}
          max={displayLength(4000)}
          step={displayLength(10)}
          unit={lengthUnit}
          onChange={(v) => setParameter('wallWidth', toMetricLength(v))}
        />
      </Section>

      <Section title={t('sidebar.material')}>
        <select
          value={input.material.id}
          onChange={(e) => {
            const mat = MATERIALS.find((m) => m.id === e.target.value);
            if (mat) setParameter('material', mat);
          }}
          className="w-full px-2 py-1.5 rounded bg-gray-700 text-gray-200 text-xs border border-gray-600 focus:border-indigo-500 focus:outline-none"
        >
          {MATERIALS.map((mat) => (
            <option key={mat.id} value={mat.id}>
              {t(mat.nameKey)}
            </option>
          ))}
        </select>
      </Section>

      <Section title={t('sidebar.connections')}>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-gray-400">{t('sidebar.ceilingMount')}</span>
            <select
              value={input.ceilingMountType}
              onChange={(e) => setParameter('ceilingMountType', e.target.value as CeilingMountType)}
              className="px-2 py-1 rounded bg-gray-700 text-gray-200 text-xs border border-gray-600"
            >
              <option value="lag_screw">{t('mountTypes.lag_screw')}</option>
              <option value="bolt">{t('mountTypes.bolt')}</option>
              <option value="through_bolt">{t('mountTypes.through_bolt')}</option>
            </select>
          </div>
          <NumberInput
            label={t('sidebar.ceilingMountCount')}
            value={input.ceilingMountCount}
            min={1}
            max={6}
            step={1}
            unit=""
            onChange={(v) => setParameter('ceilingMountCount', Math.round(v))}
          />
          <NumberInput
            label={t('sidebar.ceilingMountDiameter')}
            value={displayLength(input.ceilingMountDiameter)}
            min={displayLength(6)}
            max={displayLength(20)}
            step={displayLength(1)}
            unit={lengthUnit}
            onChange={(v) => setParameter('ceilingMountDiameter', toMetricLength(v))}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-gray-400">{t('sidebar.kickboardMount')}</span>
            <select
              value={input.kickboardMountType}
              onChange={(e) => setParameter('kickboardMountType', e.target.value as KickboardMountType)}
              className="px-2 py-1 rounded bg-gray-700 text-gray-200 text-xs border border-gray-600"
            >
              <option value="angle_bracket">{t('mountTypes.angle_bracket')}</option>
              <option value="lag_screw">{t('mountTypes.lag_screw')}</option>
              <option value="bolt">{t('mountTypes.bolt')}</option>
            </select>
          </div>
        </div>
      </Section>

      <Section title={t('sidebar.load')}>
        <SliderInput
          label={t('sidebar.climberWeight')}
          value={displayWeight(input.climberWeight)}
          min={displayWeight(40)}
          max={displayWeight(150)}
          step={displayWeight(1)}
          unit={weightUnit}
          onChange={(v) => setParameter('climberWeight', toMetricWeight(v))}
        />
        <SliderInput
          label={t('sidebar.dynamicMultiplier')}
          value={input.dynamicMultiplier}
          min={1.0}
          max={3.0}
          step={0.1}
          unit="×"
          onChange={(v) => setParameter('dynamicMultiplier', v)}
        />
      </Section>

      <div className="flex justify-between items-center pt-2">
        <LanguageToggle />
        <UnitToggle />
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Create ResultsPanel**

Create `src/ui/ResultsPanel.tsx`:

```tsx
import { useTranslation } from 'react-i18next';
import { useSimulationStore } from '@/store/simulation';
import { useParametersStore } from '@/store/parameters';
import { formatValue } from '@/utils/unit-conversion';

function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation();
  const colors = {
    safe: 'bg-green-500/20 text-green-400 border-green-500/30',
    marginal: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    unsafe: 'bg-red-500/20 text-red-400 border-red-500/30',
  };

  return (
    <div className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${colors[status as keyof typeof colors] || colors.unsafe}`}>
      {t(`results.status.${status}`)}
    </div>
  );
}

function ScoreBar({ score }: { score: number }) {
  const color = score >= 70 ? 'bg-green-500' : score >= 50 ? 'bg-yellow-500' : score >= 25 ? 'bg-orange-500' : 'bg-red-500';

  return (
    <div className="w-full h-2 bg-gray-700 rounded-full overflow-hidden">
      <div className={`h-full rounded-full transition-all duration-300 ${color}`} style={{ width: `${score}%` }} />
    </div>
  );
}

export function ResultsPanel() {
  const { t } = useTranslation();
  const result = useSimulationStore((s) => s.result);
  const isRunning = useSimulationStore((s) => s.isRunning);
  const error = useSimulationStore((s) => s.error);
  const unitSystem = useParametersStore((s) => s.unitSystem);

  if (error) {
    return (
      <div className="h-full p-4 bg-gray-800 text-red-400 text-sm">
        Error: {error}
      </div>
    );
  }

  if (!result) {
    return (
      <div className="h-full p-4 bg-gray-800 flex items-center justify-center text-gray-500 text-sm">
        {isRunning ? 'Simulating...' : t('results.title')}
      </div>
    );
  }

  const worstBeam = result.beamResults.reduce((worst, b) =>
    Math.min(b.safetyFactorBending, b.safetyFactorShear) <
    Math.min(worst.safetyFactorBending, worst.safetyFactorShear)
      ? b
      : worst,
  );

  return (
    <div className="h-full overflow-y-auto p-3 bg-gray-800 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-200">{t('results.title')}</h2>
        {isRunning && <span className="text-xs text-indigo-400 animate-pulse">...</span>}
      </div>

      {/* Safety Score */}
      <div className="space-y-1">
        <div className="flex justify-between items-baseline">
          <span className="text-xs text-gray-400">{t('results.safetyScore')}</span>
          <span className="text-2xl font-bold text-white">{Math.round(result.safetyScore)}</span>
        </div>
        <ScoreBar score={result.safetyScore} />
        <StatusBadge status={result.status} />
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="space-y-0.5">
          <span className="text-gray-400">{t('results.safetyFactor')}</span>
          <div className="text-gray-200 font-medium">{result.overallSafetyFactor.toFixed(2)}×</div>
        </div>
        <div className="space-y-0.5">
          <span className="text-gray-400">{t('results.maxDeflection')}</span>
          <div className="text-gray-200 font-medium">
            {formatValue(worstBeam.maxDeflection, 'length', unitSystem)}
          </div>
        </div>
        <div className="space-y-0.5">
          <span className="text-gray-400">{t('results.maxStress')}</span>
          <div className="text-gray-200 font-medium">
            {formatValue(worstBeam.maxBendingStress, 'stress', unitSystem)}
          </div>
        </div>
        <div className="space-y-0.5">
          <span className="text-gray-400">{t('results.allowableStress')}</span>
          <div className="text-gray-200 font-medium">
            {formatValue(result.beamResults[0]?.maxBendingStress * result.beamResults[0]?.safetyFactorBending || 0, 'stress', unitSystem)}
          </div>
        </div>
      </div>

      {/* Failure Modes */}
      {result.failureModes.filter((f) => f.severity !== 'safe').length > 0 && (
        <div className="space-y-1">
          <h3 className="text-xs text-gray-400 uppercase">{t('results.failureModes')}</h3>
          {result.failureModes
            .filter((f) => f.severity !== 'safe')
            .slice(0, 5)
            .map((mode, i) => (
              <div
                key={i}
                className={`text-xs px-2 py-1 rounded ${
                  mode.severity === 'critical'
                    ? 'bg-red-500/10 text-red-400'
                    : 'bg-yellow-500/10 text-yellow-400'
                }`}
              >
                {t(mode.descriptionKey, { location: mode.location ? t(`locations.${mode.location}`) : '' })}
                <span className="ml-1 opacity-60">SF: {mode.safetyFactor.toFixed(1)}</span>
              </div>
            ))}
        </div>
      )}

      {/* Recommendations */}
      {result.recommendations.length > 0 && (
        <div className="space-y-1">
          <h3 className="text-xs text-gray-400 uppercase">{t('results.recommendations')}</h3>
          {result.recommendations.slice(0, 4).map((rec, i) => (
            <div key={i} className="text-xs px-2 py-1.5 rounded bg-indigo-500/10 text-indigo-300">
              {t(rec.messageKey, rec.params)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 6: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 7: Commit**

```bash
git add src/ui/
git commit -m "feat: add sidebar parameter controls, results panel, and toggle components"
```

---

### Task 13: 3D Structural Visualization

**Files:**
- Create: `src/3d/Scene.tsx`, `src/3d/StructuralView.tsx`, `src/3d/StressOverlay.tsx`, `src/3d/ViewControls.tsx`

- [ ] **Step 1: Create ViewControls**

Create `src/3d/ViewControls.tsx`:

```tsx
import { useThree } from '@react-three/fiber';
import { useTranslation } from 'react-i18next';
import { Html } from '@react-three/drei';
import { Vector3 } from 'three';

const CAMERA_POSITIONS: Record<string, [number, number, number]> = {
  front: [0, 1000, 3000],
  side: [3000, 1000, 0],
  top: [0, 4000, 0],
  isometric: [2000, 2000, 2000],
};

export function ViewControlsOverlay({ onViewChange }: { onViewChange: (view: string) => void }) {
  const { t } = useTranslation();
  const views = ['front', 'side', 'top', 'isometric'];

  return (
    <div className="absolute top-2 right-2 flex gap-1 z-10">
      {views.map((view) => (
        <button
          key={view}
          onClick={() => onViewChange(view)}
          className="px-2 py-1 rounded bg-gray-700/80 text-gray-300 text-xs hover:bg-gray-600/80 transition-colors backdrop-blur-sm"
        >
          {t(`views.${view}`)}
        </button>
      ))}
      <button
        onClick={() => onViewChange('isometric')}
        className="px-2 py-1 rounded bg-gray-700/80 text-gray-300 text-xs hover:bg-gray-600/80 transition-colors backdrop-blur-sm"
      >
        {t('views.reset')}
      </button>
    </div>
  );
}

export function useCameraPreset() {
  const { camera } = useThree();

  return (view: string) => {
    const pos = CAMERA_POSITIONS[view] || CAMERA_POSITIONS.isometric;
    camera.position.set(...pos);
    camera.lookAt(new Vector3(0, 1000, 0));
    camera.updateProjectionMatrix();
  };
}

export { CAMERA_POSITIONS };
```

- [ ] **Step 2: Create StructuralView**

Create `src/3d/StructuralView.tsx`:

```tsx
import { useMemo, useState } from 'react';
import { useParametersStore } from '@/store/parameters';
import { useSimulationStore } from '@/store/simulation';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

const DEG_TO_RAD = Math.PI / 180;

function stressColor(safetyFactor: number): string {
  if (safetyFactor >= 2.0) return '#4ade80'; // green
  if (safetyFactor >= 1.5) return '#fbbf24'; // yellow
  return '#ef4444'; // red
}

function Beam({
  index,
  position,
  length,
  width,
  height,
  tiltAngle,
  safetyFactor,
}: {
  index: number;
  position: [number, number, number];
  length: number;
  width: number;
  height: number;
  tiltAngle: number;
  safetyFactor: number;
}) {
  const [hovered, setHovered] = useState(false);
  const color = stressColor(safetyFactor);

  // Beam is a box rotated by the tilt angle, positioned along the wall
  const rotation: [number, number, number] = [0, 0, -(90 - tiltAngle) * DEG_TO_RAD];

  return (
    <group position={position}>
      <group rotation={rotation}>
        <mesh
          position={[0, length / 2, 0]}
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => setHovered(false)}
        >
          <boxGeometry args={[width, length, height]} />
          <meshStandardMaterial
            color={color}
            transparent
            opacity={hovered ? 1.0 : 0.8}
            wireframe={false}
          />
          {/* Wireframe overlay */}
          <lineSegments>
            <edgesGeometry args={[new THREE.BoxGeometry(width, length, height)]} />
            <lineBasicMaterial color="#ffffff" transparent opacity={0.3} />
          </lineSegments>
        </mesh>
      </group>
      {hovered && (
        <Html position={[0, length / 2, height]} center>
          <div className="bg-gray-900/90 text-white text-xs px-2 py-1 rounded shadow-lg whitespace-nowrap backdrop-blur-sm">
            Beam {index + 1} — SF: {safetyFactor.toFixed(2)}
          </div>
        </Html>
      )}
    </group>
  );
}

function Kickboard({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  return (
    <mesh position={[0, height / 2, 0]}>
      <boxGeometry args={[width, height, depth]} />
      <meshStandardMaterial color="#60a5fa" transparent opacity={0.6} />
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(width, height, depth)]} />
        <lineBasicMaterial color="#93c5fd" />
      </lineSegments>
    </mesh>
  );
}

function ConnectionPoint({
  position,
  safetyFactor,
}: {
  position: [number, number, number];
  safetyFactor: number;
}) {
  const color = stressColor(safetyFactor);

  return (
    <mesh position={position}>
      <sphereGeometry args={[15, 16, 16]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function Floor() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]}>
      <planeGeometry args={[5000, 5000]} />
      <meshStandardMaterial color="#1a1a2e" transparent opacity={0.5} />
    </mesh>
  );
}

function Ceiling({ height }: { height: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, height, 0]}>
      <planeGeometry args={[5000, 5000]} />
      <meshStandardMaterial color="#1a1a2e" transparent opacity={0.3} />
    </mesh>
  );
}

export function StructuralView() {
  const input = useParametersStore((s) => s.input);
  const result = useSimulationStore((s) => s.result);

  const beams = useMemo(() => {
    const beamPositions: { index: number; x: number; sf: number }[] = [];
    const totalWidth = (input.beamCount - 1) * input.beamSpacing;
    const startX = -totalWidth / 2;

    for (let i = 0; i < input.beamCount; i++) {
      const x = startX + i * input.beamSpacing;
      const sf = result?.beamResults[i]
        ? Math.min(
            result.beamResults[i].safetyFactorBending,
            result.beamResults[i].safetyFactorShear,
            result.beamResults[i].safetyFactorDeflection,
          )
        : 2.5; // Default safe before simulation runs
      beamPositions.push({ index: i, x, sf });
    }
    return beamPositions;
  }, [input.beamCount, input.beamSpacing, result]);

  const wallHeight = input.ceilingHeight - input.kickboardHeight;
  const ceilingSF = result?.connectionResults.ceiling.overallSafetyFactor ?? 2.5;
  const kickboardSF = result?.connectionResults.kickboard.overallSafetyFactor ?? 2.5;

  return (
    <group>
      <Floor />
      <Ceiling height={input.ceilingHeight} />

      {/* Kickboard */}
      <Kickboard
        width={input.wallWidth}
        height={input.kickboardHeight}
        depth={input.beamHeight}
      />

      {/* Beams */}
      {beams.map((beam) => (
        <Beam
          key={beam.index}
          index={beam.index}
          position={[beam.x, input.kickboardHeight, 0]}
          length={wallHeight}
          width={input.beamWidth}
          height={input.beamHeight}
          tiltAngle={input.wallTiltAngle}
          safetyFactor={beam.sf}
        />
      ))}

      {/* Ceiling connection points */}
      {beams.map((beam) => {
        const angleRad = (90 - input.wallTiltAngle) * DEG_TO_RAD;
        const ceilingX = beam.x + wallHeight * Math.sin(angleRad);
        return (
          <ConnectionPoint
            key={`ceil-${beam.index}`}
            position={[ceilingX, input.ceilingHeight, 0]}
            safetyFactor={ceilingSF}
          />
        );
      })}

      {/* Kickboard connection points */}
      {beams.map((beam) => (
        <ConnectionPoint
          key={`kick-${beam.index}`}
          position={[beam.x, input.kickboardHeight, 0]}
          safetyFactor={kickboardSF}
        />
      ))}
    </group>
  );
}
```

- [ ] **Step 3: Create Scene**

Create `src/3d/Scene.tsx`:

```tsx
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { StructuralView } from './StructuralView';
import { ViewControlsOverlay, useCameraPreset } from './ViewControls';
import { useState, useCallback } from 'react';
import { useParametersStore } from '@/store/parameters';

function SceneContent({ pendingView, onViewApplied }: { pendingView: string | null; onViewApplied: () => void }) {
  const setCameraPreset = useCameraPreset();

  if (pendingView) {
    setCameraPreset(pendingView);
    onViewApplied();
  }

  return (
    <>
      <PerspectiveCamera makeDefault position={[2000, 2000, 2000]} fov={50} near={1} far={50000} />
      <OrbitControls
        target={[0, 1000, 0]}
        enableDamping
        dampingFactor={0.1}
        minDistance={500}
        maxDistance={10000}
      />
      <ambientLight intensity={0.4} />
      <directionalLight position={[2000, 3000, 2000]} intensity={0.8} />
      <directionalLight position={[-1000, 2000, -1000]} intensity={0.3} />
      <StructuralView />
    </>
  );
}

export function Scene() {
  const [pendingView, setPendingView] = useState<string | null>(null);

  const handleViewChange = useCallback((view: string) => {
    setPendingView(view);
  }, []);

  const handleViewApplied = useCallback(() => {
    setPendingView(null);
  }, []);

  return (
    <div className="relative w-full h-full bg-gray-900">
      <ViewControlsOverlay onViewChange={handleViewChange} />
      <Canvas>
        <SceneContent pendingView={pendingView} onViewApplied={handleViewApplied} />
      </Canvas>
    </div>
  );
}
```

- [ ] **Step 4: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add src/3d/
git commit -m "feat: add 3D structural visualization with color-coded beams and connection points"
```

---

### Task 14: App Shell, Layout & Integration

**Files:**
- Modify: `src/App.tsx`, `src/main.tsx`

- [ ] **Step 1: Wire up App.tsx with three-panel layout**

Replace `src/App.tsx`:

```tsx
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Sidebar } from '@/ui/Sidebar';
import { ResultsPanel } from '@/ui/ResultsPanel';
import { Scene } from '@/3d/Scene';
import { useParametersStore } from '@/store/parameters';
import { initWorker, requestSimulation } from '@/store/simulation';

function App() {
  const { i18n } = useTranslation();
  const language = useParametersStore((s) => s.language);

  // Initialize worker on mount
  useEffect(() => {
    initWorker();
  }, []);

  // Sync language from persisted store
  useEffect(() => {
    if (i18n.language !== language) {
      i18n.changeLanguage(language);
    }
  }, [language, i18n]);

  // Subscribe to parameter changes and trigger simulation
  useEffect(() => {
    // Run initial simulation
    requestSimulation();

    // Subscribe to future changes
    const unsubscribe = useParametersStore.subscribe(() => {
      requestSimulation();
    });

    return unsubscribe;
  }, []);

  return (
    <div className="h-screen w-screen flex bg-gray-900 text-white overflow-hidden">
      {/* Left Sidebar */}
      <div className="w-[28%] min-w-[280px] max-w-[400px] border-r border-gray-700 flex-shrink-0">
        <Sidebar />
      </div>

      {/* Right Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 3D Viewport (66%) */}
        <div className="flex-[2] min-h-0">
          <Scene />
        </div>

        {/* Results Panel (33%) */}
        <div className="flex-1 min-h-0 border-t border-gray-700">
          <ResultsPanel />
        </div>
      </div>
    </div>
  );
}

export default App;
```

- [ ] **Step 2: Update main.tsx**

Replace `src/main.tsx`:

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './i18n';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

- [ ] **Step 3: Verify the full application starts**

```bash
npm run dev
```

Expected: Browser shows the three-panel layout with:
- Left sidebar with all parameter controls in Greek
- Right top: 3D viewport with colored beams
- Right bottom: simulation results with safety score

- [ ] **Step 4: Test end-to-end interaction**

In the browser:
1. Change climber weight slider → results update within 200ms
2. Select a different preset → all parameters change, simulation reruns
3. Switch language to EN → all labels switch without reload
4. Switch units to Imperial → values convert, simulation still correct
5. Rotate the 3D view with mouse → smooth 60fps interaction
6. Click a view preset button → camera moves to that viewpoint
7. Hover a beam → tooltip shows safety factor
8. Refresh page → all settings restored from localStorage

- [ ] **Step 5: Run all tests**

```bash
npx vitest run
```

Expected: All simulation engine tests PASS.

- [ ] **Step 6: Final commit**

```bash
git add -A
git commit -m "feat: integrate three-panel layout with live simulation and 3D visualization"
```

---

## Verification Checklist

After all tasks are complete, verify end-to-end:

- [ ] `npm run dev` starts without errors
- [ ] Default view shows Mini MoonBoard 40° preset in Greek
- [ ] Changing any parameter triggers real-time recomputation (< 200ms)
- [ ] All 3 presets load correct values
- [ ] Language switching (EL/EN/DE) works without reload
- [ ] Unit switching (metric/imperial) correctly converts all values
- [ ] 3D viewport is rotatable, zoomable, with preset views
- [ ] Beams are color-coded by safety factor (green/yellow/red)
- [ ] Connection points show at ceiling and kickboard
- [ ] Results panel shows safety score, factor, stress, deflection
- [ ] Failure modes and recommendations display when safety is marginal/unsafe
- [ ] Hovering beams shows tooltip with individual SF
- [ ] Browser refresh restores all settings from localStorage
- [ ] `npx vitest run` — all tests pass
- [ ] `npx tsc --noEmit` — no TypeScript errors
