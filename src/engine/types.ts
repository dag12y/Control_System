export type SystemOrder = 1 | 2 | 3;

export type InputSignalType = 'impulse' | 'step' | 'ramp' | 'parabolic';

export type ThirdOrderInputMode = 'polynomial' | 'poles';

export type ThirdOrderPolePattern = 'three_real' | 'real_and_complex';

export type ThirdOrderGainMode = 'dc_gain' | 'b0';

export type StabilityClass =
  | 'asymptotically_stable'
  | 'marginally_stable'
  | 'unstable';

export type DampingClass =
  | 'first_order'
  | 'underdamped'
  | 'critically_damped'
  | 'overdamped'
  | 'undamped'
  | 'unstable'
  | 'third_order_real'
  | 'third_order_complex';

export type ResolutionPreset = 'coarse' | 'standard' | 'fine' | 'ultra';

export interface ComplexPole {
  re: number;
  im: number;
  multiplicity: number;
  /** Natural frequency |p| (rad/s) */
  wn: number;
  /** Damping ratio -Re(p)/|p| when |p| > 0 */
  zeta: number | null;
  /** Damped natural frequency |Im(p)| (rad/s) */
  wd: number;
  /** Damping angle from negative real axis (degrees) */
  dampingAngleDeg: number | null;
  /** Distance from imaginary axis |Re(p)| */
  distanceFromImagAxis: number;
}

export interface FirstOrderParams {
  K: number;
  tau: number;
}

export interface SecondOrderParams {
  K: number;
  wn: number;
  zeta: number;
}

export interface ThirdOrderParams {
  inputMode: ThirdOrderInputMode;
  // Polynomial mode: G(s) = b0 / (s^3 + a2*s^2 + a1*s + a0)
  b0: number;
  a2: number;
  a1: number;
  a0: number;
  // Direct pole mode
  polePattern: ThirdOrderPolePattern;
  p1: number; // Real pole 1 (or single real pole in real_and_complex)
  p2: number; // Real pole 2 (when three_real)
  p3: number; // Real pole 3 (when three_real)
  complexRe: number; // Real part of conjugate pair
  complexIm: number; // Positive imaginary magnitude >= 0
  gainMode: ThirdOrderGainMode;
  dcGain: number;
}

export interface SystemConfig {
  id: string;
  name: string;
  order: SystemOrder;
  firstOrder: FirstOrderParams;
  secondOrder: SecondOrderParams;
  thirdOrder: ThirdOrderParams;
}

export interface SimulationSettings {
  inputType: InputSignalType;
  inputAmplitude: number;
  durationMode: 'auto' | 'manual';
  manualDuration: number;
  resolution: ResolutionPreset;
  showReference: boolean;
  showAnnotations: boolean;
}

export interface StateSpaceModel {
  A: number[][];
  B: number[];
  C: number[];
  D: number;
  /** Monic denominator coefficients [1, a_{n-1}, ..., a_0] */
  denCoeffs: number[];
  /** Numerator constant b0 in G(s) = b0 / (s^n + ... + a0) */
  numConstant: number;
  /** Effective DC gain G(0) if defined (a0 !== 0) */
  dcGain: number | null;
}

export interface ValidationIssue {
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface ResolvedSystem {
  valid: boolean;
  issues: ValidationIssue[];
  order: SystemOrder;
  poles: ComplexPole[];
  rawPoles: { re: number; im: number }[];
  stability: StabilityClass;
  stabilityReason: string;
  dampingClass: DampingClass;
  dampingLabel: string;
  stateSpace: StateSpaceModel | null;
  dominantPole: ComplexPole | null;
}

export interface MetricValue {
  label: string;
  value: string;
  unit?: string;
  numericValue?: number | null;
  statusNote?: string;
}

export interface StepAnnotations {
  applicable: boolean;
  finalValue: number | null;
  settlingBandLow: number | null;
  settlingBandHigh: number | null;
  riseTimeStart: number | null;
  riseTimeEnd: number | null;
  riseTimeY10: number | null;
  riseTimeY90: number | null;
  peakTime: number | null;
  peakValue: number | null;
  settlingTime: number | null;
  overshootPercent: number | null;
}

export interface PerformanceMetrics {
  stability: MetricValue;
  order: MetricValue;
  dampingClassification: MetricValue;
  riseTime: MetricValue;
  settlingTime: MetricValue;
  peakTime: MetricValue;
  peakAmplitude: MetricValue;
  overshoot: MetricValue;
  steadyStateValue: MetricValue;
  steadyStateError: MetricValue;
  dominantPole: MetricValue;
  dampedFrequency: MetricValue;
  annotations: StepAnnotations;
}

export interface SimulationResult {
  time: number[];
  output: number[];
  reference: number[];
  error: number[];
  duration: number;
  dt: number;
  steps: number;
  overflowDetected: boolean;
  overflowTime: number | null;
  warningMessage: string | null;
  resolved: ResolvedSystem;
  metrics: PerformanceMetrics;
}

export interface SavedComparisonSystem {
  id: string;
  label: string;
  color: string;
  config: SystemConfig;
}
