import { formatComplex } from './polynomial';
import { InputSignalType, ResolvedSystem, SystemConfig } from './types';

function fmtNum(n: number, decimals = 3): string {
  const cleaned = Math.abs(n) < 1e-9 ? 0 : n;
  const s = Number(cleaned.toFixed(decimals)).toString();
  return s;
}

function formatSignedTerm(
  coeff: number,
  variable: string,
  isLeading = false,
): string {
  if (Math.abs(coeff) < 1e-9) return '';
  const absVal = Math.abs(coeff);
  const magStr =
    variable && Math.abs(absVal - 1) < 1e-9 ? '' : fmtNum(absVal, 3);
  if (isLeading) {
    return `${coeff < 0 ? '-' : ''}${magStr}${variable}`;
  }
  return `${coeff >= 0 ? ' + ' : ' - '}${magStr}${variable}`;
}

export function buildDenominatorLatex(denCoeffs: number[]): string {
  const degree = denCoeffs.length - 1;
  const parts: string[] = [];
  denCoeffs.forEach((c, idx) => {
    const power = degree - idx;
    const varStr =
      power === 0 ? '' : power === 1 ? 's' : `s^{${power}}`;
    const term = formatSignedTerm(c, varStr, parts.length === 0);
    if (term) parts.push(term);
  });
  return parts.length > 0 ? parts.join('') : '0';
}

export interface MathEquationsModel {
  transferFunctionTex: string;
  normalizedTransferFunctionTex: string;
  characteristicEqTex: string;
  inputTimeTex: string;
  inputLaplaceTex: string;
  outputLaplaceTex: string;
  polesTex: string;
  stateSpaceTex: string;
  formulasTex: { label: string; tex: string }[];
}

export function buildMathEquations(
  config: SystemConfig,
  resolved: ResolvedSystem,
  inputType: InputSignalType,
  amplitude: number,
): MathEquationsModel {
  const ampStr = Math.abs(amplitude - 1) < 1e-9 ? '' : fmtNum(amplitude, 3);

  const inputTimeMap: Record<InputSignalType, string> = {
    impulse: `r(t) = ${ampStr}\\delta(t)`,
    step: `r(t) = ${ampStr}u(t)`,
    ramp: `r(t) = ${ampStr}t\\,u(t)`,
    parabolic: `r(t) = ${Math.abs(amplitude - 1) < 1e-9 ? '\\frac{1}{2}' : fmtNum(0.5 * amplitude, 3)}t^2\\,u(t)`,
  };

  const inputLaplaceMap: Record<InputSignalType, string> = {
    impulse: `R(s) = ${fmtNum(amplitude, 3)}`,
    step: `R(s) = \\frac{${fmtNum(amplitude, 3)}}{s}`,
    ramp: `R(s) = \\frac{${fmtNum(amplitude, 3)}}{s^2}`,
    parabolic: `R(s) = \\frac{${fmtNum(amplitude, 3)}}{s^3}`,
  };

  let transferFunctionTex = 'G(s) = \\text{Invalid}';
  let normalizedTransferFunctionTex = '';
  let characteristicEqTex = '';
  let outputLaplaceTex = 'Y(s) = G(s)R(s)';
  let polesTex = '';
  let stateSpaceTex = '';
  const formulasTex: { label: string; tex: string }[] = [];

  if (config.order === 1) {
    const { K, tau } = config.firstOrder;
    const tauTerm = formatSignedTerm(tau, 's', true) || '0s';
    transferFunctionTex = `G(s) = \\frac{${fmtNum(K)}}{${tauTerm} + 1}`;
  } else if (config.order === 2) {
    const { K, wn, zeta } = config.secondOrder;
    const num = fmtNum(K * wn * wn);
    const s1 = formatSignedTerm(2 * zeta * wn, 's', false);
    const s0 = formatSignedTerm(wn * wn, '', false);
    transferFunctionTex = `G(s) = \\frac{${num}}{s^2${s1}${s0}}`;
  } else if (resolved.stateSpace) {
    const denTex = buildDenominatorLatex(resolved.stateSpace.denCoeffs);
    transferFunctionTex = `G(s) = \\frac{${fmtNum(resolved.stateSpace.numConstant)}}{${denTex}}`;
  }

  if (resolved.valid && resolved.stateSpace) {
    const ss = resolved.stateSpace;
    const denTex = buildDenominatorLatex(ss.denCoeffs);
    normalizedTransferFunctionTex = `G(s) = \\frac{${fmtNum(ss.numConstant)}}{${denTex}}`;
    characteristicEqTex = `${denTex} = 0`;

    // Output Y(s) = G(s) R(s)
    const rDenPower =
      inputType === 'impulse'
        ? 0
        : inputType === 'step'
          ? 1
          : inputType === 'ramp'
            ? 2
            : 3;
    const rFactor =
      rDenPower === 0 ? '' : rDenPower === 1 ? 's' : `s^{${rDenPower}}`;
    const totalNum = fmtNum(ss.numConstant * amplitude);
    outputLaplaceTex =
      rDenPower === 0
        ? `Y(s) = G(s)R(s) = \\frac{${totalNum}}{${denTex}}`
        : `Y(s) = G(s)R(s) = \\frac{${totalNum}}{${rFactor}\\left(${denTex}\\right)}`;

    // Poles list
    const poleItems = resolved.poles.map((p, idx) => {
      const mult = p.multiplicity > 1 ? `\\;(\\text{mult. } ${p.multiplicity})` : '';
      return `p_{${idx + 1}} = ${formatComplex(p.re, p.im, 4).replace('−', '-')}${mult}`;
    });
    polesTex = poleItems.join(',\\quad ');

    // State space matrices
    const fmtMat = (mat: number[][]) =>
      `\\begin{bmatrix} ${mat
        .map((row) => row.map((v) => fmtNum(v, 3)).join(' & '))
        .join(' \\\\ ')} \\end{bmatrix}`;
    const fmtCol = (vec: number[]) =>
      `\\begin{bmatrix} ${vec.map((v) => fmtNum(v, 3)).join(' \\\\ ')} \\end{bmatrix}`;
    const fmtRow = (vec: number[]) =>
      `\\begin{bmatrix} ${vec.map((v) => fmtNum(v, 3)).join(' & ')} \\end{bmatrix}`;

    stateSpaceTex = `\\dot{x} = ${fmtMat(ss.A)}x + ${fmtCol(ss.B)}r(t), \\qquad y(t) = ${fmtRow(ss.C)}x`;

    // Applicable formulas
    if (resolved.order === 1 && config.firstOrder.tau > 0) {
      formulasTex.push(
        { label: 'Pole Location', tex: 'p = -\\frac{1}{\\tau}' },
        { label: 'Step Rise Time (10%–90%)', tex: 't_r = \\tau \\ln(9) \\approx 2.197\\tau' },
        { label: 'Step Settling Time (±2%)', tex: 't_s = -\\tau \\ln(0.02) \\approx 3.912\\tau' },
      );
    } else if (resolved.order === 2) {
      formulasTex.push({
        label: 'Quadratic Poles',
        tex: 's = -\\zeta\\omega_n \\pm \\omega_n\\sqrt{\\zeta^2 - 1}',
      });
      if (resolved.dampingClass === 'underdamped') {
        formulasTex.push(
          { label: 'Damped Frequency', tex: '\\omega_d = \\omega_n\\sqrt{1 - \\zeta^2}' },
          { label: 'Peak Time', tex: 't_p = \\frac{\\pi}{\\omega_d}' },
          {
            label: 'Percent Overshoot',
            tex: '\\%OS = 100\\exp\\!\\left(-\\frac{\\zeta\\pi}{\\sqrt{1 - \\zeta^2}}\\right)',
          },
        );
      }
    } else if (resolved.order === 3) {
      formulasTex.push(
        {
          label: 'Characteristic Polynomial',
          tex: 's^3 + a_2 s^2 + a_1 s + a_0 = (s - p_1)(s - p_2)(s - p_3) = 0',
        },
        {
          label: 'DC Gain (when a₀ ≠ 0)',
          tex: 'G(0) = \\frac{b_0}{a_0} = \\frac{b_0}{-p_1 p_2 p_3}',
        },
      );
    }
  }

  return {
    transferFunctionTex,
    normalizedTransferFunctionTex,
    characteristicEqTex,
    inputTimeTex: inputTimeMap[inputType],
    inputLaplaceTex: inputLaplaceMap[inputType],
    outputLaplaceTex,
    polesTex,
    stateSpaceTex,
    formulasTex,
  };
}
