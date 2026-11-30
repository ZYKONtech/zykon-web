((root, factory) => {
  const api = factory(
    typeof module !== 'undefined' && module.exports
      ? require('./physics.js')
      : root.ZykonPhysics
  );
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ZykonCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, physics => {
  'use strict';

  const { isFiniteNum, clamp, corregir } = physics;

  const ALLOWED_STATES = new Set(['idea', 'en_desarrollo', 'piloto', 'investigacion', 'terminado']);
  const ALLOWED_WIDGETS = new Set(['altitud', 'brazo', 'solar']);
  const ALLOWED_TYPES = new Set(['propio', 'trabajo']);
  const ALLOWED_SPECIALTIES = new Set(['mecatronica', 'robotica', 'embebidos', 'control_iot', 'ia_borde', 'energia_solar']);
  const CSV_COLS = [
    'timestamp_utc', 'device_id', 'closure_id', 'seq', 'lat', 'lon', 'alt_m', 'gps_fix',
    'CO2_raw_ppm', 'CO2_comp_ppm', 'P_chamber_hPa', 'P_ambient_hPa', 'deltaP_Pa',
    'T_chamber_C', 'RH_chamber_pct', 'T_ambient_C', 'RH_ambient_pct', 'T_soil_C',
    'soil_moisture_raw', 'soil_vwc_pct', 'batt_V', 'cal_version', 'flags',
  ];

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));
  }

  function safeUrl(raw, { allowRelative = true } = {}) {
    if (typeof raw !== 'string') return null;
    const u = raw.trim();
    if (!u || /[\u0000-\u001F\u007F\s]/.test(u)) return null;
    if (allowRelative) {
      if (/^#[A-Za-z0-9_-]+$/.test(u)) return u;
      if (/^(\.\/)?[A-Za-z0-9_-]+\.html([?#][A-Za-z0-9_=&%./:#+-]*)?$/i.test(u)) return u;
      if (/^\/(?![/\\])[A-Za-z0-9_./~-]*([?#][A-Za-z0-9_=&%./:#+-]*)?$/.test(u)) return u;
    }
    try {
      const parsed = new URL(u);
      return parsed.protocol === 'https:' ? parsed.href : null;
    } catch {
      return null;
    }
  }

  function strOrEmpty(v) {
    return typeof v === 'string' ? v : '';
  }

  function arrOfStrings(v) {
    return Array.isArray(v) ? v.map(x => String(x ?? '')) : [];
  }

  function corto(s) {
    if (typeof s !== 'string') return '';
    const trimmed = s.trim();
    if (!trimmed) return '';
    // Match sentence end without splitting inside short abbreviations like "EE. UU."
    let splitAt = -1;
    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch !== '.' && ch !== '!' && ch !== '?') continue;
      const next = trimmed[i + 1];
      if (next && !/\s/.test(next)) continue;
      if (ch === '.') {
        const before = trimmed.slice(Math.max(0, i - 4), i);
        if (/(^|\s)[A-ZÁÉÍÓÚÑ]{1,3}$/.test(before)) continue;
      }
      splitAt = i + 1;
      break;
    }
    const f = splitAt > 0 ? trimmed.slice(0, splitAt).trim() : trimmed;
    if (f.length <= 170) return f;
    const c = f.slice(0, 165);
    const sp = c.lastIndexOf(' ');
    const cut = sp > 0 ? c.slice(0, sp) : c;
    return cut.replace(/[,;:]$/, '') + '…';
  }

  function sanitizeSlug(raw, fallbackId) {
    const s = strOrEmpty(raw).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
    return s || ('proyecto-' + String(fallbackId ?? '0').replace(/[^a-z0-9_-]/gi, ''));
  }

  function dedupeSkills(v) {
    if (!Array.isArray(v)) return [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < v.length; i++) {
      if (v[i] == null) continue;
      const s = String(v[i]).trim();
      if (!s || seen.has(s)) continue;
      seen.add(s);
      out.push(s);
    }
    return out;
  }

  function normalizarProyecto(p) {
    const obj = p && typeof p === 'object' ? p : {};
    return {
      ...obj,
      slug: sanitizeSlug(obj.slug, obj.id),
      tipo: typeof obj.tipo === 'string' && ALLOWED_TYPES.has(obj.tipo) ? obj.tipo : 'propio',
      especialidad: typeof obj.especialidad === 'string' && ALLOWED_SPECIALTIES.has(obj.especialidad) ? obj.especialidad : 'mecatronica',
      contexto_es: strOrEmpty(obj.contexto_es),
      contexto_en: strOrEmpty(obj.contexto_en),
      ficha_ampliada_es: strOrEmpty(obj.ficha_ampliada_es),
      ficha_ampliada_en: strOrEmpty(obj.ficha_ampliada_en),
      habilidades: dedupeSkills(obj.habilidades),
      titulo_es: strOrEmpty(obj.titulo_es),
      titulo_en: strOrEmpty(obj.titulo_en),
      resumen_es: strOrEmpty(obj.resumen_es),
      resumen_en: strOrEmpty(obj.resumen_en),
      etiqueta_es: strOrEmpty(obj.etiqueta_es),
      etiqueta_en: strOrEmpty(obj.etiqueta_en),
      puntos_es: arrOfStrings(obj.puntos_es),
      puntos_en: arrOfStrings(obj.puntos_en),
      cifras: Array.isArray(obj.cifras) ? obj.cifras.filter(c => c && c.valor != null && c.valor !== '') : [],
      enlaces: Array.isArray(obj.enlaces) ? obj.enlaces.filter(e => e && typeof e.url === 'string') : [],
      estado: typeof obj.estado === 'string' && ALLOWED_STATES.has(obj.estado) ? obj.estado : 'en_desarrollo',
      widget: typeof obj.widget === 'string' && ALLOWED_WIDGETS.has(obj.widget) ? obj.widget : null,
      imagen_url: strOrEmpty(obj.imagen_url) || null,
    };
  }

  function filtrarProyectos(lista, filtros = {}) {
    if (!Array.isArray(lista)) return [];
    const { tipo = 'todos', especialidad = 'todas', estado = 'todos' } = filtros;
    return lista.filter(p => {
      if (tipo !== 'todos' && p.tipo !== tipo) return false;
      if (especialidad !== 'todas' && p.especialidad !== especialidad) return false;
      if (estado !== 'todos' && p.estado !== estado) return false;
      return true;
    });
  }

  function parseTs(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    let t = String(v).trim().replace(' ', 'T');
    if (/[+-]\d\d$/.test(t)) t += ':00';
    const ms = Date.parse(t);
    if (!Number.isNaN(ms)) return ms;
    const raw = Date.parse(v);
    return Number.isNaN(raw) ? null : raw;
  }

  function isoUTC(ms) {
    if (!isFiniteNum(ms)) return '';
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return '';
    return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function mmss(s) {
    if (!isFiniteNum(s) || s < 0) return '00:00';
    const sec = Math.floor(s);
    return `${pad2(Math.floor(sec / 60))}:${pad2(sec % 60)}`;
  }

  function haceTexto(s) {
    if (!isFiniteNum(s)) return '—';
    const v = Math.max(0, s);
    if (v < 90) return `${Math.round(v)} s`;
    if (v < 5400) return `${Math.round(v / 60)} min`;
    if (v < 172800) return `${Math.round(v / 3600)} h`;
    return `${Math.round(v / 86400)} días`;
  }

  function csvCell(v, { numeric = false } = {}) {
    if (v == null) return '';
    let s = String(v);
    if (!numeric && (/^[\t\r]/.test(s) || /^[=+\-@]/.test(s.trimStart()))) {
      s = "'" + s;
    }
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function numFixed(v, d) {
    return isFiniteNum(v) ? v.toFixed(d) : '';
  }

  function numInt(v) {
    return isFiniteNum(v) ? String(Math.trunc(v)) : '';
  }

  function buildClosureIntervals(closures, activeCam) {
    const out = [];
    if (Array.isArray(closures)) {
      for (let i = 0; i < closures.length; i++) {
        const c = closures[i];
        if (c && isFiniteNum(c.inicio) && isFiniteNum(c.fin)) {
          out.push({ id: c.id, start: c.inicio, end: c.fin });
        }
      }
    }
    if (activeCam && isFiniteNum(activeCam.inicio)) {
      out.push({ id: activeCam.id, start: activeCam.inicio, end: Infinity });
    }
    out.sort((a, b) => a.start - b.start);
    return out;
  }

  function findClosureId(ms, sortedIntervals) {
    if (!isFiniteNum(ms) || !Array.isArray(sortedIntervals) || !sortedIntervals.length) return '';
    let lo = 0;
    let hi = sortedIntervals.length - 1;
    let idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (sortedIntervals[mid].start <= ms) {
        idx = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (idx < 0) return '';
    for (let i = idx; i >= 0; i--) {
      if (sortedIntervals[i].end >= ms) return sortedIntervals[i].id || '';
    }
    return '';
  }

  function csvLecturas(rows, cal, idCierre = '', opts = {}) {
    const deviceId = opts.deviceId || '';
    const intervals = opts.intervals || buildClosureIntervals(opts.closures || [], opts.activeCam || null);
    const lines = [CSV_COLS.join(',')];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const c = corregir(r, cal);
      const cid = idCierre || r.closure_id || findClosureId(r.ms, intervals);
      lines.push([
        csvCell(isoUTC(r.ms)),
        csvCell(r.device_id || deviceId),
        csvCell(cid),
        csvCell(numInt(r.seq), { numeric: true }),
        csvCell(numFixed(r.lat, 6), { numeric: true }),
        csvCell(numFixed(r.lon, 6), { numeric: true }),
        csvCell(numFixed(r.alt, 1), { numeric: true }),
        csvCell(numInt(r.gps_fix), { numeric: true }),
        csvCell(numFixed(r.co2Raw, 1), { numeric: true }),
        csvCell(numFixed(c.comp, 1), { numeric: true }),
        csvCell(numFixed(c.Pc, 2), { numeric: true }),
        csvCell(numFixed(c.Pa, 2), { numeric: true }),
        csvCell(numFixed(c.dP, 2), { numeric: true }),
        csvCell(numFixed(r.tc, 2), { numeric: true }),
        csvCell(numFixed(r.rhc, 1), { numeric: true }),
        csvCell(numFixed(r.ta, 2), { numeric: true }),
        csvCell(numFixed(r.rha, 1), { numeric: true }),
        csvCell(numFixed(r.ts, 2), { numeric: true }),
        csvCell(numInt(r.soilRaw), { numeric: true }),
        csvCell(numFixed(r.vwc, 1), { numeric: true }),
        csvCell(numFixed(r.batt, 2), { numeric: true }),
        csvCell(numInt(cal && cal.version), { numeric: true }),
        csvCell(r.flags || ''),
      ].join(','));
    }
    return lines.join('\n');
  }

  function csvCierres(lista, opts = {}) {
    const deviceId = opts.deviceId || '';
    const sitioNombre = typeof opts.sitioNombre === 'function' ? opts.sitioNombre : id => id || '';
    const lines = [
      'closure_id,device_id,site_id,site_name,t_start_utc,duration_s,lat,lon,chamber_volume_L,chamber_area_m2,P_mean_hPa,T_mean_C,slope_ppm_s,r2,n_points,flux_umol_m2_s,flux_uncomp_umol_m2_s,dP_min_Pa,dP_max_Pa,T_soil_C,soil_vwc_pct,cal_version,qc_status',
    ];
    for (let i = 0; i < lista.length; i++) {
      const c = lista[i];
      const r = c.res || {};
      lines.push([
        csvCell(c.id),
        csvCell(deviceId),
        csvCell(c.sitio || ''),
        csvCell(sitioNombre(c.sitio)),
        csvCell(isoUTC(c.inicio)),
        csvCell(numInt(c.dur), { numeric: true }),
        csvCell(numFixed(c.lat, 6), { numeric: true }),
        csvCell(numFixed(c.lon, 6), { numeric: true }),
        csvCell(isFiniteNum(r.V) ? numFixed(r.V * 1000, 3) : '', { numeric: true }),
        csvCell(numFixed(r.A, 5), { numeric: true }),
        csvCell(numFixed(r.Pm, 2), { numeric: true }),
        csvCell(numFixed(r.Tm, 2), { numeric: true }),
        csvCell(numFixed(r.slope, 5), { numeric: true }),
        csvCell(numFixed(r.r2, 4), { numeric: true }),
        csvCell(numInt(r.n), { numeric: true }),
        csvCell(numFixed(r.flux, 4), { numeric: true }),
        csvCell(numFixed(r.fluxSin, 4), { numeric: true }),
        csvCell(numFixed(r.dpMin, 2), { numeric: true }),
        csvCell(numFixed(r.dpMax, 2), { numeric: true }),
        csvCell(numFixed(c.ts, 2), { numeric: true }),
        csvCell(numFixed(c.vwc, 1), { numeric: true }),
        csvCell(numInt(c.cal), { numeric: true }),
        csvCell(c.qc),
      ].join(','));
    }
    return lines.join('\n');
  }

  function rampa(v, lo, hi) {
    const span = hi - lo;
    const frac = span > 0 && isFiniteNum(v) ? (v - lo) / span : 0.5;
    const i = clamp(Math.floor(frac * 5), 0, 4);
    return ['--seq1', '--seq2', '--seq3', '--seq4', '--seq5'][i];
  }

  return {
    CSV_COLS,
    esc,
    safeUrl,
    corto,
    sanitizeSlug,
    normalizarProyecto,
    filtrarProyectos,
    parseTs,
    isoUTC,
    mmss,
    haceTexto,
    csvCell,
    buildClosureIntervals,
    findClosureId,
    csvLecturas,
    csvCierres,
    rampa,
  };
});
