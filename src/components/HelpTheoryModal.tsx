import React from 'react';
import { BookOpen, X } from 'lucide-react';

interface HelpTheoryModalProps {
  open: boolean;
  onClose: () => void;
}

const THEORY_TOPICS: { title: string; body: string }[] = [
  {
    title: '1. Linear Time-Invariant (LTI) Systems',
    body: 'An LTI system satisfies superposition (linearity) and time-shift invariance. If you scale or combine inputs, the outputs scale and combine identically, and delaying an input delays the output by the exact same amount without changing its shape.',
  },
  {
    title: '2. Transfer Function G(s)',
    body: 'Assuming zero initial conditions, the transfer function G(s) = Y(s)/R(s) is the ratio of the Laplace transform of the output to the Laplace transform of the input. It completely characterizes the input–output dynamics of an LTI system.',
  },
  {
    title: '3. System Poles',
    body: 'Poles are the roots of the denominator polynomial (characteristic equation) where G(s) → ∞. Each pole p = σ + jω contributes a natural response mode proportional to e^(σt) cos(ωt) (or t^k e^(σt) for repeated poles).',
  },
  {
    title: '4. First-, Second-, and Third-Order Systems',
    body: 'System order is the degree of the denominator polynomial. First-order systems have one real pole and monotonic exponential responses. Second-order systems can oscillate and overshoot via complex conjugate poles. Third-order systems combine three poles (all real, or one real pole with a complex conjugate pair) and are governed strongly by their dominant pole(s) closest to the imaginary axis.',
  },
  {
    title: '5. Standard Test Input Signals',
    body: 'Control engineers benchmark systems with four canonical inputs: Impulse δ(t) (reveals natural modes), Step u(t) (tests transient speed, overshoot, and DC tracking), Ramp t·u(t) (tests velocity tracking), and Parabolic ½t²·u(t) (tests acceleration tracking).',
  },
  {
    title: '6. Transient Response',
    body: 'The transient response is the initial portion of y(t) governed by the system poles as it transitions from rest toward its long-term behavior. In stable systems, transient terms decay to zero as t → ∞.',
  },
  {
    title: '7. Steady-State Response',
    body: 'The steady-state response is the asymptotic behavior of y(t) after all decaying transient modes have vanished. For bounded inputs into a stable system, it is determined by the forced response.',
  },
  {
    title: '8. Stability (Asymptotic, Marginal, Unstable)',
    body: 'A system is asymptotically stable if all poles lie strictly in the left-half s-plane (Re(s) < 0). It is marginally stable if no poles are in the right-half plane and imaginary-axis poles are simple (note: marginal internal stability does not guarantee BIBO stability). It is unstable if any pole has Re(s) > 0 or if repeated poles lie on the imaginary axis.',
  },
  {
    title: '9. Damping Ratio (ζ)',
    body: 'For second-order systems, ζ measures how quickly oscillations decay relative to natural frequency: ζ < 0 is unstable, ζ = 0 is undamped, 0 < ζ < 1 is underdamped (oscillatory), ζ = 1 is critically damped (fastest non-overshooting), and ζ > 1 is overdamped.',
  },
  {
    title: '10. Natural Frequency (ωₙ) & Damped Frequency (ωd)',
    body: 'Natural frequency ωₙ = |p| (rad/s) is the radial distance of a complex pole from the origin and sets the intrinsic oscillation rate without damping. Damped frequency ωd = ωₙ√(1 − ζ²) = |Im(p)| is the actual oscillation frequency observed in the time response.',
  },
  {
    title: '11. Rise Time (10%–90%)',
    body: 'Rise time tr is the time required for a step response to climb from 10% to 90% of its steady-state value. Larger pole magnitudes and smaller damping generally reduce rise time.',
  },
  {
    title: '12. Settling Time (±2% Criterion)',
    body: 'Settling time ts is the time after which the step response enters and permanently remains within ±2% of its final steady-state value. It is governed primarily by the real part σ of the dominant pole: ts ≈ 4 / |σ|.',
  },
  {
    title: '13. Percent Overshoot (%OS)',
    body: 'Percent overshoot measures how far the step response exceeds its final value: %OS = 100 · (Mp − y_ss) / y_ss. For standard second-order underdamped systems, %OS depends solely on ζ.',
  },
  {
    title: '14. Steady-State Error e(t) = r(t) − y(t)',
    body: 'Steady-state error measures how closely the output y(t) tracks the reference input r(t) as t → ∞. Depending on system DC gain, poles at the origin, and the input signal, steady-state error may be zero, finite, infinite, or nonexistent (oscillatory).',
  },
];

export const HelpTheoryModal: React.FC<HelpTheoryModalProps> = ({
  open,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-theory-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[85vh] flex flex-col bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-sky-600 dark:text-cyan-400" />
            <h2
              id="help-theory-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Control Systems Theory &amp; Reference Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
          {THEORY_TOPICS.map((topic) => (
            <div
              key={topic.title}
              className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-1.5"
            >
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {topic.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {topic.body}
              </p>
            </div>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-sky-600 hover:bg-sky-700 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white transition-colors"
          >
            Back to Simulator
          </button>
        </div>
      </div>
    </div>
  );
};
