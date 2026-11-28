((root, factory) => {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ZykonPhysics = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const R = 8.314462618; // J mol^-1 K^-1
  const P0 = 1013.25;    // hPa, factory NDIR reference
  const T0 = 298.15;     // K
  const ALT_EXP = 1.12;
  const SOL = { Ut: 39, Uf: 55, gam: -0.004, Gmax: 1100 };

  function isFiniteNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function clamp(v, a, b) {
    return Math.min(b, Math.max(a, v));
  }

  function finiteNumbers(a) {
    if (!Array.isArray(a)) return [];
    const out = [];
    for (let i = 0; i < a.length; i++) {
      if (isFiniteNum(a[i])) out.push(a[i]);
    }
    return out;
  }

  function mean(a) {
    const vals = finiteNumbers(a);
    if (!vals.length) return NaN;
    let s = 0;
    for (let i = 0; i < vals.length; i++) s += vals[i];
    return s / vals.length;
  }

  function sd(a) {
    const vals = finiteNumbers(a);
    if (!vals.length) return NaN;
    const m = mean(vals);
    let ss = 0;
    for (let i = 0; i < vals.length; i++) {
      const d = vals[i] - m;
      ss += d * d;
    }
    return Math.sqrt(ss / vals.length);
  }

  function sampleSd(a) {
    const vals = finiteNumbers(a);
    if (vals.length < 2) return NaN;
    const m = mean(vals);
    let ss = 0;
    for (let i = 0; i < vals.length; i++) {
      const d = vals[i] - m;
      ss += d * d;
    }
    return Math.sqrt(ss / (vals.length - 1));
  }

  function geometria(c) {
    if (!c || !isFiniteNum(c.diam) || !isFiniteNum(c.alto) || !isFiniteNum(c.insercion)) {
      return { A: NaN, V: NaN };
    }
    if (c.diam <= 0 || c.alto <= 0 || c.insercion < 0) return { A: NaN, V: NaN };
    const hEf = (c.alto - c.insercion) / 100;
    if (hEf <= 0) return { A: NaN, V: NaN };
    const r = c.diam / 200;
    const A = Math.PI * r * r;
    return { A, V: A * hEf };
  }

  function compensarCO2(crudo, P_hPa, T_C, cal) {
    if (!cal || !isFiniteNum(crudo) || !isFiniteNum(P_hPa) || !isFiniteNum(T_C)) return NaN;
    if (!isFiniteNum(cal.n) || !isFiniteNum(cal.co2Offset)) return NaN;
    if (P_hPa <= 0 || T_C <= -273.15) return NaN;
    return crudo * Math.pow(P0 / P_hPa, cal.n) * ((T_C + 273.15) / T0) + cal.co2Offset;
  }

  function corregir(s, cal) {
    if (!s || !cal) return { Pc: NaN, Pa: NaN, dP: NaN, comp: NaN };
    const Pc = isFiniteNum(s.pIntRaw) && isFiniteNum(cal.pOffInt) ? s.pIntRaw + cal.pOffInt : NaN;
    const Pa = isFiniteNum(s.pExtRaw) && isFiniteNum(cal.pOffExt) ? s.pExtRaw + cal.pOffExt : NaN;
    const dP = isFiniteNum(s.dpRaw) && isFiniteNum(cal.dpZero) ? s.dpRaw - cal.dpZero : NaN;
    const comp = compensarCO2(s.co2Raw, Pc, s.tc, cal);
    return { Pc, Pa, dP, comp };
  }

  function regresion(xs, ys) {
    if (!Array.isArray(xs) || !Array.isArray(ys) || xs.length !== ys.length || xs.length < 3) {
      return { slope: NaN, intercept: NaN, r2: NaN };
    }
    const ptsX = [];
    const ptsY = [];
    for (let i = 0; i < xs.length; i++) {
      if (isFiniteNum(xs[i]) && isFiniteNum(ys[i])) {
        ptsX.push(xs[i]);
        ptsY.push(ys[i]);
      }
    }
    const n = ptsX.length;
    if (n < 3) return { slope: NaN, intercept: NaN, r2: NaN };
    const mx = mean(ptsX);
    const my = mean(ptsY);
    let sxx = 0;
    let sxy = 0;
    let syy = 0;
    for (let i = 0; i < n; i++) {
      const dx = ptsX[i] - mx;
      const dy = ptsY[i] - my;
      sxx += dx * dx;
      sxy += dx * dy;
      syy += dy * dy;
    }
    if (sxx <= 0) return { slope: NaN, intercept: NaN, r2: NaN };
    const slope = sxy / sxx;
    const rawR2 = syy > 0 ? (sxy * sxy) / (sxx * syy) : 0;
    return {
      slope,
      intercept: my - slope * mx,
      r2: clamp(rawR2, 0, 1),
    };
  }

  function calcularFlujo(muestras, cal, tMuerto = 15) {
    const g = geometria(cal && cal.camara);
    if (!Array.isArray(muestras) || !isFiniteNum(g.V) || !isFiniteNum(g.A) || g.A <= 0) {
      return {
        slope: NaN, intercept: NaN, r2: NaN, flux: NaN, fluxSin: NaN,
        difPct: NaN, Pm: NaN, Tm: NaN, dpMin: NaN, dpMax: NaN, dpAbs: NaN,
        V: g.V, A: g.A, n: 0, tMuerto,
      };
    }
    const usadas = [];
    for (let i = 0; i < muestras.length; i++) {
      const s = muestras[i];
      if (!s || !isFiniteNum(s.t) || s.t < tMuerto) continue;
      const c = corregir(s, cal);
      if (isFiniteNum(c.comp) && isFiniteNum(c.Pc) && isFiniteNum(s.tc) && s.tc > -273.15 && isFiniteNum(s.co2Raw)) {
        usadas.push({ s, c });
      }
    }
    if (usadas.length < 3) {
      return {
        slope: NaN, intercept: NaN, r2: NaN, flux: NaN, fluxSin: NaN,
        difPct: NaN, Pm: NaN, Tm: NaN, dpMin: NaN, dpMax: NaN, dpAbs: NaN,
        V: g.V, A: g.A, n: usadas.length, tMuerto,
      };
    }
    const t = usadas.map(o => o.s.t);
    const fit = regresion(t, usadas.map(o => o.c.comp));
    const fitSin = regresion(t, usadas.map(o => o.s.co2Raw));
    const Pm = mean(usadas.map(o => o.c.Pc)) * 100;
    const Tm = mean(usadas.map(o => o.s.tc)) + 273.15;
    const k = Pm * g.V / (R * Tm * g.A);
    const flux = fit.slope * k;
    const fluxSin = fitSin.slope * k;
    let dpMin = Infinity;
    let dpMax = -Infinity;
    let dpAbs = 0;
    let dpCount = 0;
    for (let i = 0; i < usadas.length; i++) {
      const d = usadas[i].c.dP;
      if (isFiniteNum(d)) {
        if (d < dpMin) dpMin = d;
        if (d > dpMax) dpMax = d;
        const abs = Math.abs(d);
        if (abs > dpAbs) dpAbs = abs;
        dpCount++;
      }
    }
    const difPct = isFiniteNum(flux) && Math.abs(flux) > 1e-9 && isFiniteNum(fluxSin)
      ? (fluxSin - flux) / flux * 100
      : NaN;
    return {
      slope: fit.slope,
      intercept: fit.intercept,
      r2: fit.r2,
      flux,
      fluxSin,
      difPct,
      Pm: Pm / 100,
      Tm: Tm - 273.15,
      dpMin: dpCount ? dpMin : NaN,
      dpMax: dpCount ? dpMax : NaN,
      dpAbs: dpCount ? dpAbs : NaN,
      V: g.V,
      A: g.A,
      n: usadas.length,
      tMuerto,
    };
  }

  function qcAuto(r) {
    if (!r || !isFiniteNum(r.flux) || !isFiniteNum(r.r2) || r.r2 < 0.8) return 'invalido';
    if (r.r2 < 0.95 || !isFiniteNum(r.dpAbs) || r.dpAbs > 5) return 'revisar';
    return 'valido';
  }

  function ajusteN(pts) {
    if (!Array.isArray(pts)) return { slope: NaN, intercept: NaN, r2: NaN };
    const xs = [];
    const ys = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (!p || !isFiniteNum(p.P) || !isFiniteNum(p.raw) || !isFiniteNum(p.T)) continue;
      if (p.P <= 0 || p.raw <= 0 || p.T <= -273.15) continue;
      xs.push(Math.log(p.P / P0));
      ys.push(Math.log(p.raw * (p.T + 273.15) / T0));
    }
    return regresion(xs, ys);
  }

  function altitudeModel(h) {
    const alt = isFiniteNum(h) ? clamp(h, 0, 9000) : 0;
    const P = P0 * Math.exp(-alt / 8400);
    const raw = 420 * Math.pow(P / P0, ALT_EXP);
    const gap = (1 - raw / 420) * 100;
    return { h: alt, P, raw, gap };
  }

  function solarModel(h) {
    const hr = isFiniteNum(h) ? h : 12;
    const G = hr <= 6 || hr >= 18 ? 0 : SOL.Gmax * Math.pow(Math.sin(Math.PI * (hr - 6) / 12), 1.15);
    const Ta = 9 + 7 * Math.sin(2 * Math.PI * (hr - 9) / 24);
    const Tg = Ta + G / SOL.Ut;
    const Tf = Ta + G / SOL.Uf;
    const P = T => G / 1000 * (1 + SOL.gam * (T - 25));
    return { G, Ta, Tg, Tf, Pg: P(Tg), Pf: P(Tf) };
  }

  function dailySolarGain() {
    let eg = 0;
    let ef = 0;
    for (let i = 120; i <= 360; i++) {
      const q = solarModel(i / 20);
      eg += q.Pg;
      ef += q.Pf;
    }
    return eg > 0 ? ef / eg - 1 : 0;
  }

  return {
    R,
    P0,
    T0,
    ALT_EXP,
    SOL,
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
  };
});
