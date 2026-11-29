import {
  cleanZero,
  ComplexNumber,
  expandCubicFromPoles,
  solveCubic,
  solveQuadratic,
  summarizePoles,
} from './polynomial';
import {
  ComplexPole,
  DampingClass,
  ResolvedSystem,
  StabilityClass,
  StateSpaceModel,
  SystemConfig,
  ValidationIssue,
} from './types';

const IMAG_AXIS_TOL = 1e-5;
const EXTREME_VALUE_WARN = 1e5;

export function classifyStability(poles: ComplexPole[]): {
  stability: StabilityClass;
  reason: string;
} {
  let hasImagAxisPole = false;
  let hasRepeatedImagPole = false;
  let hasRhpPole = false;

  for (const p of poles) {
    if (p.re > IMAG_AXIS_TOL) {
      hasRhpPole = true;
    } else if (Math.abs(p.re) <= IMAG_AXIS_TOL) {
      hasImagAxisPole = true;
      if (p.multiplicity > 1) {
        hasRepeatedImagPole = true;
      }
    }
  }

  if (hasRhpPole) {
    return {
      stability: 'unstable',
      reason:
        'At least one pole lies in the open right-half s-plane (Re(s) > 0), producing an exponentially growing natural mode.',
    };
  }

  if (hasRepeatedImagPole) {
    return {
      stability: 'unstable',
      reason:
        'Repeated poles lie on the imaginary axis (Re(s) = 0, multiplicity ≥ 2), producing secular polynomial growth in the natural response (e.g., t or t·sin(ωt)).',
    };
  }

  if (hasImagAxisPole) {
    return {
      stability: 'marginally_stable',
      reason:
        'No poles lie in the right-half plane, and all poles on the imaginary axis (Re(s) = 0) are simple (multiplicity 1). Note: Marginal internal stability does not imply BIBO stability—bounded inputs at the modal frequency (or a step into a pole at s = 0) produce unbounded outputs.',
    };
  }

  return {
    stability: 'asymptotically_stable',
    reason:
      'All system poles have strictly negative real parts (Re(s) < 0), ensuring all natural modes decay exponentially to zero as t → ∞.',
  };
}

function isFiniteNum(v: number): boolean {
  return typeof v === 'number' && Number.isFinite(v);
}

export function resolveSystem(config: SystemConfig): ResolvedSystem {
  const issues: ValidationIssue[] = [];

  if (config.order === 1) {
    const { K, tau } = config.firstOrder;
    if (!isFiniteNum(K)) {
      issues.push({
        field: 'K',
        message: 'DC gain K must be a valid finite number.',
        severity: 'error',
      });
    }
    if (!isFiniteNum(tau)) {
      issues.push({
        field: 'tau',
        message: 'Time constant τ must be a valid finite number.',
        severity: 'error',
      });
    } else if (Math.abs(tau) < 1e-8) {
      issues.push({
        field: 'tau',
        message: 'Time constant τ cannot be zero (division by zero in p = −1/τ).',
        severity: 'error',
      });
    } else if (Math.abs(tau) > EXTREME_VALUE_WARN || Math.abs(tau) < 1e-4) {
      issues.push({
        field: 'tau',
        message:
          'Extreme time constant τ may require manual simulation duration or higher resolution.',
        severity: 'warning',
      });
    }

    if (issues.some((i) => i.severity === 'error')) {
      return {
        valid: false,
        issues,
        order: 1,
        poles: [],
        rawPoles: [],
        stability: 'unstable',
        stabilityReason: 'Invalid system parameters.',
        dampingClass: 'first_order',
        dampingLabel: 'First-Order',
        stateSpace: null,
        dominantPole: null,
      };
    }

    const a0 = 1 / tau;
    const b0 = K / tau;
    const rawPoles: ComplexNumber[] = [{ re: cleanZero(-a0), im: 0 }];
    const poles = summarizePoles(rawPoles);
    const { stability, reason } = classifyStability(poles);

    const stateSpace: StateSpaceModel = {
      A: [[-a0]],
      B: [1],
      C: [b0],
      D: 0,
      denCoeffs: [1, a0],
      numConstant: b0,
      dcGain: K,
    };

    return {
      valid: true,
      issues,
      order: 1,
      poles,
      rawPoles,
      stability,
      stabilityReason: reason,
      dampingClass: 'first_order',
      dampingLabel:
        tau > 0 ? 'First-Order Exponential Decay' : 'First-Order Unstable Growth',
      stateSpace,
      dominantPole: poles[0] ?? null,
    };
  }

  if (config.order === 2) {
    const { K, wn, zeta } = config.secondOrder;
    if (!isFiniteNum(K)) {
      issues.push({
        field: 'K',
        message: 'DC gain K must be a valid finite number.',
        severity: 'error',
      });
    }
    if (!isFiniteNum(wn) || wn <= 0) {
      issues.push({
        field: 'wn',
        message: 'Natural frequency ωₙ must be strictly positive (ωₙ > 0).',
        severity: 'error',
      });
    } else if (wn > EXTREME_VALUE_WARN || wn < 1e-4) {
      issues.push({
        field: 'wn',
        message:
          'Extreme natural frequency ωₙ may require manual simulation settings.',
        severity: 'warning',
      });
    }
    if (!isFiniteNum(zeta)) {
      issues.push({
        field: 'zeta',
        message: 'Damping ratio ζ must be a valid finite number.',
        severity: 'error',
      });
    } else if (Math.abs(zeta) > 1000) {
      issues.push({
        field: 'zeta',
        message: 'Very large damping ratio |ζ| creates stiff dynamics.',
        severity: 'warning',
      });
    }

    if (issues.some((i) => i.severity === 'error')) {
      return {
        valid: false,
        issues,
        order: 2,
        poles: [],
        rawPoles: [],
        stability: 'unstable',
        stabilityReason: 'Invalid system parameters.',
        dampingClass: 'underdamped',
        dampingLabel: 'Invalid',
        stateSpace: null,
        dominantPole: null,
      };
    }

    const a1 = 2 * zeta * wn;
    const a0 = wn * wn;
    const b0 = K * wn * wn;

    const rawPoles = solveQuadratic(a1, a0);
    const poles = summarizePoles(rawPoles);
    const { stability, reason } = classifyStability(poles);

    let dampingClass: DampingClass;
    let dampingLabel: string;
    if (zeta < -1e-7) {
      dampingClass = 'unstable';
      dampingLabel = 'Unstable (ζ < 0)';
    } else if (Math.abs(zeta) <= 1e-7) {
      dampingClass = 'undamped';
      dampingLabel = 'Undamped (ζ = 0)';
    } else if (zeta < 1 - 1e-7) {
      dampingClass = 'underdamped';
      dampingLabel = 'Underdamped (0 < ζ < 1)';
    } else if (Math.abs(zeta - 1) <= 1e-7) {
      dampingClass = 'critically_damped';
      dampingLabel = 'Critically Damped (ζ = 1)';
    } else {
      dampingClass = 'overdamped';
      dampingLabel = 'Overdamped (ζ > 1)';
    }

    // Controllable canonical form:
    // dx1/dt = x2
    // dx2/dt = -a0*x1 - a1*x2 + r(t)
    // y = b0*x1
    const stateSpace: StateSpaceModel = {
      A: [
        [0, 1],
        [-a0, -a1],
      ],
      B: [0, 1],
      C: [b0, 0],
      D: 0,
      denCoeffs: [1, a1, a0],
      numConstant: b0,
      dcGain: K,
    };

    return {
      valid: true,
      issues,
      order: 2,
      poles,
      rawPoles,
      stability,
      stabilityReason: reason,
      dampingClass,
      dampingLabel,
      stateSpace,
      dominantPole: poles[0] ?? null,
    };
  }

  // Third-order system
  const t3 = config.thirdOrder;
  let a2 = 0;
  let a1 = 0;
  let a0 = 0;
  let b0 = 0;
  let rawPoles: ComplexNumber[] = [];

  if (t3.inputMode === 'polynomial') {
    if (!isFiniteNum(t3.b0)) {
      issues.push({
        field: 'b0',
        message: 'Numerator constant b₀ must be a valid finite number.',
        severity: 'error',
      });
    }
    if (!isFiniteNum(t3.a2)) {
      issues.push({
        field: 'a2',
        message: 'Coefficient a₂ must be a valid finite number.',
        severity: 'error',
      });
    }
    if (!isFiniteNum(t3.a1)) {
      issues.push({
        field: 'a1',
        message: 'Coefficient a₁ must be a valid finite number.',
        severity: 'error',
      });
    }
    if (!isFiniteNum(t3.a0)) {
      issues.push({
        field: 'a0',
        message: 'Coefficient a₀ must be a valid finite number.',
        severity: 'error',
      });
    }

    if (issues.some((i) => i.severity === 'error')) {
      return {
        valid: false,
        issues,
        order: 3,
        poles: [],
        rawPoles: [],
        stability: 'unstable',
        stabilityReason: 'Invalid system parameters.',
        dampingClass: 'third_order_real',
        dampingLabel: 'Invalid',
        stateSpace: null,
        dominantPole: null,
      };
    }

    a2 = t3.a2;
    a1 = t3.a1;
    a0 = t3.a0;
    b0 = t3.b0;
    rawPoles = solveCubic(a2, a1, a0);
  } else {
    // Direct pole configuration
    if (t3.polePattern === 'three_real') {
      if (!isFiniteNum(t3.p1) || !isFiniteNum(t3.p2) || !isFiniteNum(t3.p3)) {
        issues.push({
          field: 'poles',
          message: 'All three real poles must be valid finite numbers.',
          severity: 'error',
        });
      } else {
        rawPoles = [
          { re: t3.p1, im: 0 },
          { re: t3.p2, im: 0 },
          { re: t3.p3, im: 0 },
        ];
      }
    } else {
      if (
        !isFiniteNum(t3.p1) ||
        !isFiniteNum(t3.complexRe) ||
        !isFiniteNum(t3.complexIm)
      ) {
        issues.push({
          field: 'poles',
          message: 'All pole components must be valid finite numbers.',
          severity: 'error',
        });
      } else if (t3.complexIm < 0) {
        issues.push({
          field: 'complexIm',
          message:
            'Imaginary magnitude ω must be non-negative (conjugate pair is σ ± jω).',
          severity: 'error',
        });
      } else {
        rawPoles = [
          { re: t3.p1, im: 0 },
          { re: t3.complexRe, im: t3.complexIm },
          { re: t3.complexRe, im: -t3.complexIm },
        ];
      }
    }

    if (!issues.some((i) => i.severity === 'error')) {
      const expanded = expandCubicFromPoles(rawPoles);
      a2 = expanded.a2;
      a1 = expanded.a1;
      a0 = expanded.a0;

      if (t3.gainMode === 'dc_gain') {
        if (!isFiniteNum(t3.dcGain)) {
          issues.push({
            field: 'dcGain',
            message: 'Desired DC gain K must be a valid finite number.',
            severity: 'error',
          });
        } else if (Math.abs(a0) < 1e-10) {
          issues.push({
            field: 'dcGain',
            message:
              'DC gain G(0) = b₀/a₀ is undefined because a pole lies at s = 0 (a₀ = 0). Switch numerator mode to direct b₀.',
            severity: 'error',
          });
        } else {
          b0 = t3.dcGain * a0;
        }
      } else {
        if (!isFiniteNum(t3.b0)) {
          issues.push({
            field: 'b0',
            message: 'Numerator constant b₀ must be a valid finite number.',
            severity: 'error',
          });
        } else {
          b0 = t3.b0;
        }
      }
    }

    if (issues.some((i) => i.severity === 'error')) {
      return {
        valid: false,
        issues,
        order: 3,
        poles: [],
        rawPoles: [],
        stability: 'unstable',
        stabilityReason: 'Invalid system parameters.',
        dampingClass: 'third_order_real',
        dampingLabel: 'Invalid',
        stateSpace: null,
        dominantPole: null,
      };
    }
  }

  if (Math.abs(a0) < 1e-10) {
    issues.push({
      field: 'a0',
      message:
        'Pole at the origin (a₀ = 0): steady-state DC gain G(0) is undefined.',
      severity: 'warning',
    });
  }

  if (
    Math.abs(a2) > EXTREME_VALUE_WARN ||
    Math.abs(a1) > EXTREME_VALUE_WARN ||
    Math.abs(a0) > EXTREME_VALUE_WARN
  ) {
    issues.push({
      field: 'coefficients',
      message:
        'Very large polynomial coefficients may produce stiff dynamics requiring fine resolution.',
      severity: 'warning',
    });
  }

  const poles = summarizePoles(rawPoles);
  const { stability, reason } = classifyStability(poles);
  const hasComplex = poles.some((p) => Math.abs(p.im) > 1e-7);

  let dampingClass: DampingClass = hasComplex
    ? 'third_order_complex'
    : 'third_order_real';
  let dampingLabel = hasComplex
    ? 'Third-Order (Real + Complex Pair)'
    : 'Third-Order (All Real Poles)';

  if (stability === 'unstable') {
    dampingClass = 'unstable';
    dampingLabel = hasComplex
      ? 'Unstable Third-Order (Oscillatory)'
      : 'Unstable Third-Order (Monotonic)';
  }

  const dcGain = Math.abs(a0) >= 1e-10 ? b0 / a0 : null;

  const stateSpace: StateSpaceModel = {
    A: [
      [0, 1, 0],
      [0, 0, 1],
      [-a0, -a1, -a2],
    ],
    B: [0, 0, 1],
    C: [b0, 0, 0],
    D: 0,
    denCoeffs: [1, a2, a1, a0],
    numConstant: b0,
    dcGain,
  };

  return {
    valid: true,
    issues,
    order: 3,
    poles,
    rawPoles,
    stability,
    stabilityReason: reason,
    dampingClass,
    dampingLabel,
    stateSpace,
    dominantPole: poles[0] ?? null,
  };
}
