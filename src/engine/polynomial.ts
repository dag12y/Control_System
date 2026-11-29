import { ComplexPole } from './types';

export interface ComplexNumber {
  re: number;
  im: number;
}

const ZERO_TOL = 1e-9;

export function cleanZero(x: number, tol = 1e-10): number {
  return Math.abs(x) < tol ? 0 : x;
}

export function clamp(x: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, x));
}

export function cAdd(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function cSub(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function cMul(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

export function cDiv(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) return { re: NaN, im: NaN };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

export function cAbs(a: ComplexNumber): number {
  return Math.hypot(a.re, a.im);
}

/**
 * Solves s^2 + a1*s + a0 = 0
 */
export function solveQuadratic(a1: number, a0: number): ComplexNumber[] {
  const disc = a1 * a1 - 4 * a0;
  const scale = Math.max(1, a1 * a1, Math.abs(a0));
  if (Math.abs(disc) <= 1e-12 * scale) {
    const r = cleanZero(-a1 / 2);
    return [
      { re: r, im: 0 },
      { re: r, im: 0 },
    ];
  }
  if (disc > 0) {
    const sqrtD = Math.sqrt(disc);
    // Avoid catastrophic cancellation
    const q = -0.5 * (a1 + (a1 >= 0 ? sqrtD : -sqrtD));
    const r1 = q !== 0 ? q : 0;
    const r2 = q !== 0 ? a0 / q : -a1;
    return [
      { re: cleanZero(r1), im: 0 },
      { re: cleanZero(r2), im: 0 },
    ];
  }
  const re = cleanZero(-a1 / 2);
  const im = Math.sqrt(-disc) / 2;
  return [
    { re, im },
    { re, im: -im },
  ];
}

function evalCubic(s: ComplexNumber, a2: number, a1: number, a0: number): ComplexNumber {
  const s2 = cMul(s, s);
  const s3 = cMul(s2, s);
  return {
    re: s3.re + a2 * s2.re + a1 * s.re + a0,
    im: s3.im + a2 * s2.im + a1 * s.im,
  };
}

function evalCubicDeriv(s: ComplexNumber, a2: number, a1: number): ComplexNumber {
  const s2 = cMul(s, s);
  return {
    re: 3 * s2.re + 2 * a2 * s.re + a1,
    im: 3 * s2.im + 2 * a2 * s.im,
  };
}

function polishCubicRoot(
  root: ComplexNumber,
  a2: number,
  a1: number,
  a0: number,
): ComplexNumber {
  let z = { ...root };
  for (let i = 0; i < 6; i++) {
    const f = evalCubic(z, a2, a1, a0);
    if (cAbs(f) < 1e-14) break;
    const df = evalCubicDeriv(z, a2, a1);
    if (cAbs(df) < 1e-11) break;
    const step = cDiv(f, df);
    if (!Number.isFinite(step.re) || !Number.isFinite(step.im)) break;
    z = cSub(z, step);
  }
  return z;
}

/**
 * Solves s^3 + a2*s^2 + a1*s + a0 = 0 reliably for real, complex conjugate,
 * and repeated roots.
 */
export function solveCubic(a2: number, a1: number, a0: number): ComplexNumber[] {
  // Exact zero-root extraction prevents floating-point drift at the origin
  if (Math.abs(a0) === 0) {
    if (Math.abs(a1) === 0) {
      return [
        { re: 0, im: 0 },
        { re: 0, im: 0 },
        { re: cleanZero(-a2), im: 0 },
      ];
    }
    const quadRoots = solveQuadratic(a2, a1);
    return [{ re: 0, im: 0 }, ...quadRoots];
  }

  // Depress cubic: s = x - a2/3 => x^3 + p*x + q = 0
  const shift = a2 / 3;
  const p = a1 - (a2 * a2) / 3;
  const q = (2 * a2 * a2 * a2) / 27 - (a1 * a2) / 3 + a0;

  const scale = Math.max(1, Math.abs(a2), Math.sqrt(Math.abs(a1)), Math.cbrt(Math.abs(a0)));
  const pScale = scale * scale;
  const qScale = scale * scale * scale;

  // Triple root case
  if (Math.abs(p) <= 1e-11 * pScale && Math.abs(q) <= 1e-11 * qScale) {
    const r = cleanZero(-shift);
    return [
      { re: r, im: 0 },
      { re: r, im: 0 },
      { re: r, im: 0 },
    ];
  }

  const disc = (q * q) / 4 + (p * p * p) / 27;
  const discTol = 1e-12 * Math.pow(scale, 6);

  let roots: ComplexNumber[];

  if (Math.abs(disc) <= discTol) {
    // Double + single real root
    const r = Math.cbrt(-q / 2);
    const x1 = 2 * r;
    const x2 = -r;
    roots = [
      { re: x1 - shift, im: 0 },
      { re: x2 - shift, im: 0 },
      { re: x2 - shift, im: 0 },
    ];
  } else if (disc > 0) {
    // One real root and one complex conjugate pair
    const sqrtD = Math.sqrt(disc);
    const u = Math.cbrt(-q / 2 + sqrtD);
    const v = Math.cbrt(-q / 2 - sqrtD);
    const x1 = u + v;
    const realPart = -0.5 * (u + v) - shift;
    const imagPart = (Math.sqrt(3) / 2) * (u - v);

    const z1 = polishCubicRoot({ re: x1 - shift, im: 0 }, a2, a1, a0);
    const z2 = polishCubicRoot(
      { re: realPart, im: Math.abs(imagPart) },
      a2,
      a1,
      a0,
    );
    // Enforce exact conjugate symmetry
    roots = [
      { re: cleanZero(z1.re), im: 0 },
      { re: cleanZero(z2.re), im: Math.abs(z2.im) },
      { re: cleanZero(z2.re), im: -Math.abs(z2.im) },
    ];
  } else {
    // Three distinct real roots (Viète's trigonometric solution)
    const r = 2 * Math.sqrt(-p / 3);
    const denom = Math.sqrt(-(p * p * p) / 27);
    const cosArg = clamp(-q / (2 * denom), -1, 1);
    const theta = Math.acos(cosArg);
    roots = [0, 1, 2].map((k) => {
      const x = r * Math.cos((theta + 2 * Math.PI * k) / 3);
      const polished = polishCubicRoot({ re: x - shift, im: 0 }, a2, a1, a0);
      return { re: cleanZero(polished.re), im: 0 };
    });
  }

  // Clean near-zero imaginary parts if tiny
  return roots.map((z) => ({
    re: cleanZero(z.re),
    im: Math.abs(z.im) < ZERO_TOL ? 0 : z.im,
  }));
}

/**
 * Expands (s - p1)(s - p2)(s - p3) into s^3 + a2*s^2 + a1*s + a0
 */
export function expandCubicFromPoles(poles: ComplexNumber[]): {
  a2: number;
  a1: number;
  a0: number;
} {
  const [p1, p2, p3] = poles;
  const s12 = cAdd(p1, p2);
  const p12 = cMul(p1, p2);
  const a2 = -cleanZero(s12.re + p3.re);
  const a1 = cleanZero(p12.re + cMul(s12, p3).re);
  const a0 = -cleanZero(cMul(p12, p3).re);
  return { a2, a1, a0 };
}

/**
 * Groups close poles within tolerance to identify multiplicities and computes
 * modal properties (wn, zeta, wd, damping angle, distance from imaginary axis).
 */
export function summarizePoles(rawPoles: ComplexNumber[]): ComplexPole[] {
  const clusters: { re: number; im: number; count: number }[] = [];

  for (const p of rawPoles) {
    const tol = Math.max(1e-4, 1e-4 * cAbs(p));
    let matched = false;
    for (const c of clusters) {
      if (Math.hypot(p.re - c.re, p.im - c.im) <= tol) {
        c.re = (c.re * c.count + p.re) / (c.count + 1);
        c.im = (c.im * c.count + p.im) / (c.count + 1);
        c.count += 1;
        matched = true;
        break;
      }
    }
    if (!matched) {
      clusters.push({ re: p.re, im: p.im, count: 1 });
    }
  }

  // Sort deterministically: real part descending (dominant first), then imag descending
  clusters.sort((a, b) => {
    if (Math.abs(b.re - a.re) > 1e-6) return b.re - a.re;
    return b.im - a.im;
  });

  return clusters.map((c) => {
    const re = cleanZero(c.re, 1e-9);
    const im = cleanZero(c.im, 1e-9);
    const wn = Math.hypot(re, im);
    const wd = Math.abs(im);
    const zeta = wn > 1e-12 ? -re / wn : null;
    const dampingAngleDeg =
      wn > 1e-12 && re <= 0
        ? (Math.atan2(wd, Math.abs(re)) * 180) / Math.PI
        : null;

    return {
      re,
      im,
      multiplicity: c.count,
      wn,
      zeta,
      wd,
      dampingAngleDeg,
      distanceFromImagAxis: Math.abs(re),
    };
  });
}

export function formatComplex(re: number, im: number, decimals = 3): string {
  const r = cleanZero(re, 1e-7);
  const i = cleanZero(im, 1e-7);
  const fmt = (n: number) => {
    const fixed = n.toFixed(decimals);
    return fixed === '-0.000' || fixed === '-0.00' || fixed === '-0.0'
      ? fixed.slice(1)
      : fixed;
  };
  if (i === 0) return fmt(r);
  const sign = i >= 0 ? ' + ' : ' − ';
  return `${fmt(r)}${sign}j${fmt(Math.abs(i))}`;
}
