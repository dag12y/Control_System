import React from 'react';
import { Sliders, Sparkles, Waves } from 'lucide-react';
import { buildMathEquations } from '../engine/katexStrings';
import { formatComplex } from '../engine/polynomial';
import { SYSTEM_PRESETS, SystemPreset } from '../engine/presets';
import {
  InputSignalType,
  ResolutionPreset,
  ResolvedSystem,
  SimulationSettings,
  SystemConfig,
  SystemOrder,
  ThirdOrderGainMode,
  ThirdOrderInputMode,
  ThirdOrderPolePattern,
} from '../engine/types';
import { KaTeXBlock } from './KaTeXBlock';
import { NumericField } from './NumericField';

interface SystemConfigSidebarProps {
  config: SystemConfig;
  resolved: ResolvedSystem;
  settings: SimulationSettings;
  autoDuration: number;
  onChangeConfig: (next: SystemConfig) => void;
  onChangeSettings: (next: SimulationSettings) => void;
}

export const InputSignalPreview: React.FC<{
  type: InputSignalType;
  active: boolean;
}> = ({ type, active }) => {
  const stroke = active
    ? 'stroke-sky-600 dark:stroke-cyan-400'
    : 'stroke-slate-500 dark:stroke-slate-400';

  return (
    <svg
      viewBox="0 0 48 26"
      className="w-11 h-6 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      {/* Baseline axes */}
      <line
        x1="4"
        y1="21"
        x2="44"
        y2="21"
        className="stroke-slate-300 dark:stroke-slate-700"
        strokeWidth="1"
      />
      <line
        x1="10"
        y1="3"
        x2="10"
        y2="23"
        className="stroke-slate-300 dark:stroke-slate-700"
        strokeWidth="1"
      />
      {type === 'impulse' && (
        <>
          <line x1="10" y1="21" x2="10" y2="5" className={stroke} strokeWidth="2" />
          <path d="M7 8 L10 4 L13 8" className={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {type === 'step' && (
        <path
          d="M4 21 H10 V8 H43"
          className={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {type === 'ramp' && (
        <path
          d="M4 21 H10 L43 5"
          className={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {type === 'parabolic' && (
        <path
          d="M4 21 H10 Q28 21 43 4"
          className={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

const INPUT_OPTIONS: {
  type: InputSignalType;
  label: string;
  timeExpr: string;
  laplaceExpr: string;
}[] = [
  {
    type: 'impulse',
    label: 'Impulse',
    timeExpr: 'r(t) = δ(t)',
    laplaceExpr: 'R(s) = 1',
  },
  {
    type: 'step',
    label: 'Step',
    timeExpr: 'r(t) = u(t)',
    laplaceExpr: 'R(s) = 1/s',
  },
  {
    type: 'ramp',
    label: 'Ramp',
    timeExpr: 'r(t) = t·u(t)',
    laplaceExpr: 'R(s) = 1/s²',
  },
  {
    type: 'parabolic',
    label: 'Parabolic',
    timeExpr: 'r(t) = ½t²·u(t)',
    laplaceExpr: 'R(s) = 1/s³',
  },
];

export const SystemConfigSidebar: React.FC<SystemConfigSidebarProps> = ({
  config,
  resolved,
  settings,
  autoDuration,
  onChangeConfig,
  onChangeSettings,
}) => {
  const orderPresets = SYSTEM_PRESETS.filter((p) => p.order === config.order);
  const mathEq = buildMathEquations(
    config,
    resolved,
    settings.inputType,
    settings.inputAmplitude,
  );

  const getFieldError = (field: string): string | undefined =>
    resolved.issues.find((i) => i.field === field && i.severity === 'error')
      ?.message;

  const warnings = resolved.issues.filter((i) => i.severity === 'warning');

  const setOrder = (order: SystemOrder) => {
    onChangeConfig({ ...config, order });
  };

  const applyPreset = (preset: SystemPreset) => {
    onChangeConfig(preset.apply(config));
  };

  const setThirdMode = (inputMode: ThirdOrderInputMode) => {
    // When switching from poles -> polynomial or polynomial -> poles, carry over resolved values when valid
    if (inputMode === 'polynomial' && resolved.valid && resolved.stateSpace) {
      const den = resolved.stateSpace.denCoeffs;
      onChangeConfig({
        ...config,
        thirdOrder: {
          ...config.thirdOrder,
          inputMode,
          b0: resolved.stateSpace.numConstant,
          a2: den[1],
          a1: den[2],
          a0: den[3],
        },
      });
      return;
    }
    if (inputMode === 'poles' && resolved.valid && resolved.rawPoles.length === 3) {
      const complexPole = resolved.rawPoles.find((p) => Math.abs(p.im) > 1e-6);
      const realPoles = resolved.rawPoles.filter((p) => Math.abs(p.im) <= 1e-6);
      if (complexPole && realPoles.length === 1) {
        onChangeConfig({
          ...config,
          thirdOrder: {
            ...config.thirdOrder,
            inputMode,
            polePattern: 'real_and_complex',
            p1: realPoles[0].re,
            complexRe: complexPole.re,
            complexIm: Math.abs(complexPole.im),
            gainMode:
              resolved.stateSpace?.dcGain !== null &&
              resolved.stateSpace?.dcGain !== undefined
                ? 'dc_gain'
                : 'b0',
            dcGain: resolved.stateSpace?.dcGain ?? 1,
            b0: resolved.stateSpace?.numConstant ?? config.thirdOrder.b0,
          },
        });
        return;
      }
      if (realPoles.length === 3) {
        onChangeConfig({
          ...config,
          thirdOrder: {
            ...config.thirdOrder,
            inputMode,
            polePattern: 'three_real',
            p1: realPoles[0].re,
            p2: realPoles[1].re,
            p3: realPoles[2].re,
            gainMode:
              resolved.stateSpace?.dcGain !== null &&
              resolved.stateSpace?.dcGain !== undefined
                ? 'dc_gain'
                : 'b0',
            dcGain: resolved.stateSpace?.dcGain ?? 1,
            b0: resolved.stateSpace?.numConstant ?? config.thirdOrder.b0,
          },
        });
        return;
      }
    }
    onChangeConfig({
      ...config,
      thirdOrder: { ...config.thirdOrder, inputMode },
    });
  };

  return (
    <aside className="space-y-4">
      {/* System Order & Parameters Card */}
      <section className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            System Configuration
          </h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            LTI Model
          </span>
        </div>

        {/* Order Segmented Control */}
        <div
          role="tablist"
          aria-label="System Order"
          className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg"
        >
          {([1, 2, 3] as SystemOrder[]).map((ord) => {
            const active = config.order === ord;
            return (
              <button
                key={ord}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setOrder(ord)}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-cyan-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {ord === 1 ? '1st Order' : ord === 2 ? '2nd Order' : '3rd Order'}
              </button>
            );
          })}
        </div>

        {/* Educational Presets */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
            <span>Educational Presets</span>
          </div>
          <select
            aria-label="Load educational preset"
            value=""
            onChange={(e) => {
              const preset = orderPresets.find((p) => p.id === e.target.value);
              if (preset) applyPreset(preset);
            }}
            className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            <option value="" disabled>
              Select a preset to populate inputs...
            </option>
            {orderPresets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.description}
              </option>
            ))}
          </select>
        </div>

        {/* Live Transfer Function Preview */}
        <div className="px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 overflow-x-auto">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            Transfer Function
          </div>
          <div className="text-sm text-slate-900 dark:text-slate-100">
            <KaTeXBlock tex={mathEq.transferFunctionTex} displayMode />
          </div>
          {resolved.valid && (
            <div className="mt-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-800 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
              {resolved.poles.length === 1 && resolved.poles[0].multiplicity === 1 ? 'Pole: ' : 'Poles: '}
              {resolved.poles
                .map(
                  (p) =>
                    `${formatComplex(p.re, p.im, 3)}${p.multiplicity > 1 ? ` (×${p.multiplicity})` : ''}`,
                )
                .join(', ')}
            </div>
          )}
        </div>

        {/* Order-Specific Parameter Inputs */}
        {config.order === 1 && (
          <div className="space-y-3">
            <NumericField
              id="fo-k"
              label="DC Gain K"
              value={config.firstOrder.K}
              error={getFieldError('K')}
              onChange={(K) =>
                onChangeConfig({
                  ...config,
                  firstOrder: { ...config.firstOrder, K },
                })
              }
            />
            <NumericField
              id="fo-tau"
              label="Time Constant τ"
              unit="s"
              value={config.firstOrder.tau}
              error={getFieldError('tau')}
              hint="Controls response speed. A negative value places the pole in the right-half plane."
              onChange={(tau) =>
                onChangeConfig({
                  ...config,
                  firstOrder: { ...config.firstOrder, tau },
                })
              }
            />
            <label className="block text-xs text-slate-500">Explore time constant (0.1–5 s)
              <input aria-label="Explore time constant" type="range" min="0.1" max="5" step="0.05" value={Math.max(0.1, Math.min(5, config.firstOrder.tau))} onChange={(e) => onChangeConfig({ ...config, firstOrder: { ...config.firstOrder, tau: Number(e.target.value) } })} className="w-full accent-sky-600" />
            </label>
          </div>
        )}

        {config.order === 2 && (
          <div className="space-y-3">
            <NumericField
              id="so-k"
              label="DC Gain K"
              value={config.secondOrder.K}
              error={getFieldError('K')}
              onChange={(K) =>
                onChangeConfig({
                  ...config,
                  secondOrder: { ...config.secondOrder, K },
                })
              }
            />
            <NumericField
              id="so-wn"
              label="Natural Frequency ωₙ"
              unit="rad/s"
              value={config.secondOrder.wn}
              error={getFieldError('wn')}
              hint="Must be strictly positive (ωₙ > 0)."
              onChange={(wn) =>
                onChangeConfig({
                  ...config,
                  secondOrder: { ...config.secondOrder, wn },
                })
              }
            />
            <NumericField
              id="so-zeta"
              label="Damping Ratio ζ"
              value={config.secondOrder.zeta}
              error={getFieldError('zeta')}
              hint={
                resolved.valid
                  ? `Classification: ${resolved.dampingLabel}`
                  : undefined
              }
              onChange={(zeta) =>
                onChangeConfig({
                  ...config,
                  secondOrder: { ...config.secondOrder, zeta },
                })
              }
            />
            <label className="block text-xs text-slate-500">Explore damping (−1 to 2). Lower damping produces more oscillation.
              <input aria-label="Explore damping ratio" type="range" min="-1" max="2" step="0.05" value={Math.max(-1, Math.min(2, config.secondOrder.zeta))} onChange={(e) => onChangeConfig({ ...config, secondOrder: { ...config.secondOrder, zeta: Number(e.target.value) } })} className="w-full accent-sky-600" />
            </label>
          </div>
        )}

        {config.order === 3 && (
          <div className="space-y-3">
            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
              {(
                [
                  { id: 'poles', label: 'Direct Poles' },
                  { id: 'polynomial', label: 'Polynomial' },
                ] as { id: ThirdOrderInputMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setThirdMode(m.id)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    config.thirdOrder.inputMode === m.id
                      ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-cyan-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {config.thirdOrder.inputMode === 'polynomial' ? (
              <div className="grid grid-cols-2 gap-2.5">
                <NumericField
                  id="to-b0"
                  label="Numerator b₀"
                  value={config.thirdOrder.b0}
                  error={getFieldError('b0')}
                  onChange={(b0) =>
                    onChangeConfig({
                      ...config,
                      thirdOrder: { ...config.thirdOrder, b0 },
                    })
                  }
                />
                <NumericField
                  id="to-a2"
                  label="Coeff a₂ (s²)"
                  value={config.thirdOrder.a2}
                  error={getFieldError('a2')}
                  onChange={(a2) =>
                    onChangeConfig({
                      ...config,
                      thirdOrder: { ...config.thirdOrder, a2 },
                    })
                  }
                />
                <NumericField
                  id="to-a1"
                  label="Coeff a₁ (s)"
                  value={config.thirdOrder.a1}
                  error={getFieldError('a1')}
                  onChange={(a1) =>
                    onChangeConfig({
                      ...config,
                      thirdOrder: { ...config.thirdOrder, a1 },
                    })
                  }
                />
                <NumericField
                  id="to-a0"
                  label="Coeff a₀"
                  value={config.thirdOrder.a0}
                  error={getFieldError('a0')}
                  onChange={(a0) =>
                    onChangeConfig({
                      ...config,
                      thirdOrder: { ...config.thirdOrder, a0 },
                    })
                  }
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
                  {(
                    [
                      { id: 'three_real', label: '3 Real Poles' },
                      { id: 'real_and_complex', label: '1 Real + Pair' },
                    ] as { id: ThirdOrderPolePattern; label: string }[]
                  ).map((pat) => (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() =>
                        onChangeConfig({
                          ...config,
                          thirdOrder: {
                            ...config.thirdOrder,
                            polePattern: pat.id,
                          },
                        })
                      }
                      className={`flex-1 py-1 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        config.thirdOrder.polePattern === pat.id
                          ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-cyan-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {pat.label}
                    </button>
                  ))}
                </div>

                {config.thirdOrder.polePattern === 'three_real' ? (
                  <div className="grid grid-cols-3 gap-2">
                    <NumericField
                      id="to-p1"
                      label="Pole p₁"
                      value={config.thirdOrder.p1}
                      onChange={(p1) =>
                        onChangeConfig({
                          ...config,
                          thirdOrder: { ...config.thirdOrder, p1 },
                        })
                      }
                    />
                    <NumericField
                      id="to-p2"
                      label="Pole p₂"
                      value={config.thirdOrder.p2}
                      onChange={(p2) =>
                        onChangeConfig({
                          ...config,
                          thirdOrder: { ...config.thirdOrder, p2 },
                        })
                      }
                    />
                    <NumericField
                      id="to-p3"
                      label="Pole p₃"
                      value={config.thirdOrder.p3}
                      onChange={(p3) =>
                        onChangeConfig({
                          ...config,
                          thirdOrder: { ...config.thirdOrder, p3 },
                        })
                      }
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <NumericField
                      id="to-real1"
                      label="Real p₁"
                      value={config.thirdOrder.p1}
                      onChange={(p1) =>
                        onChangeConfig({
                          ...config,
                          thirdOrder: { ...config.thirdOrder, p1 },
                        })
                      }
                    />
                    <NumericField
                      id="to-cre"
                      label="Pair Re(σ)"
                      value={config.thirdOrder.complexRe}
                      onChange={(complexRe) =>
                        onChangeConfig({
                          ...config,
                          thirdOrder: { ...config.thirdOrder, complexRe },
                        })
                      }
                    />
                    <NumericField
                      id="to-cim"
                      label="Pair Im(ω)"
                      value={config.thirdOrder.complexIm}
                      error={getFieldError('complexIm')}
                      onChange={(complexIm) =>
                        onChangeConfig({
                          ...config,
                          thirdOrder: { ...config.thirdOrder, complexIm },
                        })
                      }
                    />
                  </div>
                )}

                <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Numerator Specification
                    </span>
                    <div className="inline-flex rounded-md bg-slate-100 dark:bg-slate-800 p-0.5">
                      {(
                        [
                          { id: 'dc_gain', label: 'DC Gain K' },
                          { id: 'b0', label: 'Constant b₀' },
                        ] as { id: ThirdOrderGainMode; label: string }[]
                      ).map((gm) => (
                        <button
                          key={gm.id}
                          type="button"
                          onClick={() =>
                            onChangeConfig({
                              ...config,
                              thirdOrder: {
                                ...config.thirdOrder,
                                gainMode: gm.id,
                              },
                            })
                          }
                          className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${
                            config.thirdOrder.gainMode === gm.id
                              ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-cyan-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {gm.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {config.thirdOrder.gainMode === 'dc_gain' ? (
                    <NumericField
                      id="to-dcgain"
                      label="Desired DC Gain K"
                      value={config.thirdOrder.dcGain}
                      error={getFieldError('dcGain')}
                      onChange={(dcGain) =>
                        onChangeConfig({
                          ...config,
                          thirdOrder: { ...config.thirdOrder, dcGain },
                        })
                      }
                    />
                  ) : (
                    <NumericField
                      id="to-b0-direct"
                      label="Numerator Constant b₀"
                      value={config.thirdOrder.b0}
                      error={getFieldError('b0')}
                      onChange={(b0) =>
                        onChangeConfig({
                          ...config,
                          thirdOrder: { ...config.thirdOrder, b0 },
                        })
                      }
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {warnings.length > 0 && (
          <div className="space-y-1">
            {warnings.map((w, idx) => (
              <p
                key={idx}
                className="text-xs px-2.5 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60"
              >
                {w.message}
              </p>
            ))}
          </div>
        )}
      </section>

      {/* Standard Test Input Signals Card */}
      <section className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Waves className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Test Input Signal
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            r(t)
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {INPUT_OPTIONS.map((opt) => {
            const active = settings.inputType === opt.type;
            return (
              <button
                key={opt.type}
                type="button"
                onClick={() =>
                  onChangeSettings({ ...settings, inputType: opt.type })
                }
                className={`text-left p-2.5 rounded-lg border transition-colors flex flex-col gap-1.5 ${
                  active
                    ? 'border-sky-600 dark:border-cyan-500 bg-sky-50/70 dark:bg-cyan-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-xs font-semibold ${
                      active
                        ? 'text-sky-700 dark:text-cyan-300'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </span>
                  <InputSignalPreview type={opt.type} active={active} />
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 leading-tight">
                  <div>{opt.timeExpr}</div>
                  <div>{opt.laplaceExpr}</div>
                </div>
              </button>
            );
          })}
        </div>

        <NumericField
          id="input-amp"
          label="Input Amplitude"
          value={settings.inputAmplitude}
          error={
            !Number.isFinite(settings.inputAmplitude)
              ? 'Input amplitude must be a valid finite number.'
              : undefined
          }
          onChange={(inputAmplitude) =>
            onChangeSettings({ ...settings, inputAmplitude })
          }
        />
      </section>

      {/* Simulation Settings Card */}
      <details className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <summary className="cursor-pointer text-sm font-semibold">Advanced settings</summary>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Simulation Settings
            </h2>
          </div>
        </div>

        {/* Duration Mode */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Simulation Horizon
            </span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {settings.durationMode === 'auto'
                ? `Auto (${autoDuration} s)`
                : 'Manual'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            {(['auto', 'manual'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() =>
                  onChangeSettings({
                    ...settings,
                    durationMode: mode,
                    manualDuration:
                      mode === 'manual' ? autoDuration : settings.manualDuration,
                  })
                }
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors ${
                  settings.durationMode === mode
                    ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-cyan-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {mode === 'auto' ? 'Automatic' : 'Manual'}
              </button>
            ))}
          </div>

          {settings.durationMode === 'manual' && (
            <NumericField
              id="sim-duration"
              label="Duration T"
              unit="s"
              value={settings.manualDuration}
              error={
                !Number.isFinite(settings.manualDuration) ||
                settings.manualDuration <= 0
                  ? 'Duration must be strictly positive (0 < T ≤ 1000 s).'
                  : undefined
              }
              onChange={(manualDuration) =>
                onChangeSettings({ ...settings, manualDuration })
              }
            />
          )}
        </div>

        {/* Numerical Resolution */}
        <div className="space-y-1">
          <label
            htmlFor="sim-resolution"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Numerical Resolution (RK4 Step)
          </label>
          <select
            id="sim-resolution"
            value={settings.resolution}
            onChange={(e) =>
              onChangeSettings({
                ...settings,
                resolution: e.target.value as ResolutionPreset,
              })
            }
            className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            <option value="coarse">Coarse (Fast)</option>
            <option value="standard">Standard (Balanced)</option>
            <option value="fine">Fine (High Precision)</option>
            <option value="ultra">Ultra Fine (Stiff Systems)</option>
          </select>
        </div>

        {/* Visibility Toggles */}
        <div className="pt-1 space-y-2 border-t border-slate-100 dark:border-slate-800">
          <label className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <span>Show Reference Input r(t)</span>
            <input
              type="checkbox"
              checked={settings.showReference}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  showReference: e.target.checked,
                })
              }
              className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <span>Show Step Metric Annotations</span>
            <input
              type="checkbox"
              checked={settings.showAnnotations}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  showAnnotations: e.target.checked,
                })
              }
              className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
          </label>
        </div>
      </details>
    </aside>
  );
};
