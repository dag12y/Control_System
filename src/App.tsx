import { useEffect, useMemo, useState } from 'react';
import { ComparisonPanel, EvaluatedComparisonItem } from './components/ComparisonPanel';
import { EducationalAnalysis } from './components/EducationalAnalysis';
import { HeaderBar } from './components/HeaderBar';
import { HelpTheoryModal } from './components/HelpTheoryModal';
import { MathematicalModelPanel } from './components/MathematicalModelPanel';
import { PerformanceMetricsGrid } from './components/PerformanceMetricsGrid';
import { SPlanePlot } from './components/SPlanePlot';
import { StabilityBanner } from './components/StabilityBanner';
import { SystemConfigSidebar } from './components/SystemConfigSidebar';
import { TimeResponsePlot } from './components/TimeResponsePlot';
import { DEFAULT_SYSTEM_CONFIG } from './engine/presets';
import { computeAutoDuration, runSimulation } from './engine/simulator';
import { resolveSystem } from './engine/stateSpace';
import {
  SavedComparisonSystem,
  SimulationSettings,
  SystemConfig,
} from './engine/types';

const DEFAULT_SETTINGS: SimulationSettings = {
  inputType: 'step',
  inputAmplitude: 1,
  durationMode: 'auto',
  manualDuration: 10,
  resolution: 'standard',
  showReference: true,
  showAnnotations: true,
};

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

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [config, setConfig] = useState<SystemConfig>(DEFAULT_SYSTEM_CONFIG);
  const [settings, setSettings] = useState<SimulationSettings>(DEFAULT_SETTINGS);
  const [helpOpen, setHelpOpen] = useState(false);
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
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onReset={handleReset}
        onOpenHelp={() => setHelpOpen(true)}
        comparisonActive={comparisonOpen}
        savedCount={savedSystems.length}
        onToggleComparison={() => setComparisonOpen((v) => !v)}
      />

      <main className="flex-1 w-full max-w-[1680px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        <div className="flex flex-col lg:flex-row items-start gap-5">
          {/* Left Sidebar */}
          <div className="w-full lg:w-[350px] xl:w-[370px] shrink-0">
            <SystemConfigSidebar
              config={config}
              resolved={resolved}
              settings={settings}
              autoDuration={autoDuration}
              onChangeConfig={setConfig}
              onChangeSettings={setSettings}
            />
          </div>

          {/* Main Workspace */}
          <div className="w-full flex-1 min-w-0 space-y-5">
            <StabilityBanner resolved={resolved} />

            {/* Two Interactive Scientific Plots */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
              <div className="xl:col-span-5">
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
              <div className="xl:col-span-7">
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
      </main>

      <HelpTheoryModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
