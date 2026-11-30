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

export function TheoryPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-16" aria-labelledby="theory-title">
      <h1 id="theory-title" className="text-4xl font-bold tracking-tight">Theory &amp; help</h1>
      <p className="mt-3 mb-8 text-slate-600 dark:text-slate-300">A reference for the systems, signals, and measurements in the simulator.</p>
      <div className="divide-y divide-slate-200 dark:divide-slate-700">
        {THEORY_TOPICS.map(topic => (
          <section key={topic.title} className="py-5">
            <h2 className="text-lg font-semibold">{topic.title}</h2>
            <p className="mt-2 leading-relaxed text-slate-600 dark:text-slate-300">{topic.body}</p>
          </section>
        ))}
      </div>
      <a href="#simulator" className="mt-5 inline-block rounded-lg bg-teal-700 px-5 py-3 font-semibold text-white hover:bg-teal-800">Open simulator</a>
    </main>
  );
}
