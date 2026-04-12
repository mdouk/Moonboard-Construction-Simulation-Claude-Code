import { create } from 'zustand';
import type { SimulationResult, WorkerRequest, WorkerResponse, SimulationInput } from '@/simulation/types';
import { useParametersStore, PHYSICS_FIELDS } from './parameters';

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
let currentRequestId = 0;

export function initWorker(): void {
  if (worker) return;

  worker = new Worker(new URL('@/simulation/worker.ts', import.meta.url), {
    type: 'module',
  });

  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const data = event.data;
    // Discard stale responses
    if (data.requestId < currentRequestId) return;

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
    currentRequestId++;
    const { input } = useParametersStore.getState();
    useSimulationStore.getState().setRunning(true);

    const message: WorkerRequest = {
      type: 'simulate',
      requestId: currentRequestId,
      input,
    };
    worker!.postMessage(message);
  }, 150);
}

/**
 * Subscribe only to physics-affecting field changes.
 * Returns unsubscribe function.
 */
export function subscribePhysicsChanges(): () => void {
  let prevInput: SimulationInput = useParametersStore.getState().input;

  return useParametersStore.subscribe((state) => {
    const newInput = state.input;
    // Check if any physics field changed
    const changed = PHYSICS_FIELDS.some(
      (field) => prevInput[field] !== newInput[field],
    );
    if (changed) {
      prevInput = newInput;
      requestSimulation();
    }
  });
}
