import { formatComplex } from './polynomial';
import {
  InputSignalType,
  PerformanceMetrics,
  ResolvedSystem,
  StepAnnotations,
} from './types';

function interpolateCrossing(
  t1: number,
  y1: number,
  t2: number,
  y2: number,
  target: number,
): number {
  if (Math.abs(y2 - y1) < 1e-15) return t1;
  const frac = (target - y1) / (y2 - y1);
  return t1 + Math.max(0, Math.min(1, frac)) * (t2 - t1);
}

function findFirstCrossing(
  time: number[],
  output: number[],
  target: number,
  positiveDir: boolean,
): number | null {
  for (let i = 1; i < time.length; i++) {
    const yPrev = output[i - 1];
    const yCurr = output[i];
    if (positiveDir) {
      if (yPrev < target && yCurr >= target) {
        return interpolateCrossing(time[i - 1], yPrev, time[i], yCurr, target);
      }
    } else {
      if (yPrev > target && yCurr <= target) {
        return interpolateCrossing(time[i - 1], yPrev, time[i], yCurr, target);
      }
    }
  }
  return null;
}

function computeNumericalSettlingTime(
  time: number[],
  output: number[],
  yss: number,
  band: number,
): { settled: boolean; settlingTime: number | null } {
  if (time.length < 10) return { settled: false, settlingTime: null };
  const n = time.length;

  // Check if final portion of simulation is inside the ±2% band
  const tailStart = Math.max(0, Math.floor(n * 0.92));
  let tailInside = true;
  for (let i = tailStart; i < n; i++) {
    if (Math.abs(output[i] - yss) > band) {
      tailInside = false;
      break;
    }
  }
  if (!tailInside) {
    return { settled: false, settlingTime: null };
  }

  // Also ensure the trajectory isn't merely passing slowly through the band
  const tailRange =
    Math.max(...output.slice(tailStart)) - Math.min(...output.slice(tailStart));
  if (tailRange > band * 0.9 && Math.abs(output[n - 1] - output[tailStart]) > band * 0.5) {
    return { settled: false, settlingTime: null };
  }

  // Scan backward from end to find the last sample outside the band
  for (let i = n - 1; i >= 1; i--) {
    if (Math.abs(output[i] - yss) > band) {
      // Last exit was between i and i + 1 (or at i if i === n-1)
      if (i + 1 < n) {
        const target =
          output[i] > yss ? yss + band : yss - band;
        const tCross = interpolateCrossing(
          time[i],
          output[i],
          time[i + 1],
          output[i + 1],
          target,
        );
        return { settled: true, settlingTime: tCross };
      }
      return { settled: false, settlingTime: null };
    }
  }

  return { settled: true, settlingTime: time[0] };
}

function computeSteadyStateForInput(
  resolved: ResolvedSystem,
  inputType: InputSignalType,
  amplitude: number,
): {
  ssValueText: string;
  ssValueNum: number | null;
  ssErrorText: string;
  ssErrorNum: number | null;
} {
  if (!resolved.valid || !resolved.stateSpace) {
    return {
      ssValueText: 'Not applicable',
      ssValueNum: null,
      ssErrorText: 'Not applicable',
      ssErrorNum: null,
    };
  }

  if (Math.abs(amplitude) < 1e-12) {
    return {
      ssValueText: '0.000',
      ssValueNum: 0,
      ssErrorText: '0.000',
      ssErrorNum: 0,
    };
  }

  if (resolved.stability === 'unstable') {
    return {
      ssValueText: 'Unbounded',
      ssValueNum: null,
      ssErrorText: 'Unbounded',
      ssErrorNum: null,
    };
  }

  const ss = resolved.stateSpace;
  const den = ss.denCoeffs; // [1, ..., a1, a0]
  const a0 = den[den.length - 1];
  const a1 = den.length >= 2 ? den[den.length - 2] : 1;
  const b0 = ss.numConstant;

  // Check if marginally stable
  if (resolved.stability === 'marginally_stable') {
    const hasOriginPole = resolved.poles.some(
      (p) => Math.abs(p.re) <= 1e-5 && Math.abs(p.im) <= 1e-5,
    );
    const hasOscillatoryImagPole = resolved.poles.some(
      (p) => Math.abs(p.re) <= 1e-5 && Math.abs(p.im) > 1e-5,
    );

    if (hasOscillatoryImagPole) {
      if (inputType === 'ramp' || inputType === 'parabolic') {
        return {
          ssValueText: 'Unbounded',
          ssValueNum: null,
          ssErrorText: 'Unbounded',
          ssErrorNum: null,
        };
      }
      return {
        ssValueText: 'Nonexistent (oscillatory)',
        ssValueNum: null,
        ssErrorText: 'Nonexistent (oscillatory)',
        ssErrorNum: null,
      };
    }

    if (hasOriginPole) {
      // Simple pole at s = 0, remaining poles in LHP
      if (inputType === 'impulse') {
        // lim s * G(s) * A = A * b0 / a1
        const val = (amplitude * b0) / a1;
        return {
          ssValueText: val.toFixed(4),
          ssValueNum: val,
          ssErrorText: (-val).toFixed(4),
          ssErrorNum: -val,
        };
      }
      return {
        ssValueText: 'Unbounded',
        ssValueNum: null,
        ssErrorText: 'Unbounded',
        ssErrorNum: null,
      };
    }
  }

  // Asymptotically stable system (all poles strictly in LHP, a0 !== 0)
  const kDc = b0 / a0;

  if (inputType === 'impulse') {
    return {
      ssValueText: '0.000',
      ssValueNum: 0,
      ssErrorText: '0.000',
      ssErrorNum: 0,
    };
  }

  if (inputType === 'step') {
    const yss = amplitude * kDc;
    const ess = amplitude * (1 - kDc);
    return {
      ssValueText: yss.toFixed(4),
      ssValueNum: yss,
      ssErrorText: ess.toFixed(4),
      ssErrorNum: ess,
    };
  }

  if (inputType === 'ramp') {
    // y(t) grows linearly with slope kDc * amplitude -> unbounded output
    // Tracking error e(t) = r(t) - y(t): finite iff kDc === 1
    if (Math.abs(kDc - 1) < 1e-6) {
      // G(s) = 1 + G'(0)s + ..., G'(0) = -a1 / a0 => ess = amplitude * a1 / a0
      const ess = (amplitude * a1) / a0;
      return {
        ssValueText: 'Unbounded (ramp)',
        ssValueNum: null,
        ssErrorText: ess.toFixed(4),
        ssErrorNum: ess,
      };
    }
    return {
      ssValueText: 'Unbounded (ramp)',
      ssValueNum: null,
      ssErrorText: 'Infinite (|e(t)| → ∞)',
      ssErrorNum: null,
    };
  }

  // Parabolic: r(t) = 0.5 * A * t^2
  // For all-pole G(s) with b0 != 0 and LHP poles, a1 > 0, so G'(0) != 0 => |e(t)| -> ∞
  return {
    ssValueText: 'Unbounded (parabolic)',
    ssValueNum: null,
    ssErrorText: 'Infinite (|e(t)| → ∞)',
    ssErrorNum: null,
  };
}

export function computePerformanceMetrics(
  resolved: ResolvedSystem,
  inputType: InputSignalType,
  amplitude: number,
  time: number[],
  output: number[],
  _error: number[],
): PerformanceMetrics {
  const emptyAnnotations: StepAnnotations = {
    applicable: false,
    finalValue: null,
    settlingBandLow: null,
    settlingBandHigh: null,
    riseTimeStart: null,
    riseTimeEnd: null,
    riseTimeY10: null,
    riseTimeY90: null,
    peakTime: null,
    peakValue: null,
    settlingTime: null,
    overshootPercent: null,
  };

  const stabilityLabel =
    resolved.stability === 'asymptotically_stable'
      ? 'Asymptotically Stable'
      : resolved.stability === 'marginally_stable'
        ? 'Marginally Stable'
        : 'Unstable';

  const orderText =
    resolved.order === 1
      ? '1st Order'
      : resolved.order === 2
        ? '2nd Order'
        : '3rd Order';

  const dom = resolved.dominantPole;
  const dominantPoleText = dom
    ? `${formatComplex(dom.re, dom.im, 3)}${dom.multiplicity > 1 ? ` (×${dom.multiplicity})` : ''}`
    : '—';

  const maxWd = resolved.poles.reduce((m, p) => Math.max(m, p.wd), 0);
  const dampedFreqText =
    maxWd > 1e-6 ? `${maxWd.toFixed(4)}` : '0 (Non-oscillatory)';

  const ssInfo = computeSteadyStateForInput(resolved, inputType, amplitude);

  const notApplicableMetric = (label: string, note?: string) => ({
    label,
    value: 'Not applicable',
    numericValue: null,
    statusNote: note,
  });

  if (!resolved.valid || time.length < 2) {
    return {
      stability: { label: 'Stability', value: stabilityLabel },
      order: { label: 'System Order', value: orderText },
      dampingClassification: {
        label: 'Classification',
        value: resolved.dampingLabel,
      },
      riseTime: notApplicableMetric('Rise Time (10–90%)'),
      settlingTime: notApplicableMetric('Settling Time (±2%)'),
      peakTime: notApplicableMetric('Peak Time'),
      peakAmplitude: notApplicableMetric('Peak Amplitude'),
      overshoot: notApplicableMetric('Overshoot'),
      steadyStateValue: {
        label: 'Steady-State Value',
        value: ssInfo.ssValueText,
        numericValue: ssInfo.ssValueNum,
      },
      steadyStateError: {
        label: 'Steady-State Error',
        value: ssInfo.ssErrorText,
        numericValue: ssInfo.ssErrorNum,
      },
      dominantPole: { label: 'Dominant Pole', value: dominantPoleText },
      dampedFrequency: {
        label: 'Damped Frequency ωd',
        value: dampedFreqText,
        unit: maxWd > 1e-6 ? 'rad/s' : undefined,
      },
      annotations: emptyAnnotations,
    };
  }

  // Non-step inputs: do not report conventional step-response transient metrics
  if (inputType !== 'step') {
    const doesNotSettle =
      resolved.stability === 'unstable' ||
      (resolved.stability === 'marginally_stable' &&
        (inputType === 'impulse'
          ? resolved.poles.some((p) => p.wd > 1e-5)
          : true));

    return {
      stability: { label: 'Stability', value: stabilityLabel },
      order: { label: 'System Order', value: orderText },
      dampingClassification: {
        label: 'Classification',
        value: resolved.dampingLabel,
      },
      riseTime: notApplicableMetric(
        'Rise Time (10–90%)',
        'Defined for step inputs',
      ),
      settlingTime:
        resolved.stability === 'unstable'
          ? { label: 'Settling Time (±2%)', value: 'Does not settle' }
          : doesNotSettle
            ? { label: 'Settling Time (±2%)', value: 'Does not settle' }
            : notApplicableMetric('Settling Time (±2%)', 'Defined for step inputs'),
      peakTime: notApplicableMetric('Peak Time', 'Defined for step inputs'),
      peakAmplitude: notApplicableMetric(
        'Peak Amplitude',
        'Defined for step inputs',
      ),
      overshoot: notApplicableMetric('Overshoot', 'Defined for step inputs'),
      steadyStateValue: {
        label: 'Steady-State Value',
        value: ssInfo.ssValueText,
        numericValue: ssInfo.ssValueNum,
      },
      steadyStateError: {
        label: 'Steady-State Error',
        value: ssInfo.ssErrorText,
        numericValue: ssInfo.ssErrorNum,
      },
      dominantPole: { label: 'Dominant Pole', value: dominantPoleText },
      dampedFrequency: {
        label: 'Damped Frequency ωd',
        value: dampedFreqText,
        unit: maxWd > 1e-6 ? 'rad/s' : undefined,
      },
      annotations: emptyAnnotations,
    };
  }

  // Step input on Unstable or Marginally Stable systems
  if (resolved.stability === 'unstable') {
    return {
      stability: { label: 'Stability', value: stabilityLabel },
      order: { label: 'System Order', value: orderText },
      dampingClassification: {
        label: 'Classification',
        value: resolved.dampingLabel,
      },
      riseTime: notApplicableMetric('Rise Time (10–90%)', 'System is unstable'),
      settlingTime: { label: 'Settling Time (±2%)', value: 'Does not settle' },
      peakTime: notApplicableMetric('Peak Time', 'Unbounded response'),
      peakAmplitude: { label: 'Peak Amplitude', value: 'Unbounded' },
      overshoot: notApplicableMetric('Overshoot', 'No finite final value'),
      steadyStateValue: { label: 'Steady-State Value', value: 'Unbounded' },
      steadyStateError: { label: 'Steady-State Error', value: 'Unbounded' },
      dominantPole: { label: 'Dominant Pole', value: dominantPoleText },
      dampedFrequency: {
        label: 'Damped Frequency ωd',
        value: dampedFreqText,
        unit: maxWd > 1e-6 ? 'rad/s' : undefined,
      },
      annotations: emptyAnnotations,
    };
  }

  if (resolved.stability === 'marginally_stable') {
    const hasOrigin = resolved.poles.some(
      (p) => Math.abs(p.re) <= 1e-5 && Math.abs(p.im) <= 1e-5,
    );
    return {
      stability: { label: 'Stability', value: stabilityLabel },
      order: { label: 'System Order', value: orderText },
      dampingClassification: {
        label: 'Classification',
        value: resolved.dampingLabel,
      },
      riseTime: notApplicableMetric('Rise Time (10–90%)', 'No finite steady state'),
      settlingTime: { label: 'Settling Time (±2%)', value: 'Does not settle' },
      peakTime: notApplicableMetric(
        'Peak Time',
        hasOrigin ? 'Unbounded ramp growth' : 'Periodic sustained peaks',
      ),
      peakAmplitude: {
        label: 'Peak Amplitude',
        value: hasOrigin
          ? 'Unbounded'
          : `${Math.max(...output.map(Math.abs)).toFixed(4)} (periodic)`,
      },
      overshoot: notApplicableMetric('Overshoot', 'No finite steady state'),
      steadyStateValue: {
        label: 'Steady-State Value',
        value: ssInfo.ssValueText,
      },
      steadyStateError: {
        label: 'Steady-State Error',
        value: ssInfo.ssErrorText,
      },
      dominantPole: { label: 'Dominant Pole', value: dominantPoleText },
      dampedFrequency: {
        label: 'Damped Frequency ωd',
        value: dampedFreqText,
        unit: maxWd > 1e-6 ? 'rad/s' : undefined,
      },
      annotations: emptyAnnotations,
    };
  }

  // Step input on Asymptotically Stable system
  const yss = ssInfo.ssValueNum ?? 0;
  const duration = time[time.length - 1];

  if (Math.abs(yss) < 1e-10) {
    return {
      stability: { label: 'Stability', value: stabilityLabel },
      order: { label: 'System Order', value: orderText },
      dampingClassification: {
        label: 'Classification',
        value: resolved.dampingLabel,
      },
      riseTime: notApplicableMetric('Rise Time (10–90%)', 'Zero steady-state gain'),
      settlingTime: { label: 'Settling Time (±2%)', value: '0.000', unit: 's' },
      peakTime: notApplicableMetric('Peak Time'),
      peakAmplitude: { label: 'Peak Amplitude', value: '0.000' },
      overshoot: notApplicableMetric('Overshoot'),
      steadyStateValue: { label: 'Steady-State Value', value: '0.000', numericValue: 0 },
      steadyStateError: {
        label: 'Steady-State Error',
        value: ssInfo.ssErrorText,
        numericValue: ssInfo.ssErrorNum,
      },
      dominantPole: { label: 'Dominant Pole', value: dominantPoleText },
      dampedFrequency: {
        label: 'Damped Frequency ωd',
        value: dampedFreqText,
        unit: maxWd > 1e-6 ? 'rad/s' : undefined,
      },
      annotations: emptyAnnotations,
    };
  }

  const positiveDir = yss > 0;
  const y10 = 0.1 * yss;
  const y90 = 0.9 * yss;

  // Rise time (10%-90%)
  const t10 = findFirstCrossing(time, output, y10, positiveDir);
  const t90 = findFirstCrossing(time, output, y90, positiveDir);
  const riseTimeNum =
    t10 !== null && t90 !== null && t90 >= t10 ? t90 - t10 : null;

  // Settling time (±2% criterion)
  const band = 0.02 * Math.abs(yss);
  const settlingCheck = computeNumericalSettlingTime(time, output, yss, band);

  // Peak amplitude and overshoot in direction of yss
  let peakVal = output[0];
  let peakIdx = 0;
  for (let i = 1; i < output.length; i++) {
    if (positiveDir ? output[i] > peakVal : output[i] < peakVal) {
      peakVal = output[i];
      peakIdx = i;
    }
  }

  // Check if genuine overshoot exists beyond final value
  const rawOvershoot = positiveDir
    ? ((peakVal - yss) / yss) * 100
    : ((yss - peakVal) / Math.abs(yss)) * 100;

  let hasOvershoot = rawOvershoot > 1e-4;
  let peakTimeNum: number | null = hasOvershoot ? time[peakIdx] : null;
  let overshootNum: number = hasOvershoot ? rawOvershoot : 0;

  // Use exact analytical formulas for 1st-order & 2nd-order underdamped when inside window
  if (resolved.order === 1 && resolved.poles.length === 1) {
    const tau = -1 / resolved.poles[0].re;
    const analyticalTr = tau * Math.log(9);
    const analyticalTs = -tau * Math.log(0.02);
    hasOvershoot = false;
    overshootNum = 0;
    peakTimeNum = null;

    const trWithin = analyticalTr <= duration && riseTimeNum !== null;
    const tsWithin = analyticalTs <= duration && settlingCheck.settled;

    return {
      stability: { label: 'Stability', value: stabilityLabel },
      order: { label: 'System Order', value: orderText },
      dampingClassification: {
        label: 'Classification',
        value: resolved.dampingLabel,
      },
      riseTime: trWithin
        ? {
            label: 'Rise Time (10–90%)',
            value: analyticalTr.toFixed(3),
            unit: 's',
            numericValue: analyticalTr,
          }
        : {
            label: 'Rise Time (10–90%)',
            value: 'Not reached within simulation window',
            numericValue: null,
          },
      settlingTime: tsWithin
        ? {
            label: 'Settling Time (±2%)',
            value: analyticalTs.toFixed(3),
            unit: 's',
            numericValue: analyticalTs,
          }
        : {
            label: 'Settling Time (±2%)',
            value: 'Not reached within simulation window',
            numericValue: null,
          },
      peakTime: {
        label: 'Peak Time',
        value: 'Not applicable',
        statusNote: 'First-order response is monotonic',
      },
      peakAmplitude: {
        label: 'Peak Amplitude',
        value: yss.toFixed(4),
        numericValue: yss,
        statusNote: 'Asymptotic final value',
      },
      overshoot: {
        label: 'Overshoot',
        value: '0.00',
        unit: '%',
        numericValue: 0,
      },
      steadyStateValue: {
        label: 'Steady-State Value',
        value: yss.toFixed(4),
        numericValue: yss,
      },
      steadyStateError: {
        label: 'Steady-State Error',
        value: ssInfo.ssErrorText,
        numericValue: ssInfo.ssErrorNum,
      },
      dominantPole: { label: 'Dominant Pole', value: dominantPoleText },
      dampedFrequency: {
        label: 'Damped Frequency ωd',
        value: '0 (Non-oscillatory)',
      },
      annotations: {
        applicable: true,
        finalValue: yss,
        settlingBandLow: yss - band,
        settlingBandHigh: yss + band,
        riseTimeStart: trWithin ? t10 : null,
        riseTimeEnd: trWithin ? t90 : null,
        riseTimeY10: trWithin ? y10 : null,
        riseTimeY90: trWithin ? y90 : null,
        peakTime: null,
        peakValue: null,
        settlingTime: tsWithin ? analyticalTs : null,
        overshootPercent: 0,
      },
    };
  }

  // 2nd-order underdamped exact analytical peak time & overshoot when within window
  if (
    resolved.order === 2 &&
    resolved.dampingClass === 'underdamped' &&
    resolved.poles.length > 0
  ) {
    const p = resolved.poles[0];
    const zeta = p.zeta ?? 0;
    const wd = p.wd;
    const analyticalTp = Math.PI / wd;
    const analyticalOS =
      100 * Math.exp((-zeta * Math.PI) / Math.sqrt(1 - zeta * zeta));
    const analyticalPeak =
      yss >= 0 ? yss * (1 + analyticalOS / 100) : yss * (1 + analyticalOS / 100);

    if (analyticalTp <= duration) {
      peakTimeNum = analyticalTp;
      overshootNum = analyticalOS;
      peakVal = analyticalPeak;
      hasOvershoot = true;
    }
  } else if (
    resolved.order === 2 &&
    (resolved.dampingClass === 'critically_damped' ||
      resolved.dampingClass === 'overdamped')
  ) {
    hasOvershoot = false;
    overshootNum = 0;
    peakTimeNum = null;
  }

  return {
    stability: { label: 'Stability', value: stabilityLabel },
    order: { label: 'System Order', value: orderText },
    dampingClassification: {
      label: 'Classification',
      value: resolved.dampingLabel,
    },
    riseTime:
      riseTimeNum !== null
        ? {
            label: 'Rise Time (10–90%)',
            value: riseTimeNum.toFixed(3),
            unit: 's',
            numericValue: riseTimeNum,
          }
        : {
            label: 'Rise Time (10–90%)',
            value: 'Not reached within simulation window',
            numericValue: null,
          },
    settlingTime: settlingCheck.settled && settlingCheck.settlingTime !== null
      ? {
          label: 'Settling Time (±2%)',
          value: settlingCheck.settlingTime.toFixed(3),
          unit: 's',
          numericValue: settlingCheck.settlingTime,
        }
      : {
          label: 'Settling Time (±2%)',
          value: 'Not reached within simulation window',
          numericValue: null,
        },
    peakTime:
      hasOvershoot && peakTimeNum !== null
        ? {
            label: 'Peak Time',
            value: peakTimeNum.toFixed(3),
            unit: 's',
            numericValue: peakTimeNum,
          }
        : {
            label: 'Peak Time',
            value: 'Not applicable',
            statusNote: 'No overshoot',
          },
    peakAmplitude: hasOvershoot
      ? {
          label: 'Peak Amplitude',
          value: peakVal.toFixed(4),
          numericValue: peakVal,
        }
      : {
          label: 'Peak Amplitude',
          value: yss.toFixed(4),
          numericValue: yss,
          statusNote: 'Monotonic final value',
        },
    overshoot: {
      label: 'Overshoot',
      value: overshootNum.toFixed(2),
      unit: '%',
      numericValue: overshootNum,
    },
    steadyStateValue: {
      label: 'Steady-State Value',
      value: yss.toFixed(4),
      numericValue: yss,
    },
    steadyStateError: {
      label: 'Steady-State Error',
      value: ssInfo.ssErrorText,
      numericValue: ssInfo.ssErrorNum,
    },
    dominantPole: { label: 'Dominant Pole', value: dominantPoleText },
    dampedFrequency: {
      label: 'Damped Frequency ωd',
      value: dampedFreqText,
      unit: maxWd > 1e-6 ? 'rad/s' : undefined,
    },
    annotations: {
      applicable: true,
      finalValue: yss,
      settlingBandLow: yss - band,
      settlingBandHigh: yss + band,
      riseTimeStart: t10,
      riseTimeEnd: t90,
      riseTimeY10: y10,
      riseTimeY90: y90,
      peakTime: hasOvershoot ? peakTimeNum : null,
      peakValue: hasOvershoot ? peakVal : null,
      settlingTime: settlingCheck.settled ? settlingCheck.settlingTime : null,
      overshootPercent: overshootNum,
    },
  };
}
