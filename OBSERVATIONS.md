# Control Systems Lab — Comparative Observations

**Student Name:** `[Enter Student Name]`  
**Student ID:** `[Enter Student ID]`  
**Course:** Control Systems Engineering — Time-Domain Analysis  

---

## 1. Reference System Configurations

All comparative observations below are grounded in verified simulations performed with the **Time-Domain Analysis Simulator** using unit-amplitude inputs ($A = 1$) and unified steady-state DC gain ($K = 1$ for stable cases):

1. **First-Order Stable System**: $G_1(s) = \frac{1}{s + 1}$ ($\tau = 1\text{ s}$, pole at $s = -1$) and fast variant $G_{1,\text{fast}}(s) = \frac{1}{0.25s + 1}$ (pole at $s = -4$).
2. **Second-Order Systems** ($\omega_n = 2\text{ rad/s}$, $K = 1$):
   - Underdamped ($\zeta = 0.5$): poles at $-1 \pm j1.732$
   - Critically damped ($\zeta = 1.0$): repeated pole at $-2$ ($\times 2$)
   - Overdamped ($\zeta = 1.6$): poles at $-0.697, -5.703$
   - Undamped / Marginally stable ($\zeta = 0$): poles at $\pm j2$
   - Unstable ($\zeta = -0.25$): poles at $+0.5 \pm j1.936$
3. **Third-Order Systems** (DC gain $K = 1$):
   - Distinct real poles: $G_{3a}(s) = \frac{6}{s^3 + 6s^2 + 11s + 6}$ (poles at $-1, -2, -3$)
   - Dominant real pole: $G_{3b}(s)$ with poles at $-0.4, -4, -5$
   - Complex conjugate pair + real pole: $G_{3c}(s)$ with poles at $-3, -0.8 \pm j2.2$
   - Repeated stable poles: $G_{3d}(s) = \frac{8}{(s+2)^3}$ (triple pole at $-2$)

---

## 2. Observations by Dynamic Characteristic

### A. Response Speed & Pole Distance from the Imaginary Axis
- Moving poles farther into the left-half $s$-plane increases exponential decay rates $e^{\sigma t}$ and shortens settling time. For example, reducing $\tau$ from $1\text{ s}$ ($p = -1$) to $0.25\text{ s}$ ($p = -4$) cuts the first-order 10%–90% rise time from $2.197\text{ s}$ to $0.549\text{ s}$ and $\pm 2\%$ settling time from $3.912\text{ s}$ to $0.978\text{ s}$.
- Higher system order does **not** automatically mean a slower response. Comparing $G_1(s) = \frac{1}{s+1}$ (dominant pole at $-1$) with a third-order system having triple poles at $-2$ shows that the third-order system can settle faster if all its poles lie farther left than the first-order pole.

### B. Stability Classifications
- **Asymptotically Stable**: All poles satisfy $\text{Re}(s) < 0$, ensuring natural modes decay to zero.
- **Marginally Stable**: Simple poles on the imaginary axis (e.g., $\pm j2$ in $G(s) = \frac{4}{s^2+4}$) yield sustained unit-step oscillations $y(t) = 1 - \cos(2t)$ with no finite settling time. Because marginal internal stability does not guarantee BIBO stability, applying a sinusoidal input at $2\text{ rad/s}$ (or a step into a pole at $s = 0$) produces unbounded growth.
- **Unstable**: Any pole in the right-half plane (e.g., $p = +1$ or $+0.5 \pm j1.936$) or repeated poles on the imaginary axis cause responses to diverge without bound.

### C. Damping, Overshoot, and Oscillation
- Complex conjugate poles ($\text{Im}(s) \neq 0$) introduce sinusoidal oscillation at damped frequency $\omega_d = |\text{Im}(s)|$. Real-pole systems (1st-order, critically damped/overdamped 2nd-order, and real-pole 3rd-order systems) exhibit $0\%$ step overshoot.
- In second-order systems ($\omega_n = 2\text{ rad/s}$):
  - At $\zeta = 0.5$, step overshoot is $16.30\%$ with peak time $t_p = 1.814\text{ s}$.
  - At $\zeta = 1.0$, overshoot disappears ($0\%$) and the system achieves the fastest non-overshooting response for that $\omega_n$.
  - At $\zeta = 1.6$ (overdamped), one real pole moves closer to the origin ($-0.697$), making the response noticeably slower than the critically damped case.

### D. Dominant Poles & Third-Order Transient Shapes
- In $G_{3b}(s)$ (poles at $-0.4, -4, -5$), the poles at $-4$ and $-5$ decay at least $10\times$ faster than the pole at $-0.4$, so the long-term settling behavior closely tracks a first-order decay with $\tau_{\text{dom}} = 1/0.4 = 2.5\text{ s}$.
- In $G_{3c}(s)$ (poles at $-3$ and $-0.8 \pm j2.2$), the complex pair is much closer to the imaginary axis than the real pole at $-3$, causing the third-order step response to exhibit underdamped oscillation and overshoot driven by the complex pair, slightly damped and delayed by the extra real pole.
- Repeated poles (e.g., $(s+2)^3$) introduce $t e^{-2t}$ and $t^2 e^{-2t}$ terms, producing a pronounced initial S-shaped inflection (zero initial slope and curvature at $t = 0^+$) before decaying smoothly with $0\%$ overshoot.

### E. Steady-State Behavior Across the Four Test Inputs
Testing the same stable unit-DC-gain system $G_1(s) = \frac{1}{s+1}$ across all four inputs reveals distinct steady-state tracking behavior ($e(t) = r(t) - y(t)$):
- **Impulse $\delta(t)$**: Output $y(t) = e^{-t}$ decays to $0$, isolating the system's natural transient modes ($e_{ss} = 0$).
- **Step $u(t)$**: Output $y(t) = 1 - e^{-t}$ converges to DC gain $K = 1$, giving zero steady-state tracking error ($e_{ss} = 0$ when $K = 1$, or $1 - K$ in general).
- **Ramp $t\,u(t)$**: Output $y(t) = t - 1 + e^{-t}$ lags the input by a constant finite steady-state error $e_{ss} = \tau = 1$. If $K \neq 1$, the ramp tracking error grows infinitely.
- **Parabolic $\frac{1}{2}t^2\,u(t)$**: Output $y(t) = \frac{1}{2}t^2 - t + 1 - e^{-t}$ cannot keep up with quadratic growth in a Type 0 system (no poles at $s = 0$), yielding an unbounded steady-state error $|e(t)| \to \infty$.

---

## 3. Summary Conclusion

Pole locations in the complex $s$-plane serve as a complete geometric map of LTI transient dynamics: horizontal distance from the imaginary axis governs decay rate and settling time, vertical distance from the real axis governs oscillation frequency, and crossing into the right-half plane marks the transition from stable decay to unbounded instability.
