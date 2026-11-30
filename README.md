# Time-Domain Analysis Simulator

An interactive, client-side virtual laboratory for undergraduate **Control Systems Engineering** courses. Students and instructors can explore first-, second-, and third-order Linear Time-Invariant (LTI) systems, manipulate pole locations directly on the complex $s$-plane, apply canonical test inputs, and observe mathematically rigorous time-domain responses in real time.

## Project Authors

| Name | Student ID |
| :--- | :--- |
| DAGM YIBABE | `UG/9395/16` |
| Ephrem mngesha | `UGR/7790/16` |

## Quick start

From the project folder, run `npm install` and then `npm run dev`. Open <http://localhost:3000> and keep the terminal running while using the simulator. Use Node.js 20.19 or later in the 20.x series, or Node.js 22.12 or later.

## Unit-step observations

All three examples have a steady-state gain of 1. The first-order system with a pole at −1 rises smoothly and settles within 2% of 1 in about 3.91 seconds. The second-order system with damping ratio 0.5 and natural frequency 2 rad/s overshoots by 16.3% before settling. The third-order system with poles at −1, −2, and −3 starts with zero slope and approaches 1 without overshoot. Its slowest pole, −1, governs the final approach. See [the full comparison](OBSERVATIONS.md) for other pole configurations and inputs.

---

## Objectives

1. Illustrate the exact mathematical link between **pole locations** in the complex $s$-plane ($\sigma + j\omega$) and **time-domain natural modes**.
2. Demonstrate how system order, time constants ($\tau$), natural frequency ($\omega_n$), damping ratio ($\zeta$), and dominant poles shape transient and steady-state behavior.
3. Contrast **asymptotic stability**, **marginal internal stability**, and **instability** across bounded and unbounded test inputs.
4. Provide a self-contained, zero-backend simulation tool suitable for coursework, lab exercises, and assignment observations.

---

## Features

- **Three System Orders**:
  - **First-Order**: $G(s) = \frac{K}{\tau s + 1}$ with DC gain $K$ and positive or negative time constant $\tau$ ($\tau \neq 0$).
  - **Second-Order**: $G(s) = \frac{K\omega_n^2}{s^2 + 2\zeta\omega_n s + \omega_n^2}$ with automatic classification (underdamped, critically damped, overdamped, undamped, unstable).
  - **Third-Order**: $G(s) = \frac{b_0}{s^3 + a_2 s^2 + a_1 s + a_0}$ supporting both **polynomial coefficients** (solved via depressed cubic + Viète/Cardano + Newton polishing) and **direct pole configuration** (three real poles or one real pole with a complex conjugate pair).
- **Four Standard Test Input Signals**:
  - Impulse: $r(t) = A\delta(t)$, $R(s) = A$
  - Step: $r(t) = A u(t)$, $R(s) = A/s$
  - Ramp: $r(t) = A t\,u(t)$, $R(s) = A/s^2$
  - Parabolic (Acceleration): $r(t) = \frac{1}{2} A t^2\,u(t)$, $R(s) = A/s^3$
- **Interactive Complex $s$-Plane Plot**:
  - Strict 1:1 equal axis scaling, LHP (green) and RHP (red) shading, distinguished imaginary axis, repeated-pole multiplicity badges, hover modal readouts ($\omega_n$, $\omega_d$, $\zeta$, $\theta$, $|\sigma|$), zoom/pan, and **Interactive Pole Dragging** that respects model constraints.
- **Interactive Time-Domain Response Plot (Plotly.js)**:
  - Output $y(t)$, optional reference $r(t)$, finite steady-state line, impulse delta arrow annotation at $t = 0$, toggleable step annotations ($t_r$, $t_p$, $t_s$, $\%OS$, $\pm 2\%$ settling band), PNG export, and CSV numerical export.
- **Performance Metrics & Stability Analysis**:
  - Exact analytical and numerical metrics (10%–90% rise time, $\pm 2\%$ settling time, peak time, peak amplitude, percent overshoot, steady-state value, steady-state error $e(t) = r(t) - y(t)$, dominant pole, damped frequency) with honest non-applicable / does-not-settle / unbounded labels.
- **Educational Support**:
  - Dynamic **Understanding Your System** explanations, expandable KaTeX **Mathematical Model** panel, **Educational Presets**, **System Comparison Mode** (up to 3 systems), and **Help & Theory** reference guide.

---

## Technologies Used

- **React 19** + **TypeScript**
- **Tailwind CSS v4** (light and dark mode)
- **Plotly.js** (`plotly.js-dist-min`) for interactive time-domain plotting & PNG export
- **Custom Precision SVG Engine** for 1:1 $s$-plane plotting and direct pole dragging
- **KaTeX** for mathematical typesetting
- **Lucide React** for clean engineering icons

---

## Installation & Running Locally

### Prerequisites
- Node.js matching the quick-start requirement and npm

### Setup

```bash
# Install dependencies
npm install

# Start development server on port 3000
npm run dev

# Typecheck and build for production
npm run lint
npm run build
```

Open `http://localhost:3000` in your browser.

---

## How to Use the Simulator

### 1. Configuring System Parameters
1. Choose **1st Order**, **2nd Order**, or **3rd Order** in the left sidebar.
2. Either pick an **Educational Preset** or type parameters directly into the validated numerical fields.
3. For 3rd-order systems, switch between **Direct Poles** (enter 3 real poles or 1 real + conjugate pair, specifying DC gain $K$ or numerator $b_0$) and **Polynomial** ($b_0, a_2, a_1, a_0$).
4. Optionally enable **Drag Poles** on the $s$-plane to move poles directly with your mouse or touch pointer.

### 2. Selecting Test Input Signals
- Click **Impulse**, **Step**, **Ramp**, or **Parabolic** in the **Test Input Signal** panel, and adjust **Input Amplitude** if desired.
- The response curve, KaTeX equations, performance metrics, and educational insights update immediately.

### 3. Interpreting Pole Locations
- **Left-Half Plane ($\text{Re}(s) < 0$)**: Exponentially decaying modes ($e^{\sigma t}$ with $\sigma < 0$). Farther left means faster decay.
- **Imaginary Axis ($\text{Re}(s) = 0$)**: Simple poles give sustained oscillations ($\pm j\omega$) or constant integration ($s = 0$). Repeated imaginary-axis poles produce unbounded polynomial growth.
- **Right-Half Plane ($\text{Re}(s) > 0$)**: Exponentially growing unstable modes.
- **Imaginary Component ($\text{Im}(s) = \pm j\omega_d$)**: Determines oscillation frequency; real poles ($\omega_d = 0$) are non-oscillatory.

---

## Mathematical Simulation Methodology

1. **Transfer Function to State Space**: Each validated transfer function $G(s) = \frac{b_0}{s^n + a_{n-1}s^{n-1} + \dots + a_0}$ is converted into continuous-time controllable canonical form:
   $$\dot{x}(t) = A x(t) + B r(t), \qquad y(t) = C x(t) + D r(t)$$
2. **Fourth-Order Runge-Kutta (RK4) Integration**:
   - Step size $\Delta t$ is automatically scaled to the largest pole magnitude $|p|_{\max}$ and user resolution setting so $|\lambda_{\max} \Delta t| \ll 1$.
   - For **impulse** inputs $r(t) = A\delta(t)$ on strictly proper systems ($D = 0$), simulation uses the exact post-impulse state $x(0^+) = B \cdot A$ with $r(t) = 0$ for $t > 0$, avoiding inaccurate finite-width spike approximations.
   - Overflow detection safely halts integration if $|y(t)| > 10^{10}$ and alerts the user.
3. **Root Solving**:
   - Second-order poles use numerically stable quadratic evaluation.
   - Third-order polynomials use exact zero-root factoring, depressed cubic Cardano/Viète trigonometric formulas, complex Newton/Halley polishing, and cluster-based multiplicity detection.

---

## Testing & Verification Results

All 9 analytical benchmark cases pass via `npx tsx scripts/verify_math.ts`:

| Test Case | System | Input | Verified Result |
| :--- | :--- | :--- | :--- |
| 1 | $1/(s+1)$ | Unit Step | Pole $-1$, $y_{ss}=1$, $0\%$ OS, $t_r \approx 2.197\text{ s}$, $t_s \approx 3.912\text{ s}$ |
| 2 | $1/(s+1)$ | Unit Impulse | $y(0^+) = 1$, matches $y(t) = e^{-t}$ within $< 10^{-4}$ |
| 3 | $1/(s+1)$ | Unit Ramp | Matches $y(t) = t - 1 + e^{-t}$, steady-state error $= 1.000$ |
| 4 | $1/(s+1)$ | Unit Parabolic | Matches $y(t) = \frac{1}{2}t^2 - t + 1 - e^{-t}$, infinite tracking error |
| 5 | $4/(s^2+2s+4)$ | Unit Step | Poles $-1 \pm j1.732$, $\%OS \approx 16.30\%$, $t_p \approx 1.814\text{ s}$, $y_{ss}=1$ |
| 6 | $4/(s^2+4s+4)$ | Unit Step | Repeated pole $-2$ ($\times 2$), $0\%$ overshoot |
| 7 | $6/(s^3+6s^2+11s+6)$ | Unit Step | Poles $-1, -2, -3$, stable, $y_{ss} = 1$ |
| 8 | $1/(s-1)$ | Unit Step | Pole $+1$, unstable growing response, no settling time |
| 9 | $4/(s^2+4)$ | Unit Step | Poles $\pm j2$, marginally stable, $1 - \cos(2t)$ oscillation, no settling |

---

## Known Limitations

- Models are restricted to **all-pole** strictly proper transfer functions of order 1, 2, or 3 (no finite numerator zeros $s + z$ or pure time delays $e^{-sT}$).
- Very stiff systems with pole magnitudes spanning $> 10^5$ require switching to **Fine** or **Ultra Fine** resolution with a manual duration window.
