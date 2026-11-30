import React, { useState } from 'react';
import { MetricValue, PerformanceMetrics } from '../engine/types';

interface PerformanceMetricsGridProps {
  metrics: PerformanceMetrics;
}

export const PerformanceMetricsGrid: React.FC<PerformanceMetricsGridProps> = ({
  metrics,
}) => {
  const [showMore, setShowMore] = useState(false);
  const cards: MetricValue[] = [
    metrics.stability, metrics.settlingTime, metrics.overshoot, metrics.steadyStateError,
  ];
  const additional: MetricValue[] = [
    metrics.order,
    metrics.dampingClassification,
    metrics.dominantPole,
    metrics.riseTime,
    metrics.peakTime,
    metrics.peakAmplitude,
    metrics.steadyStateValue,
    metrics.dampedFrequency,
  ];

  return (
    <section className="metric-panel space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Response measurements
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          10%–90% rise time · ±2% settling criterion · e(t) = r(t) − y(t)
        </span>
      </div>

      <div className="metric-grid">
        {(showMore ? [...cards, ...additional] : cards).map((m) => {
          const isSpecialState =
            m.value === 'Not applicable' ||
            m.value === 'Does not settle' ||
            m.value === 'Unbounded' ||
            m.value.includes('Not reached') ||
            m.value.includes('Nonexistent') ||
            m.value.includes('Infinite');

          return (
            <div
              key={m.label}
              className="metric-reading flex flex-col gap-1.5"
            >
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {m.label}
              </div>
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span
                  className={`font-mono tabular-nums font-semibold leading-snug break-words ${
                    isSpecialState
                      ? 'text-sm text-slate-600 dark:text-slate-300'
                      : 'text-lg text-slate-900 dark:text-slate-50'
                  }`}
                >
                  {m.value}
                </span>
                {m.unit && (
                  <span className="text-xs font-mono text-slate-400 dark:text-slate-500 shrink-0">
                    {m.unit}
                  </span>
                )}
              </div>
              {m.statusNote && (
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  {m.statusNote}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <button type="button" aria-expanded={showMore} onClick={() => setShowMore(!showMore)} className="text-sm font-medium text-sky-700 dark:text-cyan-400">{showMore ? "Show fewer metrics" : "Show more metrics"}</button>
    </section>
  );
};
