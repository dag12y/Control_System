import { resolveSystem } from './stateSpace';
import { computePerformanceMetrics } from './analysis';
import {
  InputSignalType,
  ResolvedSystem,
  ResolutionPreset,
  SimulationResult,
  SimulationSettings,
  StateSpaceModel,
  SystemConfig,
} from './types';

const OVERFLOW_LIMIT = 1e10;

export function evaluateInput(
  type: InputSignalType,
  amplitude: number,
  t: number,
): number {
  switch (type) {
    case 'impulse':
      return 0; // Handled via x(0+) = B * amplitude for t > 0
    case 'step':
      return amplitude;
    case 'ramp':
      return amplitude * t;
    case 'parabolic':
      return 0.5 * amplitude * t * t;
  }
}

export function computeAutoDuration(
  resolved: ResolvedSystem,
  inputType: InputSignalType,
): number {
  if (!resolved.valid || resolved.poles.length === 0) return 10;

  const poles = resolved.poles;
  const maxRe = Math.max(...poles.map((p) => p.re));
  const maxWd = Math.max(...poles.map((p) => p.wd));
  const maxMag = Math.max(...poles.map((p) => p.wn), 0.1);

  let duration = 10;

  if (resolved.stability === 'asymptotically_stable') {
    const minDecayRate = Math.min(...poles.map((p) => Math.abs(p.re)));
    const tauSlowest = 1 / Math.max(minDecayRate, 1e-4);
    duration = 7 * tauSlowest;

    // If lightly damped / oscillatory, ensure we show at least ~5 cycles
    if (maxWd > 1e-4) {
      const cycleDuration = (2 * Math.PI) / maxWd;
      duration = Math.max(duration, Math.min(6 * cycleDuration, 15 * tauSlowest));
    }

    // For ramp or parabolic, allow a bit more horizon if fast
    if (inputType === 'ramp' || inputType === 'parabolic') {
      duration = Math.max(duration, 5 / Math.min(maxMag, 1));
    }
  } else if (resolved.stability === 'marginally_stable') {
    if (maxWd > 1e-4) {
      // Show ~6 oscillation cycles
      duration = (6 * 2 * Math.PI) / maxWd;
    } else {
      // Pole at origin (integrator)
      duration = 10;
    }
  } else {
    // Unstable: finite observation window so exponential growth is visible without overflow
    if (maxRe > 1e-4) {
      duration = 5 / maxRe;
    } else {
      // Repeated poles on imaginary axis
      duration = maxWd > 1e-4 ? (5 * 2 * Math.PI) / maxWd : 10;
    }
  }

  return Math.max(0.5, Math.min(120, Number(duration.toPrecision(3))));
}

function getResolutionMultiplier(preset: ResolutionPreset): number {
  switch (preset) {
    case 'coarse':
      return 0.5;
    case 'standard':
      return 1;
    case 'fine':
      return 2.5;
    case 'ultra':
      return 5;
  }
}

export function computeTimeStep(
  resolved: ResolvedSystem,
  duration: number,
  resolution: ResolutionPreset,
): { dt: number; steps: number } {
  const maxPoleMag = resolved.poles.reduce(
    (acc, p) => Math.max(acc, p.wn),
    1,
  );
  const mult = getResolutionMultiplier(resolution);

  // RK4 stability condition roughly |lambda * dt| << 2.78; use <= 0.05 for high accuracy
  const dynamicsDt = 0.04 / (maxPoleMag * mult);
  const minSteps = Math.round(600 * mult);
  const maxSteps = Math.round(12000 * (mult >= 2.5 ? 2 : 1));

  let steps = Math.ceil(duration / dynamicsDt);
  steps = Math.max(minSteps, Math.min(maxSteps, steps));

  const dt = duration / steps;
  return { dt, steps };
}

function matVecMulAdd(
  A: number[][],
  B: number[],
  x: number[],
  u: number,
): number[] {
  const n = x.length;
  const dx = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    let sum = B[i] * u;
    const row = A[i];
    for (let j = 0; j < n; j++) {
      sum += row[j] * x[j];
    }
    dx[i] = sum;
  }
  return dx;
}

function dot(C: number[], x: number[]): number {
  let s = 0;
  for (let i = 0; i < C.length; i++) {
    s += C[i] * x[i];
  }
  return s;
}

/**
 * Integrates dx/dt = Ax + Br(t), y = Cx + Dr(t) using 4th-order Runge-Kutta (RK4).
 * For impulse input, uses exact state-space initial condition x(0+) = B * amplitude
 * with r(t) = 0 for t > 0.
 */
export function integrateStateSpace(
  ss: StateSpaceModel,
  inputType: InputSignalType,
  amplitude: number,
  duration: number,
  dt: number,
  steps: number,
): {
  time: number[];
  output: number[];
  reference: number[];
  error: number[];
  overflowDetected: boolean;
  overflowTime: number | null;
} {
  const n = ss.B.length;
  let x =
    inputType === 'impulse'
      ? ss.B.map((bi) => bi * amplitude)
      : new Array<number>(n).fill(0);

  const time: number[] = [];
  const output: number[] = [];
  const reference: number[] = [];
  const error: number[] = [];

  let overflowDetected = false;
  let overflowTime: number | null = null;

  const r0 = evaluateInput(inputType, amplitude, 0);
  const y0 = dot(ss.C, x) + ss.D * r0;
  time.push(0);
  output.push(y0);
  reference.push(r0);
  error.push(r0 - y0);

  for (let step = 0; step < steps; step++) {
    const t = step * dt;
    const u1 = evaluateInput(inputType, amplitude, t);
    const uMid = evaluateInput(inputType, amplitude, t + 0.5 * dt);
    const u4 = evaluateInput(inputType, amplitude, t + dt);

    const k1 = matVecMulAdd(ss.A, ss.B, x, u1);

    const x2 = new Array<number>(n);
    for (let i = 0; i < n; i++) x2[i] = x[i] + 0.5 * dt * k1[i];
    const k2 = matVecMulAdd(ss.A, ss.B, x2, uMid);

    const x3 = new Array<number>(n);
    for (let i = 0; i < n; i++) x3[i] = x[i] + 0.5 * dt * k2[i];
    const k3 = matVecMulAdd(ss.A, ss.B, x3, uMid);

    const x4 = new Array<number>(n);
    for (let i = 0; i < n; i++) x4[i] = x[i] + dt * k3[i];
    const k4 = matVecMulAdd(ss.A, ss.B, x4, u4);

    const nextX = new Array<number>(n);
    let blownUp = false;
    for (let i = 0; i < n; i++) {
      const val =
        x[i] + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
      if (!Number.isFinite(val) || Math.abs(val) > OVERFLOW_LIMIT) {
        blownUp = true;
      }
      nextX[i] = val;
    }

    const tNext = (step + 1) * dt;
    const yNext = dot(ss.C, nextX) + ss.D * u4;

    if (
      blownUp ||
      !Number.isFinite(yNext) ||
      Math.abs(yNext) > OVERFLOW_LIMIT
    ) {
      overflowDetected = true;
      overflowTime = tNext;
      break;
    }

    x = nextX;
    time.push(tNext);
    output.push(yNext);
    reference.push(u4);
    error.push(u4 - yNext);
  }

  return {
    time,
    output,
    reference,
    error,
    overflowDetected,
    overflowTime,
  };
}

export function runSimulation(
  config: SystemConfig,
  settings: SimulationSettings,
): SimulationResult {
  const resolved = resolveSystem(config);

  const amplitude = Number.isFinite(settings.inputAmplitude)
    ? settings.inputAmplitude
    : 1;

  if (!resolved.valid || !resolved.stateSpace) {
    return {
      time: [],
      output: [],
      reference: [],
      error: [],
      duration: settings.manualDuration || 10,
      dt: 0,
      steps: 0,
      overflowDetected: false,
      overflowTime: null,
      warningMessage:
        resolved.issues.find((i) => i.severity === 'error')?.message ??
        'System configuration is invalid.',
      resolved,
      metrics: computePerformanceMetrics(
        resolved,
        settings.inputType,
        amplitude,
        [],
        [],
        [],
      ),
    };
  }

  let duration =
    settings.durationMode === 'auto'
      ? computeAutoDuration(resolved, settings.inputType)
      : settings.manualDuration;

  if (!Number.isFinite(duration) || duration <= 0) {
    duration = 10;
  }
  duration = Math.min(duration, 1000);

  const { dt, steps } = computeTimeStep(
    resolved,
    duration,
    settings.resolution,
  );

  // Check RK4 stability step constraint: if maxPoleMag * dt > 1.5, system is extremely stiff
  const maxPoleMag = resolved.poles.reduce((a, p) => Math.max(a, p.wn), 1);
  let stiffnessWarning: string | null = null;
  if (maxPoleMag * dt > 1.0) {
    stiffnessWarning =
      'System dynamics are very fast relative to the simulation duration. Consider reducing duration or increasing numerical resolution.';
  }

  const sim = integrateStateSpace(
    resolved.stateSpace,
    settings.inputType,
    amplitude,
    duration,
    dt,
    steps,
  );

  let warningMessage: string | null = stiffnessWarning;
  if (sim.overflowDetected && sim.overflowTime !== null) {
    warningMessage = `Response amplitude exceeded numerical observation threshold (±${OVERFLOW_LIMIT.toExponential(0)}) at t = ${sim.overflowTime.toFixed(3)} s. Integration stopped safely to prevent overflow.`;
  }

  const metrics = computePerformanceMetrics(
    resolved,
    settings.inputType,
    amplitude,
    sim.time,
    sim.output,
    sim.error,
  );

  return {
    time: sim.time,
    output: sim.output,
    reference: sim.reference,
    error: sim.error,
    duration,
    dt,
    steps: sim.time.length - 1,
    overflowDetected: sim.overflowDetected,
    overflowTime: sim.overflowTime,
    warningMessage,
    resolved,
    metrics,
  };
}
