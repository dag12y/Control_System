import React from 'react';
import { AlertTriangle, CheckCircle2, XOctagon } from 'lucide-react';
import { ResolvedSystem } from '../engine/types';

interface StabilityBannerProps {
  resolved: ResolvedSystem;
}

export const StabilityBanner: React.FC<StabilityBannerProps> = ({
  resolved,
}) => {
  if (!resolved.valid) {
    return (
      <div className="rounded-xl p-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Stability Indeterminate
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Resolve parameter validation errors to evaluate pole stability.
          </p>
        </div>
      </div>
    );
  }

  const configMap = {
    asymptotically_stable: {
      title: 'Stable — the system settles over time',
      Icon: CheckCircle2,
      container:
        'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70',
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      titleColor: 'text-emerald-900 dark:text-emerald-200',
      bodyColor: 'text-emerald-800/90 dark:text-emerald-300/90',
    },
    marginally_stable: {
      title: 'Marginally stable — the response may keep oscillating',
      Icon: AlertTriangle,
      container:
        'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70',
      iconColor: 'text-amber-600 dark:text-amber-400',
      titleColor: 'text-amber-900 dark:text-amber-200',
      bodyColor: 'text-amber-800/90 dark:text-amber-300/90',
    },
    unstable: {
      title: 'Unstable — the response can grow over time',
      Icon: XOctagon,
      container:
        'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70',
      iconColor: 'text-rose-600 dark:text-rose-400',
      titleColor: 'text-rose-900 dark:text-rose-200',
      bodyColor: 'text-rose-800/90 dark:text-rose-300/90',
    },
  };

  const style = configMap[resolved.stability];
  const Icon = style.Icon;

  return (
    <section
      aria-label="System Stability Classification"
      className={`rounded-xl p-4 border ${style.container} flex items-start gap-3 transition-colors`}
    >
      <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${style.iconColor}`} />
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className={`text-sm font-semibold ${style.titleColor}`}>
            {style.title}
          </h2>
          <span className={`text-xs font-medium ${style.bodyColor}`}>
            · {resolved.dampingLabel}
          </span>
        </div>
        <p className={`text-xs sm:text-sm leading-relaxed ${style.bodyColor}`}>
          {resolved.stabilityReason}
        </p>
      </div>
    </section>
  );
};
