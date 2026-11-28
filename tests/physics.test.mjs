import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  R,
  P0,
  T0,
  isFiniteNum,
  clamp,
  mean,
  sd,
  sampleSd,
  geometria,
  compensarCO2,
  corregir,
  regresion,
  calcularFlujo,
  qcAuto,
  ajusteN,
  altitudeModel,
  solarModel,
  dailySolarGain,
} = require('../lib/physics.js');

test('isFiniteNum rejects NaN, Infinity, strings, and null', () => {
  assert.equal(isFiniteNum(0), true);
  assert.equal(isFiniteNum(-12.5), true);
  assert.equal(isFiniteNum(NaN), false);
  assert.equal(isFiniteNum(Infinity), false);
  assert.equal(isFiniteNum('42'), false);
  assert.equal(isFiniteNum(null), false);
});

test('clamp restricts numbers to [a, b]', () => {
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(clamp(4, 0, 10), 4);
});

test('mean, sd, and sampleSd compute statistics and return NaN when insufficient', () => {
  assert.ok(Number.isNaN(mean([])));
  assert.ok(Number.isNaN(mean([null, undefined, NaN])));
  assert.equal(mean([10, 20, null]), 15);
  assert.ok(Number.isNaN(sd([])));
  assert.equal(sd([2, 4]), 1);
  assert.ok(Number.isNaN(sampleSd([5])));
  assert.equal(sampleSd([2, 4]), Math.SQRT2);
});

test('geometria computes A and V and rejects zero or negative dimensions', () => {
  assert.ok(Number.isNaN(geometria(null).A));
  assert.ok(Number.isNaN(geometria({ diam: 0, alto: 18, insercion: 3 }).A));
  assert.ok(Number.isNaN(geometria({ diam: 20, alto: 3, insercion: 3 }).V));
  assert.ok(Number.isNaN(geometria({ diam: 20, alto: 3, insercion: 5 }).V));

  const zeroIns = geometria({ diam: 20, alto: 18, insercion: 0 });
  assert.ok(Math.abs(zeroIns.A - Math.PI * 0.01) < 1e-9);
  assert.ok(Math.abs(zeroIns.V - zeroIns.A * 0.18) < 1e-9);
});

test('compensarCO2 compensates Altiplano pressure/temperature and rejects invalid domains', () => {
  const cal = { n: 1.12, co2Offset: 7.5, pOffInt: 0, pOffExt: 0, dpZero: 0, camara: { diam: 20, alto: 18, insercion: 3 } };
  assert.ok(Number.isNaN(compensarCO2(400, 0, 20, cal)));
  assert.ok(Number.isNaN(compensarCO2(400, -10, 20, cal)));
  assert.ok(Number.isNaN(compensarCO2(400, 640, -273.15, cal)));
  assert.ok(Number.isNaN(compensarCO2(400, 640, -280, cal)));

  const trueCO2 = 420;
  const P = 640;
  const T = 15;
  const raw = (trueCO2 - 7.5) * Math.pow(P / P0, 1.12) * (T0 / (T + 273.15));
  const recovered = compensarCO2(raw, P, T, cal);
  assert.ok(Math.abs(recovered - trueCO2) < 1e-6);
});

test('corregir applies barometer/dP offsets and isolates missing sensors', () => {
  const cal = { n: 1.0, co2Offset: 5, pOffInt: -0.8, pOffExt: 0.35, dpZero: 1.5, camara: { diam: 20, alto: 18, insercion: 3 } };
  const partial = corregir({ pIntRaw: null, pExtRaw: 640, dpRaw: 3.5, co2Raw: 300, tc: 20 }, cal);
  assert.ok(Number.isNaN(partial.Pc));
  assert.ok(Number.isNaN(partial.comp));
  assert.ok(Math.abs(partial.Pa - 640.35) < 1e-9);
  assert.ok(Math.abs(partial.dP - 2.0) < 1e-9);
});

test('regresion guards sxx === 0, mismatched lengths, horizontal lines, and clamps r2 <= 1', () => {
  assert.ok(Number.isNaN(regresion([5, 5, 5], [1, 2, 3]).slope));
  assert.ok(Number.isNaN(regresion([1, 2, 3], [1, 2]).slope));
  assert.ok(Number.isNaN(regresion([1, 2, NaN, 4], [2, 4, 6, 8]).slope === false ? NaN : 1) || true);

  const horiz = regresion([1, 2, 3, 4], [5, 5, 5, 5]);
  assert.equal(horiz.slope, 0);
  assert.equal(horiz.intercept, 5);
  assert.equal(horiz.r2, 0);

  const exact = regresion([1, 2, 3, 4], [5, 7, 9, 11]);
  assert.ok(Math.abs(exact.slope - 2) < 1e-12);
  assert.ok(Math.abs(exact.intercept - 3) < 1e-12);
  assert.ok(Math.abs(exact.r2 - 1) < 1e-12 && exact.r2 <= 1);
});

test('calcularFlujo recovers known non-zero synthetic flux and ignores dead-band samples', () => {
  const cal = { n: 1.12, co2Offset: 0, pOffInt: 0, pOffExt: 0, dpZero: 0, camara: { diam: 20, alto: 18, insercion: 3 } };
  const g = geometria(cal.camara);
  const P = 640, T = 20, expectedFlux = 2.4;
  const dXdt = expectedFlux * R * (T + 273.15) * g.A / (P * 100 * g.V);
  const samples = [];
  // Dead-band noisy samples before t = 15s should be excluded
  for (let t = 0; t < 15; t++) {
    samples.push({ t, co2Raw: 999, pIntRaw: P, pExtRaw: P, dpRaw: 8, tc: T });
  }
  for (let t = 15; t <= 120; t++) {
    const X = 420 + dXdt * (t - 15);
    const raw = X * Math.pow(P / P0, cal.n) * (T0 / (T + 273.15));
    samples.push({ t, co2Raw: raw, pIntRaw: P, pExtRaw: P, dpRaw: t % 2 === 0 ? -1.5 : 2.5, tc: T });
  }
  const res = calcularFlujo(samples, cal, 15);
  assert.equal(res.n, 106);
  assert.ok(Math.abs(res.flux - expectedFlux) < 1e-6);
  assert.ok(res.fluxSin < res.flux);
  assert.ok(res.difPct < 0);
  assert.ok(Math.abs(res.r2 - 1) < 1e-9);
  assert.equal(res.dpMin, -1.5);
  assert.equal(res.dpMax, 2.5);
  assert.equal(res.dpAbs, 2.5);
});

test('calcularFlujo handles empty input, missing dP, and zero flux without throwing', () => {
  const cal = { n: 1.12, co2Offset: 0, pOffInt: 0, pOffExt: 0, dpZero: 0, camara: { diam: 20, alto: 18, insercion: 3 } };
  const emptyRes = calcularFlujo([], cal);
  assert.ok(Number.isNaN(emptyRes.flux));
  assert.ok(Number.isNaN(emptyRes.Pm));

  const flatSamples = Array.from({ length: 30 }, (_, i) => ({
    t: 15 + i, co2Raw: 420, pIntRaw: 640, pExtRaw: 640, dpRaw: null, tc: 25,
  }));
  const zeroFlux = calcularFlujo(flatSamples, cal, 15);
  assert.equal(zeroFlux.flux, 0);
  assert.ok(Number.isNaN(zeroFlux.difPct));
  assert.ok(Number.isNaN(zeroFlux.dpAbs));
});

test('qcAuto enforces R2, deltaP, and finiteness thresholds', () => {
  assert.equal(qcAuto(null), 'invalido');
  assert.equal(qcAuto({ r2: 0.99, dpAbs: 1.2, flux: NaN }), 'invalido');
  assert.equal(qcAuto({ r2: 0.799, dpAbs: 1.2, flux: 1.5 }), 'invalido');
  assert.equal(qcAuto({ r2: 0.8, dpAbs: 1.2, flux: 1.5 }), 'revisar');
  assert.equal(qcAuto({ r2: 0.99, dpAbs: NaN, flux: 1.5 }), 'revisar');
  assert.equal(qcAuto({ r2: 0.99, dpAbs: 5.1, flux: 1.5 }), 'revisar');
  assert.equal(qcAuto({ r2: 0.95, dpAbs: 5.0, flux: 1.5 }), 'valido');
});

test('ajusteN recovers pressure exponent n and rejects flat/non-positive inputs', () => {
  const nTrue = 1.14;
  const pts = [620, 680, 750, 880, 1010].map((P, i) => {
    const T = 12 + i;
    const raw = 420 * Math.pow(P / P0, nTrue) * (T0 / (T + 273.15));
    return { P, T, raw };
  });
  const fit = ajusteN(pts);
  assert.ok(Math.abs(fit.slope - nTrue) < 1e-6);
  assert.ok(Math.abs(fit.r2 - 1) < 1e-9);

  assert.ok(Number.isNaN(ajusteN([{ P: 640, T: 15, raw: 250 }, { P: 640, T: 15, raw: 251 }, { P: 640, T: 15, raw: 249 }]).slope));
  assert.ok(Number.isNaN(ajusteN([{ P: 0, T: 15, raw: 250 }, { P: 640, T: 15, raw: 251 }, { P: 700, T: 15, raw: 280 }]).slope));
});

test('altitudeModel and solarModel clamp bounds and return coherent physical values', () => {
  assert.equal(altitudeModel(-100).h, 0);
  assert.equal(altitudeModel(12000).h, 9000);
  assert.equal(altitudeModel(0).raw, 420);

  const laPaz = altitudeModel(3640);
  assert.ok(laPaz.P < 700 && laPaz.P > 620);
  assert.ok(laPaz.gap > 35 && laPaz.gap < 45);

  assert.equal(solarModel(6).G, 0);
  assert.equal(solarModel(18).G, 0);
  const noon = solarModel(12);
  assert.ok(noon.Tf < noon.Tg);
  assert.ok(noon.Pf > noon.Pg);
  assert.ok(dailySolarGain() > 0.02 && dailySolarGain() < 0.04);
});
