import { runSimulation } from '../src/engine/simulator';
import { DEFAULT_SYSTEM_CONFIG } from '../src/engine/presets';
import { SimulationSettings, SystemConfig } from '../src/engine/types';

function assertClose(actual: number, expected: number, tol: number, label: string) {
  const diff = Math.abs(actual - expected);
  if (diff > tol || Number.isNaN(diff)) {
    throw new Error(
      `FAIL [${label}]: expected ${expected}, got ${actual} (diff ${diff} > tol ${tol})`,
    );
  }
}

const baseSettings: SimulationSettings = {
  inputType: 'step',
  inputAmplitude: 1,
  durationMode: 'auto',
  manualDuration: 10,
  resolution: 'standard',
  showReference: true,
  showAnnotations: true,
};

// Test Case 1: First-Order Step Response G(s) = 1/(s+1)
{
  const cfg: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    order: 1,
    firstOrder: { K: 1, tau: 1 },
  };
  const res = runSimulation(cfg, { ...baseSettings, inputType: 'step' });
  assertClose(res.resolved.poles[0].re, -1, 1e-6, 'TC1 pole');
  if (res.resolved.stability !== 'asymptotically_stable') throw new Error('TC1 stability');
  const idx1 = res.time.findIndex((t) => Math.abs(t - 1) < res.dt);
  assertClose(res.output[idx1], 1 - Math.exp(-res.time[idx1]), 1e-4, 'TC1 y(1)');
  assertClose(res.metrics.steadyStateValue.numericValue!, 1, 1e-4, 'TC1 final value');
  assertClose(res.metrics.overshoot.numericValue!, 0, 1e-4, 'TC1 overshoot');
  assertClose(res.metrics.riseTime.numericValue!, 2.19722, 1e-2, 'TC1 rise time');
  assertClose(res.metrics.settlingTime.numericValue!, 3.91202, 1e-2, 'TC1 settling time');
  console.log('PASS Test Case 1: First-Order Step Response');
}

// Test Case 2: First-Order Impulse Response G(s) = 1/(s+1)
{
  const cfg: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    order: 1,
    firstOrder: { K: 1, tau: 1 },
  };
  const res = runSimulation(cfg, { ...baseSettings, inputType: 'impulse' });
  assertClose(res.output[0], 1, 1e-6, 'TC2 y(0+)');
  const midIdx = Math.floor(res.time.length / 2);
  const tMid = res.time[midIdx];
  assertClose(res.output[midIdx], Math.exp(-tMid), 1e-4, 'TC2 y(t)=e^-t');
  console.log('PASS Test Case 2: First-Order Impulse Response');
}

// Test Case 3: First-Order Ramp Response G(s) = 1/(s+1)
{
  const cfg: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    order: 1,
    firstOrder: { K: 1, tau: 1 },
  };
  const res = runSimulation(cfg, { ...baseSettings, inputType: 'ramp' });
  const lastIdx = res.time.length - 1;
  const tLast = res.time[lastIdx];
  assertClose(
    res.output[lastIdx],
    tLast - 1 + Math.exp(-tLast),
    1e-4,
    'TC3 y(t)=t-1+e^-t',
  );
  assertClose(res.metrics.steadyStateError.numericValue!, 1, 1e-4, 'TC3 ess=1');
  console.log('PASS Test Case 3: First-Order Ramp Response');
}

// Test Case 4: First-Order Parabolic Response G(s) = 1/(s+1)
{
  const cfg: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    order: 1,
    firstOrder: { K: 1, tau: 1 },
  };
  const res = runSimulation(cfg, { ...baseSettings, inputType: 'parabolic' });
  const lastIdx = res.time.length - 1;
  const tLast = res.time[lastIdx];
  assertClose(
    res.output[lastIdx],
    0.5 * tLast * tLast - tLast + 1 - Math.exp(-tLast),
    1e-4,
    'TC4 y(t)',
  );
  if (!res.metrics.steadyStateError.value.includes('Infinite')) {
    throw new Error('TC4 expected infinite steady-state error');
  }
  console.log('PASS Test Case 4: First-Order Parabolic Response');
}

// Test Case 5: Underdamped Second-Order System K=1, wn=2, zeta=0.5
{
  const cfg: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    order: 2,
    secondOrder: { K: 1, wn: 2, zeta: 0.5 },
  };
  const res = runSimulation(cfg, { ...baseSettings, inputType: 'step' });
  assertClose(res.resolved.poles[0].re, -1, 1e-6, 'TC5 pole re');
  assertClose(Math.abs(res.resolved.poles[0].im), Math.sqrt(3), 1e-4, 'TC5 pole im');
  assertClose(res.metrics.overshoot.numericValue!, 16.303, 0.1, 'TC5 OS');
  assertClose(res.metrics.peakTime.numericValue!, 1.8138, 0.01, 'TC5 tp');
  assertClose(res.metrics.steadyStateValue.numericValue!, 1, 1e-4, 'TC5 yss');
  console.log('PASS Test Case 5: Underdamped Second-Order System');
}

// Test Case 6: Critically Damped System K=1, wn=2, zeta=1
{
  const cfg: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    order: 2,
    secondOrder: { K: 1, wn: 2, zeta: 1 },
  };
  const res = runSimulation(cfg, { ...baseSettings, inputType: 'step' });
  if (res.resolved.poles.length !== 1 || res.resolved.poles[0].multiplicity !== 2) {
    throw new Error('TC6 expected repeated pole multiplicity 2');
  }
  assertClose(res.resolved.poles[0].re, -2, 1e-6, 'TC6 pole at -2');
  assertClose(res.metrics.overshoot.numericValue!, 0, 1e-4, 'TC6 zero overshoot');
  console.log('PASS Test Case 6: Critically Damped System');
}

// Test Case 7: Third-Order Stable System G(s) = 6 / (s^3 + 6s^2 + 11s + 6)
{
  const cfg: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    order: 3,
    thirdOrder: {
      ...DEFAULT_SYSTEM_CONFIG.thirdOrder,
      inputMode: 'polynomial',
      b0: 6,
      a2: 6,
      a1: 11,
      a0: 6,
    },
  };
  const res = runSimulation(cfg, { ...baseSettings, inputType: 'step' });
  const reals = res.resolved.poles.map((p) => p.re).sort((a, b) => a - b);
  assertClose(reals[0], -3, 1e-5, 'TC7 pole -3');
  assertClose(reals[1], -2, 1e-5, 'TC7 pole -2');
  assertClose(reals[2], -1, 1e-5, 'TC7 pole -1');
  assertClose(res.metrics.steadyStateValue.numericValue!, 1, 1e-4, 'TC7 yss');
  console.log('PASS Test Case 7: Third-Order Stable System');
}

// Test Case 8: Unstable System G(s) = 1/(s-1)
{
  const cfg: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    order: 1,
    firstOrder: { K: -1, tau: -1 },
  };
  const res = runSimulation(cfg, { ...baseSettings, inputType: 'step' });
  assertClose(res.resolved.poles[0].re, 1, 1e-6, 'TC8 pole +1');
  if (res.resolved.stability !== 'unstable') throw new Error('TC8 stability');
  if (res.metrics.settlingTime.value !== 'Does not settle') {
    throw new Error('TC8 settling time label');
  }
  if (res.output[res.output.length - 1] <= 10) {
    throw new Error('TC8 expected growing response');
  }
  console.log('PASS Test Case 8: Unstable System');
}

// Test Case 9: Marginally Stable System G(s) = 4/(s^2 + 4)
{
  const cfg: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    order: 2,
    secondOrder: { K: 1, wn: 2, zeta: 0 },
  };
  const res = runSimulation(cfg, { ...baseSettings, inputType: 'step' });
  assertClose(res.resolved.poles[0].re, 0, 1e-6, 'TC9 pole re=0');
  assertClose(Math.abs(res.resolved.poles[0].im), 2, 1e-6, 'TC9 pole im=2');
  if (res.resolved.stability !== 'marginally_stable') throw new Error('TC9 stability');
  const mid = Math.floor(res.time.length * 0.7);
  assertClose(res.output[mid], 1 - Math.cos(2 * res.time[mid]), 1e-3, 'TC9 1-cos(2t)');
  if (res.metrics.settlingTime.value !== 'Does not settle') {
    throw new Error('TC9 settling time label');
  }
  console.log('PASS Test Case 9: Marginally Stable System');
}

// Extra Test 10: Triple repeated pole (s+2)^3 = s^3 + 6s^2 + 12s + 8
{
  const cfg: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    order: 3,
    thirdOrder: {
      ...DEFAULT_SYSTEM_CONFIG.thirdOrder,
      inputMode: 'polynomial',
      b0: 8,
      a2: 6,
      a1: 12,
      a0: 8,
    },
  };
  const res = runSimulation(cfg, { ...baseSettings, inputType: 'step' });
  if (res.resolved.poles.length !== 1 || res.resolved.poles[0].multiplicity !== 3) {
    throw new Error('Extra TC10 expected triple pole multiplicity 3');
  }
  assertClose(res.resolved.poles[0].re, -2, 1e-5, 'TC10 triple pole at -2');
  assertClose(res.metrics.overshoot.numericValue!, 0, 1e-3, 'TC10 zero overshoot');
  console.log('PASS Extra Test 10: Triple Repeated Pole (s+2)^3');
}

// Extra Test 11: Repeated pole at origin s^2(s+1) = s^3 + s^2 -> unstable
{
  const cfg: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    order: 3,
    thirdOrder: {
      ...DEFAULT_SYSTEM_CONFIG.thirdOrder,
      inputMode: 'polynomial',
      b0: 1,
      a2: 1,
      a1: 0,
      a0: 0,
    },
  };
  const res = runSimulation(cfg, { ...baseSettings, inputType: 'impulse' });
  if (res.resolved.stability !== 'unstable') {
    throw new Error('Extra TC11 expected repeated imaginary pole s=0 (x2) to be unstable');
  }
  console.log('PASS Extra Test 11: Repeated Origin Pole Stability Classification');
}

console.log('ALL 11 VERIFICATION TESTS PASSED!');
