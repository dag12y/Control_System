import React from 'react';
import { GitCompare, Plus, Trash2, X } from 'lucide-react';
import { generateComparisonSummary } from '../engine/explanations';
import { formatComplex } from '../engine/polynomial';
import {
  InputSignalType,
  SavedComparisonSystem,
  SimulationResult,
} from '../engine/types';

export interface EvaluatedComparisonItem {
  saved: SavedComparisonSystem;
  result: SimulationResult;
}

interface ComparisonPanelProps {
  items: EvaluatedComparisonItem[];
  canSaveCurrent: boolean;
  inputType: InputSignalType;
  overlayEnabled: boolean;
  onToggleOverlay: () => void;
  onSaveCurrent: () => void;
  onRemoveSystem: (id: string) => void;
  onRenameSystem: (id: string, label: string) => void;
  onClearAll: () => void;
  onLoadSystem: (saved: SavedComparisonSystem) => void;
  onClosePanel: () => void;
}

export const ComparisonPanel: React.FC<ComparisonPanelProps> = ({
  items,
  canSaveCurrent,
  inputType,
  overlayEnabled,
  onToggleOverlay,
  onSaveCurrent,
  onRemoveSystem,
  onRenameSystem,
  onClearAll,
  onLoadSystem,
  onClosePanel,
}) => {
  const summaryLines = generateComparisonSummary(
    items.map((it) => ({ label: it.saved.label, result: it.result })),
    inputType,
  );

  return (
    <section className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <GitCompare className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            System Comparison Mode
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            ({items.length}/3 saved)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSaveCurrent}
            disabled={!canSaveCurrent || items.length >= 3}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-600 hover:bg-sky-700 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Save Current System</span>
          </button>

          {items.length > 0 && (
            <>
              <button
                type="button"
                onClick={onToggleOverlay}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  overlayEnabled
                    ? 'bg-sky-50 dark:bg-cyan-950/40 text-sky-700 dark:text-cyan-300 border-sky-200 dark:border-cyan-800'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {overlayEnabled ? 'Overlaying on Graphs' : 'Show Overlay on Graphs'}
              </button>

              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onClosePanel}
            aria-label="Close comparison panel"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 py-2">
          Configure any first-, second-, or third-order system and click &ldquo;Save Current System&rdquo; to compare up to three systems side by side under the same test input and time window.
        </p>
      ) : (
        <>
          {/* Comparison Metrics Table */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">System</th>
                    <th className="py-2.5 px-3 font-medium">Order</th>
                    <th className="py-2.5 px-3 font-medium">Poles</th>
                    <th className="py-2.5 px-3 font-medium">Stability</th>
                    <th className="py-2.5 px-3 font-medium">Rise Time</th>
                    <th className="py-2.5 px-3 font-medium">Settling Time</th>
                    <th className="py-2.5 px-3 font-medium">Peak Time</th>
                    <th className="py-2.5 px-3 font-medium">Overshoot</th>
                    <th className="py-2.5 px-3 font-medium">SS Error</th>
                    <th className="py-2.5 px-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {items.map(({ saved, result }) => (
                    <tr key={saved.id}>
                      <td className="py-2.5 px-3 font-sans font-semibold whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: saved.color }}
                          />
                          <input aria-label="System name" value={saved.label} onChange={(e) => onRenameSystem(saved.id, e.target.value)} className="w-40 rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 font-sans" />
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-sans">
                        {result.metrics.order.value}
                      </td>
                      <td className="py-2.5 px-3">
                        {result.resolved.poles
                          .map(
                            (p) =>
                              `${formatComplex(p.re, p.im, 2)}${p.multiplicity > 1 ? `(×${p.multiplicity})` : ''}`,
                          )
                          .join(', ')}
                      </td>
                      <td className="py-2.5 px-3 font-sans whitespace-nowrap">
                        {result.metrics.stability.value}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {result.metrics.riseTime.value}
                        {result.metrics.riseTime.unit ? ` ${result.metrics.riseTime.unit}` : ''}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {result.metrics.settlingTime.value}
                        {result.metrics.settlingTime.unit ? ` ${result.metrics.settlingTime.unit}` : ''}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {result.metrics.peakTime.value}
                        {result.metrics.peakTime.unit ? ` ${result.metrics.peakTime.unit}` : ''}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {result.metrics.overshoot.value}
                        {result.metrics.overshoot.unit ? `${result.metrics.overshoot.unit}` : ''}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {result.metrics.steadyStateError.value}
                      </td>
                      <td className="py-2.5 px-3 text-right font-sans whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onLoadSystem(saved)}
                          className="text-sky-600 dark:text-cyan-400 hover:underline mr-2.5"
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveSystem(saved.id)}
                          className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                          aria-label={`Remove ${saved.label}`}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Comparative Observation Summary */}
          <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Comparative Observation Summary
            </h3>
            <ul className="space-y-1 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 list-disc pl-4">
              {summaryLines.map((line, idx) => (
                <li key={idx}>{line}</li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
};
