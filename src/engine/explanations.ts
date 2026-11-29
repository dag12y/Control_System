import { formatComplex } from './polynomial';
import {
  InputSignalType,
  PerformanceMetrics,
  ResolvedSystem,
  SimulationResult,
} from './types';

export interface EducationalInsight {
  title: string;
  body: string;
}

export function generateEducationalInsights(
  resolved: ResolvedSystem,
  inputType: InputSignalType,
  metrics: PerformanceMetrics,
): EducationalInsight[] {
  if (!resolved.valid) {
    return [
      {
        title: 'Configuration Requires Attention',
        body: 'Enter valid system parameters to inspect the pole locations, natural modes, and time-domain response.',
      },
    ];
  }

  const insights: EducationalInsight[] = [];
  const poles = resolved.poles;
  const hasComplex = poles.some((p) => p.wd > 1e-5);
  const hasRepeated = poles.some((p) => p.multiplicity > 1);
  const lhpPoles = poles.filter((p) => p.re < -1e-5);
  const rhpPoles = poles.filter((p) => p.re > 1e-5);
  const imagPoles = poles.filter((p) => Math.abs(p.re) <= 1e-5);

  // 1. Natural mode & stability insight
  if (resolved.stability === 'asymptotically_stable') {
    if (hasComplex) {
      const complexPole = poles.find((p) => p.wd > 1e-5)!;
      insights.push({
        title: 'Decaying Oscillatory Natural Mode',
        body: `The complex conjugate poles at ${formatComplex(complexPole.re, complexPole.im, 3)} lie in the left-half s-plane (Re(s) = ${complexPole.re.toFixed(3)} < 0). The negative real part produces an exponential decay envelope e^(${complexPole.re.toFixed(3)}t), while the imaginary part ωd = ${complexPole.wd.toFixed(3)} rad/s sets the oscillation frequency.`,
      });
    } else {
      insights.push({
        title: 'Exponentially Decaying Real Modes',
        body: `All ${resolved.order === 1 ? 'pole is' : 'poles are'} strictly real and in the left-half s-plane (Re(s) < 0). Therefore, every natural mode decays monotonically as e^(p·t) without sinusoidal oscillation.`,
      });
    }
  } else if (resolved.stability === 'marginally_stable') {
    const hasOrigin = imagPoles.some((p) => p.wd <= 1e-5);
    if (hasOrigin) {
      insights.push({
        title: 'Integrator Pole at the Origin (s = 0)',
        body: 'A simple pole at s = 0 acts as a pure integrator. An impulse settles to a constant offset, whereas a sustained step input integrates indefinitely into a growing ramp—demonstrating why marginal internal stability does not guarantee BIBO stability.',
      });
    } else {
      const oscPole = imagPoles.find((p) => p.wd > 1e-5)!;
      insights.push({
        title: 'Undamped Sustained Oscillation (Re(s) = 0)',
        body: `Simple complex conjugate poles sit directly on the imaginary axis at ±j${oscPole.wd.toFixed(3)} rad/s. With zero real part (ζ = 0), there is no exponential decay envelope, so natural oscillations persist indefinitely without settling.`,
      });
    }
  } else {
    if (rhpPoles.length > 0) {
      const fastestGrow = rhpPoles.reduce((a, b) => (b.re > a.re ? b : a));
      insights.push({
        title: 'Unstable Right-Half-Plane Growth',
        body: `Because a pole lies in the right-half s-plane at Re(s) = +${fastestGrow.re.toFixed(3)} > 0, the natural mode contains e^(+${fastestGrow.re.toFixed(3)}t), causing the response to grow unboundedly over time${hasComplex ? ' with expanding oscillations' : ''}.`,
      });
    } else {
      insights.push({
        title: 'Repeated Imaginary-Axis Poles (Secular Instability)',
        body: 'Repeated poles on the imaginary axis (multiplicity ≥ 2) produce polynomial-time growth terms such as t or t·sin(ωt), making the system unstable even though no pole has Re(s) > 0.',
      });
    }
  }

  // 2. Distance from imaginary axis & dominant pole
  if (resolved.stability === 'asymptotically_stable' && lhpPoles.length > 0) {
    const dom = resolved.dominantPole!;
    const tauDom = 1 / Math.abs(dom.re);
    if (poles.length > 1) {
      const fastest = poles.reduce((a, b) =>
        Math.abs(b.re) > Math.abs(a.re) ? b : a,
      );
      const ratio = Math.abs(fastest.re) / Math.max(Math.abs(dom.re), 1e-9);
      insights.push({
        title: 'Pole Proximity & Dominant Mode Behavior',
        body: `The dominant pole at ${formatComplex(dom.re, dom.im, 3)} is closest to the imaginary axis (distance |σ| = ${dom.distanceFromImagAxis.toFixed(3)}, effective time constant τ ≈ ${tauDom.toFixed(3)} s). ${
          ratio >= 3
            ? `Because the faster pole at Re(s) = ${fastest.re.toFixed(3)} decays ${ratio.toFixed(1)}× faster, the long-term transient is governed primarily by the dominant pole.`
            : 'Because the poles have comparable real parts, all modes contribute noticeably to the transient shape.'
        }`,
      });
    } else {
      insights.push({
        title: 'Time Constant & Imaginary-Axis Distance',
        body: `The pole at s = ${dom.re.toFixed(3)} has distance |σ| = ${dom.distanceFromImagAxis.toFixed(3)} from the imaginary axis, corresponding to time constant τ = ${tauDom.toFixed(3)} s. Moving this pole farther left speeds up decay; moving it closer to Re(s) = 0 slows the response.`,
      });
    }
  }

  // 3. Damping & overshoot or repeated poles
  if (resolved.order === 2 && resolved.stability === 'asymptotically_stable') {
    const p = poles[0];
    const zeta = p.zeta ?? 1;
    if (resolved.dampingClass === 'underdamped') {
      insights.push({
        title: 'Damping Ratio & Overshoot Trade-Off',
        body: `With damping ratio ζ = ${zeta.toFixed(3)} (0 < ζ < 1), the step response overshoots its final value by ${metrics.overshoot.value}% at peak time ${metrics.peakTime.value} s. Increasing ζ reduces overshoot and oscillation, whereas increasing ωd raises oscillation frequency.`,
      });
    } else if (resolved.dampingClass === 'critically_damped') {
      insights.push({
        title: 'Critical Damping Boundary (ζ = 1)',
        body: `Repeated real poles at s = ${p.re.toFixed(3)} (multiplicity 2) place the system at the fastest non-overshooting boundary. The response includes a t·e^(${p.re.toFixed(3)}t) mode with 0% overshoot.`,
      });
    } else if (resolved.dampingClass === 'overdamped') {
      insights.push({
        title: 'Overdamped Two-Time-Constant Response (ζ > 1)',
        body: `Two distinct negative real poles create a sluggish, monotonic step response with 0% overshoot. The slower pole closest to the imaginary axis limits the overall settling speed.`,
      });
    }
  } else if (hasRepeated && resolved.stability === 'asymptotically_stable') {
    const rep = poles.find((p) => p.multiplicity > 1)!;
    insights.push({
      title: 'Repeated-Pole Modal Shape',
      body: `A pole of multiplicity ${rep.multiplicity} at s = ${rep.re.toFixed(3)} introduces polynomial-exponential terms (${rep.multiplicity === 3 ? 't·e^(pt) and t²·e^(pt)' : 't·e^(pt)'}), giving the response an S-shaped initial delay before exponential decay dominates.`,
    });
  }

  // 4. Input signal relationship
  const inputNotes: Record<InputSignalType, string> = {
    impulse: `Under an impulse r(t) = δ(t) (R(s) = 1), the output y(t) directly reveals the system's natural impulse response h(t) = L⁻¹{G(s)}, determined solely by the pole modes without steady-state forcing.`,
    step: `Under a step input u(t) (R(s) = 1/s), a stable system approaches its DC gain scaled by input amplitude (${metrics.steadyStateValue.value}), with steady-state tracking error ${metrics.steadyStateError.value}.`,
    ramp: `Under a ramp input t·u(t) (R(s) = 1/s²), output grows linearly in stable systems. A finite steady-state tracking error (${metrics.steadyStateError.value}) occurs only when DC gain G(0) = 1; otherwise the tracking error diverges linearly.`,
    parabolic: `Under a parabolic acceleration input ½t²·u(t) (R(s) = 1/s³), a system with no poles at s = 0 (Type 0) cannot track quadratic growth without error, producing an unbounded tracking error e(t) = r(t) − y(t).`,
  };
  insights.push({
    title: 'Effect of the Selected Test Signal',
    body: inputNotes[inputType],
  });

  return insights;
}

export function generateComparisonSummary(
  items: { label: string; result: SimulationResult }[],
  inputType: InputSignalType,
): string[] {
  if (items.length < 2) {
    return [
      'Save at least two system configurations to generate a comparative summary.',
    ];
  }

  const lines: string[] = [];

  // Stability summary
  const stableItems = items.filter(
    (it) => it.result.resolved.stability === 'asymptotically_stable',
  );
  const unstableItems = items.filter(
    (it) => it.result.resolved.stability === 'unstable',
  );
  const marginalItems = items.filter(
    (it) => it.result.resolved.stability === 'marginally_stable',
  );

  if (unstableItems.length > 0 || marginalItems.length > 0) {
    const parts: string[] = [];
    if (stableItems.length > 0) {
      parts.push(
        `${stableItems.map((i) => i.label).join(', ')} ${stableItems.length === 1 ? 'is' : 'are'} asymptotically stable`,
      );
    }
    if (marginalItems.length > 0) {
      parts.push(
        `${marginalItems.map((i) => i.label).join(', ')} ${marginalItems.length === 1 ? 'is' : 'are'} marginally stable (sustained modes)`,
      );
    }
    if (unstableItems.length > 0) {
      parts.push(
        `${unstableItems.map((i) => i.label).join(', ')} ${unstableItems.length === 1 ? 'is' : 'are'} unstable (unbounded growth)`,
      );
    }
    lines.push(`Stability contrast: ${parts.join('; ')}.`);
  } else {
    lines.push(
      'All compared systems are asymptotically stable (all poles lie strictly in the left-half s-plane).',
    );
  }

  // Compare dominant pole speeds among stable systems
  if (stableItems.length >= 2) {
    const withDom = stableItems
      .map((it) => ({
        label: it.label,
        order: it.result.resolved.order,
        dist: it.result.resolved.dominantPole?.distanceFromImagAxis ?? 0,
        ts: it.result.metrics.settlingTime.numericValue ?? null,
        os: it.result.metrics.overshoot.numericValue ?? null,
      }))
      .sort((a, b) => b.dist - a.dist);

    const fastestDom = withDom[0];
    const slowestDom = withDom[withDom.length - 1];
    lines.push(
      `Dominant-pole decay speed: ${fastestDom.label} (${fastestDom.order} order) has its dominant pole farthest from the imaginary axis (|σ| = ${fastestDom.dist.toFixed(3)}), while ${slowestDom.label} (${slowestDom.order} order) has the slowest dominant pole (|σ| = ${slowestDom.dist.toFixed(3)}).`,
    );

    if (inputType === 'step') {
      const withTs = withDom.filter((d) => d.ts !== null) as {
        label: string;
        ts: number;
        os: number | null;
      }[];
      if (withTs.length >= 2) {
        withTs.sort((a, b) => a.ts - b.ts);
        lines.push(
          `Settling time (±2%): ${withTs[0].label} settles fastest (${withTs[0].ts.toFixed(3)} s), whereas ${withTs[withTs.length - 1].label} settles slowest (${withTs[withTs.length - 1].ts.toFixed(3)} s).`,
        );
      }

      const oscillatory = withDom.filter((d) => d.os !== null && d.os > 0.01);
      if (oscillatory.length > 0) {
        oscillatory.sort((a, b) => (b.os ?? 0) - (a.os ?? 0));
        lines.push(
          `Oscillation & overshoot: ${oscillatory[0].label} exhibits the largest step overshoot (${oscillatory[0].os!.toFixed(2)}%) due to its complex conjugate poles.`,
        );
      } else {
        lines.push(
          'None of the stable compared systems exhibit step overshoot (all are non-oscillatory / overdamped / 1st-order).',
        );
      }
    }
  }

  return lines;
}
