import { ChevronDown, GitCompare, SlidersHorizontal } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { BeginnerControls } from './components/BeginnerControls';
import { ComparisonPanel, EvaluatedComparisonItem } from './components/ComparisonPanel';
import { EducationalAnalysis } from './components/EducationalAnalysis';
import { HeaderBar } from './components/HeaderBar';
import { LandingPage } from './components/LandingPage';
import { TheoryPage } from './components/TheoryPage';
import { MathematicalModelPanel } from './components/MathematicalModelPanel';
import { PerformanceMetricsGrid } from './components/PerformanceMetricsGrid';
import { SPlanePlot } from './components/SPlanePlot';
import { StabilityBanner } from './components/StabilityBanner';
import { SystemConfigSidebar } from './components/SystemConfigSidebar';

import { DEFAULT_SYSTEM_CONFIG, SYSTEM_PRESETS } from './engine/presets';
import { computeAutoDuration, runSimulation } from './engine/simulator';
import { resolveSystem } from './engine/stateSpace';
import {
  SavedComparisonSystem,
  SimulationSettings,
  SystemConfig,
} from './engine/types';

const TimeResponsePlot = lazy(() => import('./components/TimeResponsePlot').then(module => ({ default: module.TimeResponsePlot })));

const DEFAULT_SETTINGS: SimulationSettings = {
  inputType: 'step',
  inputAmplitude: 1,
  durationMode: 'auto',
  manualDuration: 10,
  resolution: 'standard',
  showReference: true,
  showAnnotations: true,
};

const EXAMPLES = [
  { id: 'fo_fast', label: 'First-order response', tip: 'Change the time constant to see how quickly the output settles.' },
  { id: 'so_underdamped', label: 'Change damping', tip: 'Adjust the damping ratio to see how the first peak changes.' },
  { id: 'fo_unstable', label: 'Explore instability', tip: 'Follow the positive real pole and the growing magnitude of the output.' },
];

const COMPARISON_COLORS = ['#0284C7', '#8B5CF6', '#10B981'];
const COMPARISON_COLORS_DARK = ['#22D3EE', '#A78BFA', '#34D399'];

function describeSystemShort(cfg: SystemConfig): string {
  if (cfg.order === 1) {
    return `1st Order (K=${cfg.firstOrder.K}, τ=${cfg.firstOrder.tau})`;
  }
  if (cfg.order === 2) {
    return `2nd Order (ωₙ=${cfg.secondOrder.wn}, ζ=${cfg.secondOrder.zeta})`;
  }
  if (cfg.thirdOrder.inputMode === 'polynomial') {
    return `3rd Order (b₀=${cfg.thirdOrder.b0}, a₂=${cfg.thirdOrder.a2})`;
  }
  if (cfg.thirdOrder.polePattern === 'three_real') {
    return `3rd Order (${cfg.thirdOrder.p1}, ${cfg.thirdOrder.p2}, ${cfg.thirdOrder.p3})`;
  }
  return `3rd Order (${cfg.thirdOrder.p1}, ${cfg.thirdOrder.complexRe}±j${cfg.thirdOrder.complexIm})`;
}

function pageFromHash(): 'home' | 'simulator' | 'theory' {
  switch (window.location.hash) {
    case '#theory': return 'theory';
    case '#simulator': return 'simulator';
    default: return 'home';
  }
}

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const [guide, setGuide] = useState('');
  const [detailedControls, setDetailedControls] = useState(false);
  const [page, setPage] = useState(pageFromHash);

  useEffect(() => {
    const syncPage = () => {
      setPage(pageFromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', syncPage);
    return () => window.removeEventListener('hashchange', syncPage);
  }, []);
  const navigate = (next: 'home' | 'simulator') => {
    window.location.hash = next === 'simulator' ? 'simulator' : '';
    setPage(next);
    window.scrollTo(0, 0);
  };
  const [config, setConfig] = useState<SystemConfig>(DEFAULT_SYSTEM_CONFIG);
  const [settings, setSettings] = useState<SimulationSettings>(DEFAULT_SETTINGS);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [comparisonOverlay, setComparisonOverlay] = useState(true);
  const [savedSystems, setSavedSystems] = useState<SavedComparisonSystem[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const resolved = useMemo(() => resolveSystem(config), [config]);

  const autoDuration = useMemo(
    () => computeAutoDuration(resolved, settings.inputType),
    [resolved, settings.inputType],
  );

  const primaryResult = useMemo(
    () => runSimulation(config, settings),
    [config, settings],
  );

  // Evaluate comparison systems using a shared input signal & unified simulation duration
  const evaluatedComparisons: EvaluatedComparisonItem[] = useMemo(() => {
    if (savedSystems.length === 0) return [];
    const palette = darkMode ? COMPARISON_COLORS_DARK : COMPARISON_COLORS;

    const unifiedDuration =
      settings.durationMode === 'manual'
        ? settings.manualDuration
        : Math.max(
            autoDuration,
            ...savedSystems.map((s) =>
              computeAutoDuration(resolveSystem(s.config), settings.inputType),
            ),
          );

    const sharedSettings: SimulationSettings = {
      ...settings,
      durationMode: 'manual',
      manualDuration: unifiedDuration,
    };

    return savedSystems.map((saved, idx) => ({
      saved: { ...saved, color: palette[idx % palette.length] },
      result: runSimulation(saved.config, sharedSettings),
    }));
  }, [savedSystems, settings, autoDuration, darkMode]);

  const handleReset = () => {
    setConfig(DEFAULT_SYSTEM_CONFIG);
    setSettings(DEFAULT_SETTINGS);
    setGuide('');
  };

  const handleSaveForComparison = () => {
    if (!resolved.valid || savedSystems.length >= 3) return;
    const idx = savedSystems.length;
    const palette = darkMode ? COMPARISON_COLORS_DARK : COMPARISON_COLORS;
    const label = `Sys ${idx + 1}: ${describeSystemShort(config)}`;
    const snapshot: SavedComparisonSystem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label,
      color: palette[idx % palette.length],
      config: structuredClone(config),
    };
    setSavedSystems((prev) => [...prev, snapshot]);
    setComparisonOpen(true);
    setComparisonOverlay(true);
  };

  const handleRemoveComparison = (id: string) => {
    setSavedSystems((prev) => prev.filter((s) => s.id !== id));
  };

  const handleLoadComparison = (saved: SavedComparisonSystem) => {
    setConfig(structuredClone(saved.config));
  };

  const showOverlay =
    comparisonOpen && comparisonOverlay && evaluatedComparisons.length > 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 transition-colors">
      <HeaderBar
        page={page}
        onNavigate={navigate}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onReset={handleReset}
        comparisonActive={comparisonOpen}
        savedCount={savedSystems.length}
        onToggleComparison={() => setComparisonOpen((v) => !v)}
      />

      {page === 'home' && <LandingPage settings={DEFAULT_SETTINGS} onStart={(example, previewSettings) => { setConfig(example); setSettings(previewSettings); setGuide(''); navigate('simulator'); }} />}
      {page === 'simulator' && <main id="simulator-main" className="flex-1 w-full max-w-[1680px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        <section className="experiment-header">
          <div>
            <h1>Response workspace</h1>
            <p>{['First', 'Second', 'Third'][config.order - 1]}-order system <span> / </span> {settings.inputType} input</p>
          </div>
          <div className="example-select">
            <label htmlFor="experiment-example">Try an example</label>
            <select id="experiment-example" value="" onChange={event => {
              const example = EXAMPLES.find(item => item.id === event.target.value);
              const preset = SYSTEM_PRESETS.find(item => item.id === example?.id);
              if (!preset || !example) return;
              setConfig(preset.apply(config));
              setSettings({ ...settings, inputType: 'step' });
              setGuide(example.tip);
            }}>
              <option value="" disabled>Choose an experiment</option>
              {EXAMPLES.map(example => <option value={example.id} key={example.id}>{example.label}</option>)}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </div>
        </section>
        {guide && <p className="experiment-tip" role="status">{guide}</p>}
        <div className="experiment-layout">
          <div className="experiment-controls">
            <button className="mobile-controls-toggle" aria-expanded={mobileControlsOpen} aria-controls="experiment-settings" onClick={() => setMobileControlsOpen(!mobileControlsOpen)}>
              <SlidersHorizontal size={17} /> Adjust controls <ChevronDown size={16} />
            </button>
            <div id="experiment-settings" className={mobileControlsOpen ? 'controls-body expanded' : 'controls-body'}>
            <div className="control-heading"><h2>Controls</h2><div className="mode-switch" aria-label="Control mode" role="group">{['Guided', 'Advanced'].map((mode, i) => <button key={mode} aria-pressed={detailedControls === Boolean(i)} onClick={() => setDetailedControls(Boolean(i))}>{mode}</button>)}</div></div>
            {!detailedControls && <BeginnerControls config={config} settings={settings} onChangeConfig={setConfig} onChangeSettings={setSettings} />}
            {detailedControls && <SystemConfigSidebar config={config} resolved={resolved} settings={settings} autoDuration={autoDuration} onChangeConfig={setConfig} onChangeSettings={setSettings} />}
            <button type="button" disabled={!resolved.valid || savedSystems.length >= 3} onClick={handleSaveForComparison} className="save-experiment"><GitCompare size={16} />Save for comparison ({savedSystems.length}/3)</button></div>
          </div>

          {/* Main Workspace */}
          <div className="w-full flex-1 min-w-0 space-y-5">
            <StabilityBanner resolved={resolved} />

            {/* Two Interactive Scientific Plots */}
            <div className="experiment-plots">
              <div className="response-pane">
                <Suspense fallback={<p role="status" className="p-4">Loading response plot…</p>}>
                <TimeResponsePlot
                  result={primaryResult}
                  settings={settings}
                  darkMode={darkMode}
                  onChangeSettings={setSettings}
                  comparisonMode={showOverlay}
                  comparisonTraces={evaluatedComparisons.map((c) => ({
                    id: c.saved.id,
                    label: c.saved.label,
                    color: c.saved.color,
                    result: c.result,
                  }))}
                />
                </Suspense>
              </div>
              <div className="pole-pane">
                <SPlanePlot
                  config={config}
                  resolved={resolved}
                  onChangeConfig={setConfig}
                  comparisonPoles={
                    showOverlay
                      ? evaluatedComparisons.map((c) => ({
                          id: c.saved.id,
                          label: c.saved.label,
                          color: c.saved.color,
                          poles: c.result.resolved.poles,
                        }))
                      : []
                  }
                />
              </div>
            </div>

            {comparisonOpen && (
              <ComparisonPanel
                items={evaluatedComparisons}
                canSaveCurrent={resolved.valid}
                inputType={settings.inputType}
                overlayEnabled={comparisonOverlay}
                onToggleOverlay={() => setComparisonOverlay((v) => !v)}
                onSaveCurrent={handleSaveForComparison}
                onRenameSystem={(id, label) => setSavedSystems((items) => items.map((item) => item.id === id ? { ...item, label } : item))}
                onRemoveSystem={handleRemoveComparison}
                onClearAll={() => setSavedSystems([])}
                onLoadSystem={handleLoadComparison}
                onClosePanel={() => setComparisonOpen(false)}
              />
            )}

            {/* Bottom Analysis Sections */}
            <PerformanceMetricsGrid metrics={primaryResult.metrics} />

            <EducationalAnalysis
              resolved={resolved}
              inputType={settings.inputType}
              metrics={primaryResult.metrics}
            />

            <MathematicalModelPanel
              config={config}
              resolved={resolved}
              inputType={settings.inputType}
              amplitude={
                Number.isFinite(settings.inputAmplitude)
                  ? settings.inputAmplitude
                  : 1
              }
            />
          </div>
        </div>
      </main>}

      {page === 'theory' && <TheoryPage />}
    </div>
  );
}
