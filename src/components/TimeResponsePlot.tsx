import React, { useEffect, useRef, useState } from 'react';
import Plotly from 'plotly.js-dist-min';
import type * as PlotlyTypes from 'plotly.js';
import {
  AlertTriangle,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Maximize2,
  Tag,
} from 'lucide-react';
import {
  SimulationResult,
  SimulationSettings,
} from '../engine/types';

export interface ComparisonTraceItem {
  id: string;
  label: string;
  color: string;
  result: SimulationResult;
}

interface TimeResponsePlotProps {
  result: SimulationResult;
  settings: SimulationSettings;
  darkMode: boolean;
  onChangeSettings: (next: SimulationSettings) => void;
  comparisonTraces?: ComparisonTraceItem[];
  comparisonMode?: boolean;
}

export const TimeResponsePlot: React.FC<TimeResponsePlotProps> = ({
  result,
  settings,
  darkMode,
  onChangeSettings,
  comparisonTraces = [],
  comparisonMode = false,
}) => {
  const plotDivRef = useRef<HTMLDivElement | null>(null);
  const [resetCounter, setResetCounter] = useState(0);

  useEffect(() => {
    const el = plotDivRef.current;
    if (!el) return;

    const traces: PlotlyTypes.Data[] = [];
    const shapes: Partial<PlotlyTypes.Shape>[] = [];
    const annotations: Partial<PlotlyTypes.Annotations>[] = [];

    const primaryColor = darkMode ? '#22D3EE' : '#0284C7';
    const refColor = darkMode ? '#F59E0B' : '#D97706';
    const ssLineColor = darkMode ? '#94A3B8' : '#64748B';
    const gridColor = darkMode ? '#1E293B' : '#E2E8F0';
    const textColor = darkMode ? '#CBD5E1' : '#334155';
    const bgColor = darkMode ? '#0B1120' : '#FFFFFF';

    if (comparisonMode && comparisonTraces.length > 0) {
      // Comparison overlay mode
      if (settings.showReference && result.time.length > 0 && settings.inputType !== 'impulse') {
        traces.push({
          x: result.time,
          y: result.reference,
          type: 'scatter',
          mode: 'lines',
          name: 'Reference r(t)',
          line: { color: refColor, width: 1.75, dash: 'dash' },
          hovertemplate: 't = %{x:.3f} s<br>r(t) = %{y:.4f}<extra></extra>',
        });
      }

      for (const comp of comparisonTraces) {
        if (comp.result.time.length > 0) {
          traces.push({
            x: comp.result.time,
            y: comp.result.output,
            type: 'scatter',
            mode: 'lines',
            name: comp.label,
            line: { color: comp.color, width: 2.4 },
            hovertemplate: `${comp.label}<br>t = %{x:.3f} s<br>y(t) = %{y:.4f}<extra></extra>`,
          });
        }
      }
    } else if (result.time.length > 0) {
      // Primary single-system mode
      if (settings.showReference) {
        if (settings.inputType === 'impulse') {
          // Impulse marker at t = 0 rather than arbitrary finite spike
          const yMaxAbs = Math.max(
            ...result.output.map(Math.abs),
            Math.abs(settings.inputAmplitude),
            1,
          );
          const arrowTop =
            (settings.inputAmplitude >= 0 ? 1 : -1) * Math.min(yMaxAbs * 0.85, Math.max(Math.abs(settings.inputAmplitude), yMaxAbs * 0.6));
          shapes.push({
            type: 'line',
            x0: 0,
            x1: 0,
            y0: 0,
            y1: arrowTop,
            line: { color: refColor, width: 2.5 },
          });
          annotations.push({
            x: 0,
            y: arrowTop,
            ax: 28,
            ay: settings.inputAmplitude >= 0 ? -18 : 18,
            xref: 'x',
            yref: 'y',
            text: `r(t) = ${settings.inputAmplitude === 1 ? '' : settings.inputAmplitude}δ(t)`,
            showarrow: true,
            arrowhead: 2,
            arrowsize: 1.1,
            arrowwidth: 2,
            arrowcolor: refColor,
            font: { color: refColor, size: 11, family: 'IBM Plex Mono, monospace' },
            bgcolor: darkMode ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.9)',
            borderpad: 3,
          });
        } else {
          traces.push({
            x: result.time,
            y: result.reference,
            type: 'scatter',
            mode: 'lines',
            name: 'Reference r(t)',
            line: { color: refColor, width: 1.75, dash: 'dash' },
            hovertemplate: 't = %{x:.3f} s<br>r(t) = %{y:.4f}<extra></extra>',
          });
        }
      }

      // System output y(t)
      traces.push({
        x: result.time,
        y: result.output,
        type: 'scatter',
        mode: 'lines',
        name: 'Output y(t)',
        line: { color: primaryColor, width: 2.6 },
        hovertemplate: 't = %{x:.3f} s<br>y(t) = %{y:.4f}<extra></extra>',
      });

      // Final value reference line & step performance annotations
      const ann = result.metrics.annotations;
      const tEnd = result.time[result.time.length - 1];

      if (
        result.metrics.steadyStateValue.numericValue !== null &&
        result.metrics.steadyStateValue.numericValue !== undefined
      ) {
        const yss = result.metrics.steadyStateValue.numericValue;
        traces.push({
          x: [0, tEnd],
          y: [yss, yss],
          type: 'scatter',
          mode: 'lines',
          name: `Final Value (${yss.toFixed(3)})`,
          line: { color: ssLineColor, width: 1.4, dash: 'dot' },
          hoverinfo: 'skip',
        });
      }

      if (settings.showAnnotations && ann.applicable && ann.finalValue !== null) {
        // ±2% settling band
        if (ann.settlingBandLow !== null && ann.settlingBandHigh !== null) {
          shapes.push({
            type: 'rect',
            xref: 'x',
            yref: 'y',
            x0: 0,
            x1: tEnd,
            y0: ann.settlingBandLow,
            y1: ann.settlingBandHigh,
            fillcolor: darkMode
              ? 'rgba(16, 185, 129, 0.10)'
              : 'rgba(16, 185, 129, 0.12)',
            line: { width: 0 },
            layer: 'below',
          });
        }

        // Rise time 10% and 90% markers
        if (
          ann.riseTimeStart !== null &&
          ann.riseTimeEnd !== null &&
          ann.riseTimeY10 !== null &&
          ann.riseTimeY90 !== null
        ) {
          traces.push({
            x: [ann.riseTimeStart, ann.riseTimeEnd],
            y: [ann.riseTimeY10, ann.riseTimeY90],
            type: 'scatter',
            mode: 'markers',
            name: `Rise Time tr = ${(ann.riseTimeEnd - ann.riseTimeStart).toFixed(3)} s`,
            marker: { color: '#8B5CF6', size: 8, symbol: 'diamond' },
            hovertemplate: 'Rise threshold<br>t = %{x:.3f} s<br>y = %{y:.4f}<extra></extra>',
          });
        }

        // Peak time & amplitude
        if (ann.peakTime !== null && ann.peakValue !== null) {
          traces.push({
            x: [ann.peakTime],
            y: [ann.peakValue],
            type: 'scatter',
            mode: 'markers',
            name: `Peak Mp = ${ann.peakValue.toFixed(3)} (${ann.overshootPercent?.toFixed(1)}% OS)`,
            marker: { color: '#EC4899', size: 9, symbol: 'circle' },
            hovertemplate: 'Peak<br>tp = %{x:.3f} s<br>Mp = %{y:.4f}<extra></extra>',
          });
          annotations.push({
            x: ann.peakTime,
            y: ann.peakValue,
            text: `tp = ${ann.peakTime.toFixed(2)}s · OS = ${ann.overshootPercent?.toFixed(1)}%`,
            showarrow: true,
            arrowhead: 2,
            ax: 20,
            ay: -28,
            font: {
              size: 11,
              color: darkMode ? '#F472B6' : '#BE185D',
              family: 'IBM Plex Mono, monospace',
            },
            bgcolor: darkMode ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.9)',
            borderpad: 3,
          });
        }

        // Settling time vertical marker
        if (ann.settlingTime !== null) {
          shapes.push({
            type: 'line',
            x0: ann.settlingTime,
            x1: ann.settlingTime,
            y0: 0,
            y1: ann.finalValue,
            line: { color: '#10B981', width: 1.5, dash: 'dashdot' },
          });
          annotations.push({
            x: ann.settlingTime,
            y: ann.finalValue,
            text: `ts = ${ann.settlingTime.toFixed(2)}s`,
            showarrow: true,
            arrowhead: 0,
            ax: 0,
            ay: 26,
            font: {
              size: 11,
              color: darkMode ? '#34D399' : '#047857',
              family: 'IBM Plex Mono, monospace',
            },
            bgcolor: darkMode ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.9)',
            borderpad: 3,
          });
        }
      }
    }

    const layout: Partial<PlotlyTypes.Layout> = {
      paper_bgcolor: bgColor,
      plot_bgcolor: bgColor,
      margin: { l: 56, r: 20, t: 24, b: 48 },
      font: {
        family: 'Plus Jakarta Sans, system-ui, sans-serif',
        color: textColor,
        size: 12,
      },
      xaxis: {
        title: { text: 'Time (seconds)', standoff: 10 },
        gridcolor: gridColor,
        zerolinecolor: gridColor,
        autorange: true,
      },
      yaxis: {
        title: { text: 'Amplitude', standoff: 10 },
        gridcolor: gridColor,
        zerolinecolor: darkMode ? '#475569' : '#94A3B8',
        autorange: true,
      },
      legend: {
        orientation: 'h',
        yanchor: 'bottom',
        y: 1.02,
        xanchor: 'left',
        x: 0,
        font: { size: 11 },
      },
      hovermode: 'x unified',
      shapes,
      annotations,
      autosize: true,
    };

    const plotConfig: Partial<PlotlyTypes.Config> = {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'toImage'],
    };

    Plotly.react(el, traces, layout, plotConfig);
  }, [
    result,
    settings.showReference,
    settings.showAnnotations,
    settings.inputType,
    settings.inputAmplitude,
    darkMode,
    comparisonTraces,
    comparisonMode,
    resetCounter,
  ]);

  // Clean up Plotly instance on unmount
  useEffect(() => {
    const el = plotDivRef.current;
    return () => {
      if (el) Plotly.purge(el);
    };
  }, []);

  const handleExportPng = () => {
    const el = plotDivRef.current;
    if (!el) return;
    Plotly.downloadImage(el, {
      format: 'png',
      width: 1200,
      height: 700,
      filename: `time-domain-response-${settings.inputType}`,
    });
  };

  const handleExportCsv = () => {
    if (result.time.length === 0) return;
    const rows = ['time_s,reference_r,output_y,error_e'];
    for (let i = 0; i < result.time.length; i++) {
      rows.push(
        `${result.time[i].toFixed(6)},${result.reference[i].toFixed(6)},${result.output[i].toFixed(6)},${result.error[i].toFixed(6)}`,
      );
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `simulation-data-${settings.inputType}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Time response
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Time shown: 0–{result.duration.toFixed(2)} s · Δt ={' '}
            {result.dt > 0 ? result.dt.toExponential(2) : '—'} s · RK4
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onChangeSettings({
                ...settings,
                showReference: !settings.showReference,
              })
            }
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              settings.showReference
                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
            aria-pressed={settings.showReference}
            title="Toggle reference input r(t) visibility"
          >
            {settings.showReference ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>Reference</span>
          </button>

          {!comparisonMode && settings.inputType === 'step' && (
            <button
              type="button"
              onClick={() =>
                onChangeSettings({
                  ...settings,
                  showAnnotations: !settings.showAnnotations,
                })
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                settings.showAnnotations
                  ? 'bg-sky-50 dark:bg-cyan-950/40 text-sky-700 dark:text-cyan-300 border-sky-200 dark:border-cyan-800/60'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
              aria-pressed={settings.showAnnotations}
              title="Toggle step metric annotations (tr, tp, ts, ±2% band)"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Annotations</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setResetCounter((c) => c + 1)}
            title="Reset graph zoom"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Reset View</span>
          </button>

          <details className="relative"><summary className="cursor-pointer rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium">Export</summary><div className="absolute right-0 z-20 mt-1 flex gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 shadow-lg">
          <button
            type="button"
            onClick={handleExportPng}
            disabled={result.time.length === 0}
            title="Download graph as PNG"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PNG</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={result.time.length === 0}
            title="Download numerical simulation data as CSV"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button></div></details>
        </div>
      </div>

      {result.warningMessage && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{result.warningMessage}</span>
        </div>
      )}

      <div className="relative w-full h-[380px] sm:h-[430px] rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#0B1120]">
        {result.time.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            Correct the invalid system parameters in the configuration panel to compute the time-domain response.
          </div>
        ) : (
          <div ref={plotDivRef} className="w-full h-full" />
        )}
      </div>
    </section>
  );
};
