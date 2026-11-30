import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Maximize2,
  Move,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { expandCubicFromPoles, formatComplex } from '../engine/polynomial';
import { ComplexPole, ResolvedSystem, SystemConfig } from '../engine/types';

interface SPlanePlotProps {
  config: SystemConfig;
  resolved: ResolvedSystem;
  onChangeConfig: (next: SystemConfig) => void;
  comparisonPoles?: {
    id: string;
    label: string;
    color: string;
    poles: ComplexPole[];
  }[];
}

interface ViewBoxBounds {
  centerRe: number;
  centerIm: number;
  halfSpanIm: number;
}

function computeNiceStep(roughStep: number): number {
  const pow10 = Math.pow(10, Math.floor(Math.log10(Math.max(roughStep, 1e-9))));
  const frac = roughStep / pow10;
  if (frac <= 1.5) return 1 * pow10;
  if (frac <= 3.5) return 2 * pow10;
  if (frac <= 7.5) return 5 * pow10;
  return 10 * pow10;
}

function formatTick(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  if (Math.abs(v) >= 100 || Math.abs(v) < 0.01) return v.toExponential(1);
  return Number(v.toFixed(3)).toString();
}

export const SPlanePlot: React.FC<SPlanePlotProps> = ({
  config,
  resolved,
  onChangeConfig,
  comparisonPoles = [],
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 520, height: 380 });
  const [dragMode, setDragMode] = useState(false);
  const [userAdjustedView, setUserAdjustedView] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [dragRejectMsg, setDragRejectMsg] = useState<string | null>(null);

  // Active drag state
  const dragStateRef = useRef<{
    kind: 'pan' | 'pole';
    poleIndex?: number;
    startX: number;
    startY: number;
    startCenterRe: number;
    startCenterIm: number;
  } | null>(null);

  // Track container dimensions for exact 1:1 equal aspect ratio
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(280, Math.round(entry.contentRect.width));
        const h = Math.max(280, Math.round(entry.contentRect.height));
        setSize({ width: w, height: h });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const allPolesForBounds = useMemo(() => {
    const list: { re: number; im: number }[] = [...resolved.rawPoles];
    for (const c of comparisonPoles) {
      for (const p of c.poles) {
        list.push({ re: p.re, im: p.im });
      }
    }
    return list;
  }, [resolved.rawPoles, comparisonPoles]);

  const autoBounds = useMemo((): ViewBoxBounds => {
    if (allPolesForBounds.length === 0) {
      return { centerRe: -1, centerIm: 0, halfSpanIm: 3.5 };
    }
    const res = allPolesForBounds.map((p) => p.re);
    const ims = allPolesForBounds.map((p) => p.im);
    const minRe = Math.min(...res, -0.5);
    const maxRe = Math.max(...res, 0.5);
    const maxAbsIm = Math.max(...ims.map((v) => Math.abs(v)), 1.5);

    const spanRe = Math.max(maxRe - minRe, 2);
    const spanIm = Math.max(2 * maxAbsIm, 3);
    const aspect = size.width / Math.max(size.height, 1);

    const halfImFromIm = (spanIm / 2) * 1.35;
    const halfImFromRe = ((spanRe / 2) * 1.35) / Math.max(aspect, 0.5);
    const halfSpanIm = Math.max(halfImFromIm, halfImFromRe, 2);

    return {
      centerRe: (minRe + maxRe) / 2,
      centerIm: 0,
      halfSpanIm,
    };
  }, [allPolesForBounds, size.width, size.height]);

  const [view, setView] = useState<ViewBoxBounds>(autoBounds);

  // Auto-fit when pole configuration changes unless user manually zoomed/panned or is dragging
  useEffect(() => {
    if (!userAdjustedView && !dragStateRef.current) {
      setView(autoBounds);
    }
  }, [autoBounds, userAdjustedView]);

  // Clear rejection notice when order/config changes cleanly
  useEffect(() => {
    setDragRejectMsg(null);
  }, [config.order]);

  const pad = { left: 48, right: 16, top: 16, bottom: 38 };
  const plotW = Math.max(100, size.width - pad.left - pad.right);
  const plotH = Math.max(100, size.height - pad.top - pad.bottom);

  // Strict 1:1 equal scaling: pixels per unit is identical on X and Y
  const pxPerUnit = plotH / (2 * view.halfSpanIm);
  const halfSpanRe = plotW / (2 * pxPerUnit);

  const reMin = view.centerRe - halfSpanRe;
  const reMax = view.centerRe + halfSpanRe;
  const imMin = view.centerIm - view.halfSpanIm;
  const imMax = view.centerIm + view.halfSpanIm;

  const toPixelX = useCallback(
    (re: number) => pad.left + (re - reMin) * pxPerUnit,
    [pad.left, reMin, pxPerUnit],
  );
  const toPixelY = useCallback(
    (im: number) => pad.top + (imMax - im) * pxPerUnit,
    [pad.top, imMax, pxPerUnit],
  );
  const toMathCoords = useCallback(
    (clientX: number, clientY: number) => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return { re: 0, im: 0 };
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      return {
        re: reMin + (x - pad.left) / pxPerUnit,
        im: imMax - (y - pad.top) / pxPerUnit,
      };
    },
    [reMin, imMax, pad.left, pad.top, pxPerUnit],
  );

  // Ticks
  const tickStep = computeNiceStep((2 * view.halfSpanIm) / 6);
  const reTicks: number[] = [];
  for (
    let v = Math.ceil(reMin / tickStep) * tickStep;
    v <= reMax + 1e-9;
    v += tickStep
  ) {
    reTicks.push(Number(v.toFixed(6)));
  }
  const imTicks: number[] = [];
  for (
    let v = Math.ceil(imMin / tickStep) * tickStep;
    v <= imMax + 1e-9;
    v += tickStep
  ) {
    imTicks.push(Number(v.toFixed(6)));
  }

  const originX = toPixelX(0);
  const originY = toPixelY(0);

  // Interactive pole dragging update logic
  const applyDraggedPolePosition = useCallback(
    (poleIdx: number, rawRe: number, rawIm: number) => {
      const snapTol = Math.max(0.08, view.halfSpanIm * 0.035);
      const re = Number(rawRe.toFixed(3));
      const im = Math.abs(rawIm) < snapTol ? 0 : Number(rawIm.toFixed(3));

      if (config.order === 1) {
        if (Math.abs(re) < 0.05) {
          setDragRejectMsg(
            'Rejected: First-order pole p = −1/τ cannot lie at s = 0 (requires τ → ∞ / division by zero).',
          );
          return;
        }
        setDragRejectMsg(null);
        const newTau = Number((-1 / re).toFixed(4));
        onChangeConfig({
          ...config,
          firstOrder: { ...config.firstOrder, tau: newTau },
        });
        return;
      }

      if (config.order === 2) {
        const raw = resolved.rawPoles;
        if (raw.length !== 2) return;

        // If dragged off real axis => complex conjugate pair
        if (Math.abs(im) > 0) {
          const wn = Math.hypot(re, im);
          if (wn < 0.05) {
            setDragRejectMsg(
              'Rejected: Natural frequency ωₙ = |p| must be strictly positive (ωₙ > 0).',
            );
            return;
          }
          setDragRejectMsg(null);
          const zeta = -re / wn;
          onChangeConfig({
            ...config,
            secondOrder: {
              ...config.secondOrder,
              wn: Number(wn.toFixed(4)),
              zeta: Number(zeta.toFixed(4)),
            },
          });
          return;
        }

        // Dragged onto real axis
        const wasComplex = Math.abs(raw[0].im) > 1e-5;
        const wasRepeated = Math.abs(raw[0].re - raw[1].re) < 1e-4 && !wasComplex;

        if (wasComplex || wasRepeated) {
          if (Math.abs(re) < 0.05) {
            setDragRejectMsg(
              'Rejected: Natural frequency ωₙ must be strictly positive (ωₙ > 0).',
            );
            return;
          }
          setDragRejectMsg(null);
          onChangeConfig({
            ...config,
            secondOrder: {
              ...config.secondOrder,
              wn: Number(Math.abs(re).toFixed(4)),
              zeta: re < 0 ? 1 : -1,
            },
          });
          return;
        }

        // Two distinct real poles: p_moved and p_other
        const otherIdx = poleIdx === 0 ? 1 : 0;
        const pOther = raw[otherIdx].re;
        const prod = re * pOther;
        if (prod <= 1e-4) {
          setDragRejectMsg(
            'Rejected: Standard 2nd-order parameterization G(s) = Kωₙ²/(s² + 2ζωₙs + ωₙ²) requires ωₙ² = p₁·p₂ > 0, so two real poles cannot lie on opposite sides of Re(s) = 0 (or at s = 0).',
          );
          return;
        }
        setDragRejectMsg(null);
        const wn = Math.sqrt(prod);
        const zeta = -(re + pOther) / (2 * wn);
        onChangeConfig({
          ...config,
          secondOrder: {
            ...config.secondOrder,
            wn: Number(wn.toFixed(4)),
            zeta: Number(zeta.toFixed(4)),
          },
        });
        return;
      }

      // Third-order pole dragging
      if (config.order === 3) {
        const raw = resolved.rawPoles;
        if (raw.length !== 3) return;
        setDragRejectMsg(null);

        const baseThird = config.thirdOrder;
        const currentGainMode =
          baseThird.inputMode === 'polynomial'
            ? resolved.stateSpace?.dcGain !== null &&
              resolved.stateSpace?.dcGain !== undefined
              ? 'dc_gain'
              : 'b0'
            : baseThird.gainMode;
        const currentDcGain =
          resolved.stateSpace?.dcGain ?? baseThird.dcGain ?? 1;
        const currentB0 =
          resolved.stateSpace?.numConstant ?? baseThird.b0 ?? 1;

        // Identify which poles are complex vs real in current state
        const complexIndices = raw
          .map((p, i) => (Math.abs(p.im) > 1e-5 ? i : -1))
          .filter((i) => i >= 0);

        if (complexIndices.length === 2) {
          const realIdx = [0, 1, 2].find((i) => !complexIndices.includes(i))!;
          if (poleIdx === realIdx) {
            // Dragging the real pole along real axis
            const newP1 = re;
            const cRe = raw[complexIndices[0]].re;
            const cIm = Math.abs(raw[complexIndices[0]].im);
            const exp = expandCubicFromPoles([
              { re: newP1, im: 0 },
              { re: cRe, im: cIm },
              { re: cRe, im: -cIm },
            ]);
            const safeGainMode =
              Math.abs(exp.a0) < 1e-6 && currentGainMode === 'dc_gain'
                ? 'b0'
                : currentGainMode;
            onChangeConfig({
              ...config,
              thirdOrder: {
                ...baseThird,
                inputMode: 'poles',
                polePattern: 'real_and_complex',
                p1: newP1,
                complexRe: cRe,
                complexIm: cIm,
                gainMode: safeGainMode,
                dcGain: currentDcGain,
                b0: currentB0,
                ...exp,
              },
            });
          } else {
            // Dragging one of the complex conjugate poles
            const rPole = raw[realIdx].re;
            if (Math.abs(im) === 0) {
              // Snapped onto real axis -> three real poles
              const exp = expandCubicFromPoles([
                { re: rPole, im: 0 },
                { re, im: 0 },
                { re, im: 0 },
              ]);
              const safeGainMode =
                Math.abs(exp.a0) < 1e-6 && currentGainMode === 'dc_gain'
                  ? 'b0'
                  : currentGainMode;
              onChangeConfig({
                ...config,
                thirdOrder: {
                  ...baseThird,
                  inputMode: 'poles',
                  polePattern: 'three_real',
                  p1: rPole,
                  p2: re,
                  p3: re,
                  gainMode: safeGainMode,
                  dcGain: currentDcGain,
                  b0: currentB0,
                  ...exp,
                },
              });
            } else {
              const cIm = Math.abs(im);
              const exp = expandCubicFromPoles([
                { re: rPole, im: 0 },
                { re, im: cIm },
                { re, im: -cIm },
              ]);
              const safeGainMode =
                Math.abs(exp.a0) < 1e-6 && currentGainMode === 'dc_gain'
                  ? 'b0'
                  : currentGainMode;
              onChangeConfig({
                ...config,
                thirdOrder: {
                  ...baseThird,
                  inputMode: 'poles',
                  polePattern: 'real_and_complex',
                  p1: rPole,
                  complexRe: re,
                  complexIm: cIm,
                  gainMode: safeGainMode,
                  dcGain: currentDcGain,
                  b0: currentB0,
                  ...exp,
                },
              });
            }
          }
        } else {
          // Currently 3 real poles
          if (Math.abs(im) > 0) {
            // If user pulls a real pole off the real axis, convert two poles to conjugate pair if distinct,
            // keeping the farthest real pole fixed
            const others = [0, 1, 2]
              .filter((i) => i !== poleIdx)
              .map((i) => raw[i].re);
            // Keep the pole with smallest index as real p1, form complex pair with dragged coords
            const rPole = others[0];
            const cIm = Math.abs(im);
            const exp = expandCubicFromPoles([
              { re: rPole, im: 0 },
              { re, im: cIm },
              { re, im: -cIm },
            ]);
            const safeGainMode =
              Math.abs(exp.a0) < 1e-6 && currentGainMode === 'dc_gain'
                ? 'b0'
                : currentGainMode;
            onChangeConfig({
              ...config,
              thirdOrder: {
                ...baseThird,
                inputMode: 'poles',
                polePattern: 'real_and_complex',
                p1: rPole,
                complexRe: re,
                complexIm: cIm,
                gainMode: safeGainMode,
                dcGain: currentDcGain,
                b0: currentB0,
                ...exp,
              },
            });
          } else {
            const nextReals = raw.map((p) => p.re);
            nextReals[poleIdx] = re;
            const exp = expandCubicFromPoles(
              nextReals.map((r) => ({ re: r, im: 0 })),
            );
            const safeGainMode =
              Math.abs(exp.a0) < 1e-6 && currentGainMode === 'dc_gain'
                ? 'b0'
                : currentGainMode;
            onChangeConfig({
              ...config,
              thirdOrder: {
                ...baseThird,
                inputMode: 'poles',
                polePattern: 'three_real',
                p1: nextReals[0],
                p2: nextReals[1],
                p3: nextReals[2],
                gainMode: safeGainMode,
                dcGain: currentDcGain,
                b0: currentB0,
                ...exp,
              },
            });
          }
        }
      }
    },
    [config, resolved, onChangeConfig, view.halfSpanIm],
  );

  const handlePointerDownBackground = (
    e: React.PointerEvent<SVGSVGElement>,
  ) => {
    if (e.button !== 0) return;
    (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      kind: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      startCenterRe: view.centerRe,
      startCenterIm: view.centerIm,
    };
  };

  const handlePointerDownPole = (
    e: React.PointerEvent<SVGGElement>,
    poleIndex: number,
  ) => {
    if (!dragMode) return;
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      kind: 'pole',
      poleIndex,
      startX: e.clientX,
      startY: e.clientY,
      startCenterRe: view.centerRe,
      startCenterIm: view.centerIm,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const st = dragStateRef.current;
    if (!st) return;

    if (st.kind === 'pan') {
      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;
      setUserAdjustedView(true);
      setView((prev) => ({
        ...prev,
        centerRe: st.startCenterRe - dx / pxPerUnit,
        centerIm: st.startCenterIm + dy / pxPerUnit,
      }));
    } else if (st.kind === 'pole' && st.poleIndex !== undefined) {
      const { re, im } = toMathCoords(e.clientX, e.clientY);
      applyDraggedPolePosition(st.poleIndex, re, im);
    }
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.15 : 0.87;
    setUserAdjustedView(true);
    setView((prev) => ({
      ...prev,
      halfSpanIm: Math.max(0.25, Math.min(500, prev.halfSpanIm * factor)),
    }));
  };

  const zoomBy = (factor: number) => {
    setUserAdjustedView(true);
    setView((prev) => ({
      ...prev,
      halfSpanIm: Math.max(0.25, Math.min(500, prev.halfSpanIm * factor)),
    }));
  };

  const resetView = () => {
    setUserAdjustedView(false);
    setView(autoBounds);
  };

  // Match hovered cluster pole to raw index for tooltip
  const hoveredCluster = useMemo(() => {
    if (hoverIdx === null || !resolved.rawPoles[hoverIdx]) return null;
    const raw = resolved.rawPoles[hoverIdx];
    return (
      resolved.poles.find(
        (cp) => Math.hypot(cp.re - raw.re, cp.im - raw.im) < 1e-3,
      ) ?? null
    );
  }, [hoverIdx, resolved]);

  return (
    <section className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-3">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Pole map
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Equal 1:1 axis scaling · {dragMode ? 'Drag poles to reshape dynamics' : 'Turn on Drag Poles, then move a pole to update the response'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setDragMode((v) => !v);
              setDragRejectMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              dragMode
                ? 'bg-sky-600 text-white border-sky-600 dark:bg-cyan-600 dark:border-cyan-500'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700'
            }`}
            aria-pressed={dragMode}
            title="Toggle interactive pole dragging on the s-plane"
          >
            <Move className="w-3.5 h-3.5" />
            <span>{dragMode ? 'Drag Poles: On' : 'Drag Poles'}</span>
          </button>

          <button
            type="button"
            onClick={() => zoomBy(0.75)}
            aria-label="Zoom in s-plane"
            title="Zoom in"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(1.33)}
            aria-label="Zoom out s-plane"
            title="Zoom out"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label="Reset s-plane view"
            title="Reset view"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {dragRejectMsg && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{dragRejectMsg}</span>
        </div>
      )}

      {/* Interactive SVG Canvas */}
      <div
        ref={containerRef}
        className="relative w-full h-[350px] sm:h-[380px] rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#0B1120] select-none"
      >
        <svg
          ref={svgRef}
          width={size.width}
          height={size.height}
          className="block touch-none cursor-grab active:cursor-grabbing"
          onPointerDown={handlePointerDownBackground}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
        >
          <defs>
            <clipPath id="splane-plot-clip">
              <rect x={pad.left} y={pad.top} width={plotW} height={plotH} />
            </clipPath>
          </defs>

          {/* Clipped plot area */}
          <g clipPath="url(#splane-plot-clip)">
            {/* Subtle Green LHP Shading (Re < 0) */}
            {reMin < 0 && (
              <rect
                x={pad.left}
                y={pad.top}
                width={Math.max(0, Math.min(originX, pad.left + plotW) - pad.left)}
                height={plotH}
                className="fill-emerald-500/[0.06] dark:fill-emerald-500/[0.08]"
              />
            )}

            {/* Subtle Red RHP Shading (Re > 0) */}
            {reMax > 0 && (
              <rect
                x={Math.max(pad.left, originX)}
                y={pad.top}
                width={Math.max(
                  0,
                  pad.left + plotW - Math.max(pad.left, originX),
                )}
                height={plotH}
                className="fill-rose-500/[0.07] dark:fill-rose-500/[0.09]"
              />
            )}

            {/* Gridlines */}
            {reTicks.map((t) => (
              <line
                key={`gx-${t}`}
                x1={toPixelX(t)}
                y1={pad.top}
                x2={toPixelX(t)}
                y2={pad.top + plotH}
                className="stroke-slate-200/80 dark:stroke-slate-800/80"
                strokeWidth="1"
              />
            ))}
            {imTicks.map((t) => (
              <line
                key={`gy-${t}`}
                x1={pad.left}
                y1={toPixelY(t)}
                x2={pad.left + plotW}
                y2={toPixelY(t)}
                className="stroke-slate-200/80 dark:stroke-slate-800/80"
                strokeWidth="1"
              />
            ))}

            {/* Subtle constant-zeta guides in LHP (zeta = 0.5, 0.707) */}
            {originX >= pad.left && (
              <g className="stroke-slate-300/60 dark:stroke-slate-700/50" strokeDasharray="3 4" strokeWidth="1" fill="none">
                {[0.5, 0.7071].map((z) => {
                  const angle = Math.acos(z);
                  const rad = Math.max(Math.abs(reMin), view.halfSpanIm) * 1.5;
                  const dx = -rad * Math.cos(angle);
                  const dy = rad * Math.sin(angle);
                  return (
                    <React.Fragment key={z}>
                      <line
                        x1={originX}
                        y1={originY}
                        x2={toPixelX(dx)}
                        y2={toPixelY(dy)}
                      />
                      <line
                        x1={originX}
                        y1={originY}
                        x2={toPixelX(dx)}
                        y2={toPixelY(-dy)}
                      />
                    </React.Fragment>
                  );
                })}
              </g>
            )}

            {/* Real Axis (Im = 0) */}
            {imMin <= 0 && imMax >= 0 && (
              <line
                x1={pad.left}
                y1={originY}
                x2={pad.left + plotW}
                y2={originY}
                className="stroke-slate-400 dark:stroke-slate-500"
                strokeWidth="1.5"
              />
            )}

            {/* Imaginary Axis (Re = 0) — Clearly Distinguished */}
            {reMin <= 0 && reMax >= 0 && (
              <line
                x1={originX}
                y1={pad.top}
                x2={originX}
                y2={pad.top + plotH}
                className="stroke-slate-600 dark:stroke-slate-300"
                strokeWidth="2"
                strokeDasharray="6 3"
              />
            )}

            {/* LHP / RHP Region Labels */}
            <text
              x={pad.left + 8}
              y={pad.top + 16}
              className="fill-emerald-700/75 dark:fill-emerald-400/75 text-[10px] font-medium"
            >
              LHP (Stable)
            </text>
            <text
              x={pad.left + plotW - 8}
              y={pad.top + 16}
              textAnchor="end"
              className="fill-rose-700/75 dark:fill-rose-400/75 text-[10px] font-medium"
            >
              RHP (Unstable)
            </text>

            {/* Comparison Overlay Poles */}
            {comparisonPoles.map((comp) =>
              comp.poles.map((cp, idx) => {
                const px = toPixelX(cp.re);
                const py = toPixelY(cp.im);
                const r = 6;
                return (
                  <g key={`${comp.id}-${idx}`} opacity={0.85}>
                    <line
                      x1={px - r}
                      y1={py - r}
                      x2={px + r}
                      y2={py + r}
                      stroke={comp.color}
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <line
                      x1={px - r}
                      y1={py + r}
                      x2={px + r}
                      y2={py - r}
                      stroke={comp.color}
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </g>
                );
              }),
            )}

            {/* Active System Poles (prominent × markers) */}
            {resolved.valid &&
              resolved.rawPoles.map((p, idx) => {
                const px = toPixelX(p.re);
                const py = toPixelY(p.im);
                const r = 7;
                const isHovered = hoverIdx === idx;
                return (
                  <g
                    key={`pole-${idx}`}
                    className={
                      dragMode ? 'cursor-move' : 'cursor-pointer'
                    }
                    onPointerDown={(e) => handlePointerDownPole(e, idx)}
                    onPointerEnter={() => setHoverIdx(idx)}
                    onPointerLeave={() => setHoverIdx(null)}
                  >
                    {/* Invisible hit target for easy dragging/hovering */}
                    <circle cx={px} cy={py} r={16} fill="transparent" />
                    {dragMode && (
                      <circle
                        cx={px}
                        cy={py}
                        r={12}
                        className="fill-sky-500/15 dark:fill-cyan-400/20 stroke-sky-500/50 dark:stroke-cyan-400/50"
                        strokeWidth="1"
                      />
                    )}
                    <line
                      x1={px - r}
                      y1={py - r}
                      x2={px + r}
                      y2={py + r}
                      className={
                        isHovered
                          ? 'stroke-amber-500 dark:stroke-amber-400'
                          : 'stroke-sky-600 dark:stroke-cyan-400'
                      }
                      strokeWidth={isHovered ? 3 : 2.5}
                      strokeLinecap="round"
                    />
                    <line
                      x1={px - r}
                      y1={py + r}
                      x2={px + r}
                      y2={py - r}
                      className={
                        isHovered
                          ? 'stroke-amber-500 dark:stroke-amber-400'
                          : 'stroke-sky-600 dark:stroke-cyan-400'
                      }
                      strokeWidth={isHovered ? 3 : 2.5}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}

            {/* Multiplicity badges for repeated poles */}
            {resolved.valid &&
              resolved.poles
                .filter((p) => p.multiplicity > 1)
                .map((p, idx) => {
                  const px = toPixelX(p.re);
                  const py = toPixelY(p.im);
                  return (
                    <g key={`mult-${idx}`} pointerEvents="none">
                      <rect
                        x={px + 9}
                        y={py - 18}
                        width={22}
                        height={15}
                        rx={4}
                        className="fill-slate-900 dark:fill-slate-100"
                      />
                      <text
                        x={px + 20}
                        y={py - 7.5}
                        textAnchor="middle"
                        className="fill-white dark:fill-slate-900 text-[10px] font-mono font-semibold"
                      >
                        ×{p.multiplicity}
                      </text>
                    </g>
                  );
                })}
          </g>

          {/* Outer plot frame */}
          <rect
            x={pad.left}
            y={pad.top}
            width={plotW}
            height={plotH}
            fill="none"
            className="stroke-slate-300 dark:stroke-slate-700"
            strokeWidth="1"
          />

          {/* X-axis tick labels */}
          {reTicks.map((t) => {
            const x = toPixelX(t);
            if (x < pad.left + 8 || x > pad.left + plotW - 8) return null;
            return (
              <text
                key={`tx-${t}`}
                x={x}
                y={pad.top + plotH + 15}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono tabular-nums"
              >
                {formatTick(t)}
              </text>
            );
          })}

          {/* Y-axis tick labels */}
          {imTicks.map((t) => {
            const y = toPixelY(t);
            if (y < pad.top + 8 || y > pad.top + plotH - 8) return null;
            return (
              <text
                key={`ty-${t}`}
                x={pad.left - 6}
                y={y + 3.5}
                textAnchor="end"
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono tabular-nums"
              >
                {formatTick(t)}
              </text>
            );
          })}

          {/* Axis Titles */}
          <text
            x={pad.left + plotW / 2}
            y={size.height - 6}
            textAnchor="middle"
            className="fill-slate-600 dark:fill-slate-300 text-[11px] font-medium"
          >
            Real Axis Re(s) [σ]
          </text>
          <text
            x={13}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 13 ${pad.top + plotH / 2})`}
            className="fill-slate-600 dark:fill-slate-300 text-[11px] font-medium"
          >
            Imaginary Axis Im(s) [jω]
          </text>
        </svg>

        {/* Hover Tooltip */}
        {hoveredCluster && (
          <div className="pointer-events-none absolute top-3 right-3 px-3 py-2 rounded-lg bg-slate-900/95 dark:bg-slate-800/95 text-white text-xs font-mono tabular-nums shadow-lg border border-slate-700 space-y-0.5 max-w-[230px]">
            <div className="font-semibold text-cyan-300">
              s = {formatComplex(hoveredCluster.re, hoveredCluster.im, 4)}
              {hoveredCluster.multiplicity > 1
                ? ` (×${hoveredCluster.multiplicity})`
                : ''}
            </div>
            <div>|σ| (dist. to jω): {hoveredCluster.distanceFromImagAxis.toFixed(4)}</div>
            {hoveredCluster.wd > 1e-6 && (
              <>
                <div>ωₙ = {hoveredCluster.wn.toFixed(4)} rad/s</div>
                <div>ωd = {hoveredCluster.wd.toFixed(4)} rad/s</div>
                {hoveredCluster.zeta !== null && (
                  <div>ζ = {hoveredCluster.zeta.toFixed(4)}</div>
                )}
                {hoveredCluster.dampingAngleDeg !== null && (
                  <div>θ = {hoveredCluster.dampingAngleDeg.toFixed(2)}°</div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Exact Pole Readouts & Modal Details Table */}
      {resolved.valid && resolved.poles.length > 0 && (
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2 px-3 font-medium">Pole</th>
                  <th className="py-2 px-3 font-medium">Mult.</th>
                  <th className="py-2 px-3 font-medium">ωₙ (rad/s)</th>
                  <th className="py-2 px-3 font-medium">ωd (rad/s)</th>
                  <th className="py-2 px-3 font-medium">ζ</th>
                  <th className="py-2 px-3 font-medium">Angle θ</th>
                  <th className="py-2 px-3 font-medium">|σ| to jω</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {resolved.poles.map((p, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 px-3 font-medium text-sky-700 dark:text-cyan-400">
                      {formatComplex(p.re, p.im, 4)}
                    </td>
                    <td className="py-1.5 px-3">{p.multiplicity}</td>
                    <td className="py-1.5 px-3">{p.wn.toFixed(4)}</td>
                    <td className="py-1.5 px-3">
                      {p.wd > 1e-6 ? p.wd.toFixed(4) : '0'}
                    </td>
                    <td className="py-1.5 px-3">
                      {p.zeta !== null ? p.zeta.toFixed(4) : '—'}
                    </td>
                    <td className="py-1.5 px-3">
                      {p.dampingAngleDeg !== null
                        ? `${p.dampingAngleDeg.toFixed(1)}°`
                        : '—'}
                    </td>
                    <td className="py-1.5 px-3">
                      {p.distanceFromImagAxis.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
