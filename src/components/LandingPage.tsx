import { useMemo, useState } from 'react';
import { Activity, Play, SlidersHorizontal } from 'lucide-react';
import { DEFAULT_SYSTEM_CONFIG } from '../engine/presets';
import { runSimulation } from '../engine/simulator';
import type { SimulationSettings, SystemConfig } from '../engine/types';

const dampingCases = [
  { label: 'Light', value: 0.25 },
  { label: 'Moderate', value: 0.5 },
  { label: 'Critical', value: 1 },
];

export function LandingPage({ onStart, settings }: {
  onStart: (config: SystemConfig, settings: SimulationSettings) => void;
  settings: SimulationSettings;
}) {
  const [zeta, setZeta] = useState(0.5);
  const config = useMemo(() => ({
    ...DEFAULT_SYSTEM_CONFIG,
    secondOrder: { ...DEFAULT_SYSTEM_CONFIG.secondOrder, zeta },
  }), [zeta]);
  const previewSettings = useMemo<SimulationSettings>(() => ({
    ...settings, durationMode: 'manual', manualDuration: 8,
  }), [settings]);
  const result = useMemo(() => runSimulation(config, previewSettings), [config, previewSettings]);
  const x = (t: number) => 36 + t * 50;
  const y = (amplitude: number) => 177 - amplitude * 104;
  const stride = Math.max(1, Math.floor(result.time.length / 480));
  const points = result.time.flatMap((t, i) => i % stride === 0 || i === result.time.length - 1
    ? [x(t) + ',' + y(result.output[i])] : []).join(' ');
  return (
    <main id="main-content" className="landing">
      <section className="landing-hero">
        <div className="landing-copy">
          <p className="landing-eyebrow">CONTROL SYSTEMS LAB</p>
          <h1>Shape the<br /><em>response.</em></h1>
          <p className="landing-intro">Explore how pole locations and damping shape a system’s response over time.</p>
          <button className="landing-primary" onClick={() => onStart(config, previewSettings)}><Play size={17} /> Open this experiment</button>
          <p className="landing-meta">Orders 1–3 <span> / </span> Four input signals</p>
        </div>
        <section className="landing-visual" aria-label="Interactive step response">
          <div className="scope-heading"><Activity size={18} /><h2>Step response</h2><span>G(s) · 2nd order</span></div>
          <div className="scope-legend"><span>Output y(t)</span><span>Unit step</span></div>
          <svg viewBox="0 0 450 205" role="img" aria-label={`Step response at damping ratio ${zeta} over 8 seconds`}>
            {[0, 0.5, 1, 1.5].map(v => <g key={v}><line x1="36" x2="436" y1={y(v)} y2={y(v)} /><text x="26" y={y(v)+4} textAnchor="end">{v.toFixed(1)}</text></g>)}
            {[0, 2, 4, 6, 8].map(t => <g key={t}><line x1={x(t)} x2={x(t)} y1="20" y2="177" /><text x={x(t)} y="198" textAnchor="middle">{t}s</text></g>)}
            <path d={`M36 ${y(1)} H436`} stroke="#efb369" strokeDasharray="5 5" fill="none" />
            <polyline points={points} fill="none" stroke="#64ead1" strokeWidth="2.8" strokeLinejoin="round" />
          </svg>
          <div className="scope-tune"><label><SlidersHorizontal size={15}/> Damping</label><div>{dampingCases.map(c => <button key={c.value} aria-pressed={c.value === zeta} onClick={() => setZeta(c.value)}>{c.label}</button>)}</div></div>
          <dl className="scope-stats" aria-live="polite"><div><dt>Damping ratio</dt><dd>{zeta.toFixed(2)}</dd></div><div><dt>Overshoot</dt><dd>{result.metrics.overshoot.numericValue?.toFixed(1)}%</dd></div><div><dt>Final value</dt><dd>{result.metrics.steadyStateValue.numericValue?.toFixed(2)}</dd></div></dl>
        </section>
      </section>
      <section className="landing-note"><h2>What to look for</h2><p>Try light damping and follow the first peak above the dashed line. Switch to critical damping and watch the output approach the same final value without overshooting.</p></section>
    </main>
  );
}
