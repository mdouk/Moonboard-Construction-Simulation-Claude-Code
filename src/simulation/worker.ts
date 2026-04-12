import type {
  WorkerRequest, WorkerResponse, SimulationInput, SimulationResult,
  StressMap, LoadCaseId, BeamResult, ConnectionAdvisory,
} from './types';
import { validateInput } from './validation';
import { deriveGeometry } from './geometry';
import { generateLoadCases } from './load-cases';
import { analyzeSingleBeam } from './beam-analysis';
import { checkCeilingConnection, checkKickboardConnection, CONNECTION_ASSUMPTIONS } from './connection-analysis';
import { calculateBeamSafetyFactor, identifyFailureModes, calculateSafetyScore, safetyStatus } from './safety-factors';
import { generateRecommendations } from './recommendations';

function runAnalysis(input: SimulationInput): SimulationResult {
  // Step 1: Validate
  const validation = validateInput(input);
  if (!validation.success) {
    throw new Error(validation.errors.join('; '));
  }

  // Step 2: Derive geometry
  const geometry = deriveGeometry(input);

  // Step 3: Generate load cases
  const loadCases = generateLoadCases(geometry, input);

  // Step 4: Beam analysis for each load case
  const allCaseResults: Record<LoadCaseId, BeamResult[]> = {
    distributed: [],
    single_beam_worst: [],
  };

  for (const loadCase of loadCases) {
    const beamResults: BeamResult[] = [];
    if (loadCase.id === 'single_beam_worst') {
      // Worst case: analyze single beam with full load
      const result = analyzeSingleBeam(
        geometry, loadCase, input.material, 0,
        { width: input.beamWidth, height: input.beamHeight },
      );
      beamResults.push(result);
    } else {
      // Distributed: analyze all beams (same load each)
      for (let i = 0; i < input.beamCount; i++) {
        const result = analyzeSingleBeam(
          geometry, loadCase, input.material, i,
          { width: input.beamWidth, height: input.beamHeight },
        );
        beamResults.push(result);
      }
    }
    allCaseResults[loadCase.id] = beamResults;
  }

  // Step 5: Determine governing case
  const sfDistributed = calculateBeamSafetyFactor(allCaseResults.distributed);
  const sfWorst = allCaseResults.single_beam_worst.length > 0
    ? calculateBeamSafetyFactor(allCaseResults.single_beam_worst)
    : Infinity;
  const governingLoadCase: LoadCaseId = sfWorst <= sfDistributed ? 'single_beam_worst' : 'distributed';
  const governingResults = allCaseResults[governingLoadCase];
  const overallSafetyFactor = calculateBeamSafetyFactor(governingResults);

  // Step 6: Connection analysis (advisory, using reactions from governing case)
  const maxCeilingReaction = Math.max(...governingResults.map((b) => b.reactionCeiling));
  const maxKickboardReaction = Math.max(...governingResults.map((b) => b.reactionKickboard));

  const ceiling = checkCeilingConnection(input, maxCeilingReaction);
  const kickboard = checkKickboardConnection(input, maxKickboardReaction);

  const connectionAdvisory: ConnectionAdvisory = {
    ceiling,
    kickboard,
    assumptions: CONNECTION_ASSUMPTIONS,
  };

  // Step 7: Safety assessment
  const safetyScore = calculateSafetyScore(overallSafetyFactor);
  const status = safetyStatus(overallSafetyFactor);
  const failureModes = identifyFailureModes(governingResults);
  const recommendations = generateRecommendations(input, governingResults);

  // Build stress map for 3D overlay
  const stressDistribution: StressMap = {
    beams: governingResults.map((br) => ({
      beamIndex: br.beamIndex,
      normalizedStresses: br.stressProfile.map((sp) =>
        Math.min(1.0, sp.bendingStress / input.material.allowableBendingStress),
      ),
    })),
    ceilingConnections: governingResults.map(() =>
      Math.min(1.0, 1.0 / ceiling.overallSafetyFactor),
    ),
    kickboardConnections: governingResults.map(() =>
      Math.min(1.0, 1.0 / kickboard.overallSafetyFactor),
    ),
  };

  return {
    overallSafetyFactor,
    safetyScore,
    status,
    governingLoadCase,
    beamResults: governingResults,
    allCaseResults,
    connectionAdvisory,
    failureModes,
    recommendations,
    stressDistribution,
    geometry,
  };
}

// Worker message handler
self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { type, input, requestId } = event.data;

  if (type === 'simulate') {
    try {
      const result = runAnalysis(input);
      const response: WorkerResponse = { type: 'result', requestId, result };
      self.postMessage(response);
    } catch (error) {
      const response: WorkerResponse = {
        type: 'error',
        requestId,
        message: error instanceof Error ? error.message : 'Unknown analysis error',
      };
      self.postMessage(response);
    }
  }
};
