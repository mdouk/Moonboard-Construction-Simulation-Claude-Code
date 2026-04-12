import { create } from 'zustand';
import type { SimulationResult, WorkerRequest, WorkerResponse } from '@/simulation/types';
import { useParametersStore } from './parameters';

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
    const { input } = useParametersStore.getState();
    useSimulationStore.getState().setRunning(true);

    const message: WorkerRequest = { type: 'simulate', input };
    worker!.postMessage(message);
  }, 150);
}
