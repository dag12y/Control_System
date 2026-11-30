import { SimulationSettings, SystemConfig, SystemOrder, InputSignalType } from '../engine/types';

import { InputSignalPreview } from './SystemConfigSidebar';

interface Props {
  config: SystemConfig;
  settings: SimulationSettings;
  onChangeConfig: (config: SystemConfig) => void;
  onChangeSettings: (settings: SimulationSettings) => void;
}

const signals: { type: InputSignalType; name: string; description: string }[] = [
  { type: 'step', name: 'Step', description: 'A sudden change that stays' },
  { type: 'impulse', name: 'Impulse', description: 'A quick tap' },
  { type: 'ramp', name: 'Ramp', description: 'A steady increase' },
  { type: 'parabolic', name: 'Parabolic', description: 'An accelerating increase' },
];

export function BeginnerControls({ config, settings, onChangeConfig, onChangeSettings }: Props) {
  const first = config.order === 1;
  const parameter = first ? config.firstOrder.tau : config.secondOrder.zeta;
  const magnitude = first ? Math.abs(parameter) : parameter;
  const min = first ? Math.min(0.05, magnitude) : Math.min(0, magnitude);
  const max = Math.max(first ? 5 : 2, magnitude);
  function tune(value: number) {
    onChangeConfig(first
      ? { ...config, firstOrder: { ...config.firstOrder, tau: parameter < 0 ? -value : value } }
      : { ...config, secondOrder: { ...config.secondOrder, zeta: value } });
  }
  return <aside className="guided-controls">
    <section>
      <h3>System order</h3>
      <div className="order-picker">{([1, 2, 3] as SystemOrder[]).map(order =>
        <button key={order} aria-pressed={config.order === order} onClick={() => onChangeConfig({ ...config, order })}>
          {['First', 'Second', 'Third'][order - 1]}
        </button>)}</div>
      {config.order < 3 ? <div className="tuner">
        <label htmlFor="guided-tuning">{first ? (parameter < 0 ? 'Growth time scale' : 'Time constant') : 'Damping ratio'}<output>{magnitude.toFixed(2)}{first && ' s'}</output></label>
        <input id="guided-tuning" type="range" min={min} max={max} step="0.01" value={magnitude} onChange={e => tune(Number(e.target.value))} />
        <p>{first ? (parameter < 0 ? 'Increase the time scale to slow the divergence.' : 'A larger time constant gives a slower response.') : 'At a damping ratio of 1, the step response reaches its target without oscillating.'}</p>
      </div> : <p className="control-hint">Open Advanced to set the three poles or enter polynomial coefficients.</p>}
    </section>
    <section>
      <h3>Input signal</h3>
      <div className="signal-picker">{signals.map(signal =>
        <button key={signal.type} aria-pressed={settings.inputType === signal.type} onClick={() => onChangeSettings({ ...settings, inputType: signal.type })}>
          <InputSignalPreview type={signal.type} active={settings.inputType === signal.type} />
          <strong>{signal.name}</strong><small>{signal.description}</small>
        </button>)}</div>
    </section>
  </aside>;
}
