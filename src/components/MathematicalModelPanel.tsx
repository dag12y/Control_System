import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Sigma } from 'lucide-react';
import { buildMathEquations } from '../engine/katexStrings';
import { InputSignalType, ResolvedSystem, SystemConfig } from '../engine/types';
import { KaTeXBlock } from './KaTeXBlock';

interface MathematicalModelPanelProps {
  config: SystemConfig;
  resolved: ResolvedSystem;
  inputType: InputSignalType;
  amplitude: number;
}

export const MathematicalModelPanel: React.FC<MathematicalModelPanelProps> = ({
  config,
  resolved,
  inputType,
  amplitude,
}) => {
  const [open, setOpen] = useState(true);
  const eq = buildMathEquations(config, resolved, inputType, amplitude);

  return (
    <section className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Sigma className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Mathematical Model
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
            · Transfer Function, Characteristic Equation, Laplace Transforms &amp; State Space
          </span>
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-slate-500" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-500" />
        )}
      </button>

      {open && (
        <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-1 overflow-x-auto">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                System Transfer Function G(s)
              </div>
              <KaTeXBlock tex={eq.transferFunctionTex} displayMode />
              {eq.normalizedTransferFunctionTex &&
                eq.normalizedTransferFunctionTex !== eq.transferFunctionTex && (
                  <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    Monic Normalized Form:
                    <KaTeXBlock tex={eq.normalizedTransferFunctionTex} displayMode />
                  </div>
                )}
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-1 overflow-x-auto">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Characteristic Equation &amp; Poles
              </div>
              {resolved.valid ? (
                <>
                  <KaTeXBlock tex={eq.characteristicEqTex} displayMode />
                  <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800">
                    <KaTeXBlock tex={eq.polesTex} displayMode />
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-500 py-2">
                  Enter valid parameters to compute poles.
                </p>
              )}
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-1 overflow-x-auto">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Selected Input Signal r(t) &amp; R(s)
              </div>
              <div className="flex flex-wrap items-center gap-4 py-1">
                <KaTeXBlock tex={eq.inputTimeTex} displayMode />
                <KaTeXBlock tex={eq.inputLaplaceTex} displayMode />
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-1 overflow-x-auto">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Output Laplace Transform Y(s) = G(s)R(s)
              </div>
              <KaTeXBlock tex={eq.outputLaplaceTex} displayMode />
            </div>
          </div>

          {resolved.valid && eq.stateSpaceTex && (
            <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-1 overflow-x-auto">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Continuous-Time State-Space Representation (Controllable Canonical Form)
              </div>
              <KaTeXBlock tex={eq.stateSpaceTex} displayMode />
            </div>
          )}

          {eq.formulasTex.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Applicable Performance &amp; Modal Formulas
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {eq.formulasTex.map((f, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 overflow-x-auto"
                  >
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      {f.label}
                    </div>
                    <KaTeXBlock tex={f.tex} displayMode />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
