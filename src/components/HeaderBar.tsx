import React from 'react';
import {
  Activity,
  GitCompare,
  Moon,
  RotateCcw,
  Sun,
} from 'lucide-react';

interface HeaderBarProps {
  page: 'home' | 'simulator' | 'theory';
  onNavigate: (page: 'home' | 'simulator') => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onReset: () => void;
  comparisonActive: boolean;
  savedCount: number;
  onToggleComparison: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  page,
  onNavigate,
  darkMode,
  onToggleDarkMode,
  onReset,
  comparisonActive,
  savedCount,
  onToggleComparison,
}) => {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] transition-colors">
      <div className="max-w-[1680px] mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <button type="button" onClick={() => onNavigate('home')} className="flex items-center gap-3 min-w-0 text-left">
          <div className="w-9 h-9 rounded-lg bg-sky-600/10 dark:bg-cyan-500/15 border border-sky-600/20 dark:border-cyan-400/25 flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5 text-sky-700 dark:text-cyan-400" />
          </div>
          <div className="min-w-0">
            <p className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 truncate">
              Control Systems Lab
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
              Time-domain simulator
            </p>
          </div>
        </button>

        <nav aria-label="Main navigation" className="flex items-center gap-1 flex-wrap">
          <button type="button" aria-current={page === 'home' ? 'page' : undefined} onClick={() => onNavigate('home')} className="px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">Home</button>
          <button type="button" aria-current={page === 'simulator' ? 'page' : undefined} onClick={() => onNavigate('simulator')} className="px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">Simulator</button>
          <a href="#theory" aria-current={page === 'theory' ? 'page' : undefined} className="px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">Theory &amp; help</a>
        </nav>
        <div className="flex items-center gap-2 flex-wrap">
          {page === 'simulator' && <button
            type="button"
            onClick={onToggleComparison}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
              comparisonActive
                ? 'bg-sky-600 text-white border-sky-600 dark:bg-cyan-600 dark:border-cyan-500'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:hover:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>Compare</span>
            {savedCount > 0 && (
              <span
                className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded ${
                  comparisonActive
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {savedCount}/3
              </span>
            )}
          </button>}

          {page === 'simulator' && <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800/70 dark:hover:bg-slate-800 dark:text-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            title="Reset simulator to default values"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>}

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800/70 dark:hover:bg-slate-800 dark:text-slate-200 dark:border-slate-700 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
