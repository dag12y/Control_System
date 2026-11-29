import React from 'react';
import { Lightbulb } from 'lucide-react';
import { generateEducationalInsights } from '../engine/explanations';
import {
  InputSignalType,
  PerformanceMetrics,
  ResolvedSystem,
} from '../engine/types';

interface EducationalAnalysisProps {
  resolved: ResolvedSystem;
  inputType: InputSignalType;
  metrics: PerformanceMetrics;
}

export const EducationalAnalysis: React.FC<EducationalAnalysisProps> = ({
  resolved,
  inputType,
  metrics,
}) => {
  const insights = generateEducationalInsights(resolved, inputType, metrics);

  return (
    <section className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Lightbulb className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0" />
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Understanding Your System
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {insights.map((item, idx) => (
          <div
            key={idx}
            className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800/80 space-y-1.5"
          >
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {item.title}
            </h3>
            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {item.body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};
