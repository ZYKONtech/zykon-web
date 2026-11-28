import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  CSV_COLS,
  esc,
  safeUrl,
  corto,
  sanitizeSlug,
  normalizarProyecto,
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
} = require('../lib/core.js');

test('esc escapes HTML special characters safely', () => {
  assert.equal(esc('<script>"\'&'), '&lt;script&gt;&quot;&#39;&amp;');
  assert.equal(esc(null), '');
  assert.equal(esc(42), '42');
});

test('safeUrl blocks protocol-relative, backslash, custom scheme, control chars, and http URLs', () => {
  assert.equal(safeUrl('https://zykon.tech/docs'), 'https://zykon.tech/docs');
  assert.equal(safeUrl('#demo'), '#demo');
  assert.equal(safeUrl('./plataforma.html?demo=1#en-vivo'), './plataforma.html?demo=1#en-vivo');
  assert.equal(safeUrl('/proyectos/1'), '/proyectos/1');
  assert.equal(safeUrl('//evil.example/phish'), null);
  assert.equal(safeUrl('/\\evil.example/phish'), null);
  assert.equal(safeUrl('foo.html:javascript:alert(1)'), null);
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl('http://insecure.example.com'), null);
  assert.equal(safeUrl('data:text/html,hi'), null);
  assert.equal(safeUrl('https://zykon.tech/\nfoo'), null);
  assert.equal(safeUrl('#demo', { allowRelative: false }), null);
  assert.equal(safeUrl('/local', { allowRelative: false }), null);
});

test('corto handles abbreviations, decimals, long text, and null inputs', () => {
  assert.equal(corto(null), '');
  assert.equal(corto('   '), '');
  assert.equal(corto('Zykon LLC en EE. UU. diseña nodos.'), 'Zykon LLC en EE. UU. diseña nodos.');
  assert.equal(corto('Presión 3.14 hPa. Segunda frase.'), 'Presión 3.14 hPa.');
  const longNoSpace = 'a'.repeat(180);
  assert.equal(corto(longNoSpace).length, 166);
  assert.ok(corto(longNoSpace).endsWith('…'));
  assert.equal(corto(' ' + 'b'.repeat(180)), 'b'.repeat(165) + '…');
});

test('sanitizeSlug and normalizarProyecto enforce safe slugs, allowlists, and types', () => {
  assert.equal(sanitizeSlug('Mi Proyecto! 01', 9), 'mi-proyecto-01');
  assert.equal(sanitizeSlug('---', '7'), 'proyecto-7');
  const n = normalizarProyecto({
    id: 1,
    slug: 'constructor',
    estado: 'toString',
    widget: 'evil',
    titulo_es: 123,
    puntos_es: ['uno'],
    cifras: [{ valor: 0, es: 'ok' }, { valor: '', es: 'skip' }],
    imagen_url: '',
  });
  assert.equal(n.slug, 'constructor');
  assert.equal(n.estado, 'en_desarrollo');
  assert.equal(n.widget, null);
  assert.equal(n.titulo_es, '');
  assert.deepEqual(n.puntos_es, ['uno']);
  assert.equal(n.cifras.length, 1);
  assert.equal(n.imagen_url, null);
});

test('parseTs, isoUTC, mmss, and haceTexto format deterministically and guard invalid values', () => {
  assert.equal(parseTs('2026-05-01 12:00:00+00'), Date.UTC(2026, 4, 1, 12, 0, 0));
  assert.equal(parseTs('2026-05-01 08:00:00-04'), Date.UTC(2026, 4, 1, 12, 0, 0));
  assert.equal(parseTs('not-a-date'), null);
  assert.equal(parseTs(NaN), null);
  assert.equal(isoUTC(NaN), '');
  assert.equal(isoUTC(null), '');
  assert.equal(isoUTC(0), '1970-01-01T00:00:00Z');
  assert.equal(mmss(-5), '00:00');
  assert.equal(mmss(NaN), '00:00');
  assert.equal(mmss(3661), '61:01');
  assert.equal(haceTexto(-3), '0 s');
  assert.equal(haceTexto(120), '2 min');
  assert.equal(haceTexto(7200), '2 h');
  assert.equal(haceTexto(259200), '3 días');
  assert.equal(haceTexto(NaN), '—');
});

test('csvCell neutralizes formula injection on text while preserving negative numbers', () => {
  assert.equal(csvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(csvCell('+SUM(A1:A2)'), "'+SUM(A1:A2)");
  assert.equal(csvCell('-1+1'), "'-1+1");
  assert.equal(csvCell('  @evil'), "'  @evil");
  assert.equal(csvCell('\t1+1'), "'\t1+1");
  assert.equal(csvCell('-16.653100', { numeric: true }), '-16.653100');
  assert.equal(csvCell('a,b"c\nd'), '"a,b""c\nd"');
});

test('csvLecturas and csvCierres produce aligned RFC 4180 safe CSV', () => {
  const cal = { version: 3, n: 1.11, co2Offset: 7.4, pOffInt: -0.8, pOffExt: 0.35, dpZero: 1.58 };
  const rows = [{
    ms: Date.UTC(2026, 4, 1, 12, 0, 0),
    device_id: 'nodo-01',
    closure_id: '',
    seq: 1,
    lat: -16.65,
    lon: -68.29,
    alt: 3852,
    gps_fix: 1,
    co2Raw: 300,
    pIntRaw: 640,
    pExtRaw: 640,
    dpRaw: 1.58,
    tc: 15,
    rhc: 40,
    ta: 12,
    rha: 35,
    ts: 11,
    soilRaw: 2100,
    vwc: 19,
    batt: 8.0,
    flags: '=HYPERLINK("https://evil"),low_batt',
  }];
  const csv = csvLecturas(rows, cal, '', { deviceId: 'nodo-01', closures: [] });
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.equal(lines[0], CSV_COLS.join(','));
  assert.ok(lines[1].endsWith(`"'=HYPERLINK(""https://evil""),low_batt"`));
  assert.ok(lines[1].includes('-16.650000,-68.290000'));

  const cierresCsv = csvCierres([{
    id: 'C0001',
    sitio: 'A',
    inicio: Date.UTC(2026, 4, 1, 12, 0, 0),
    dur: 180,
    lat: -16.65,
    lon: -68.29,
    cal: 3,
    qc: 'valido',
    ts: 11,
    vwc: 19,
    res: { V: 0.0047, A: 0.0314, Pm: 640, Tm: 15, slope: 0.1, r2: 0.99, n: 165, flux: 1.5, fluxSin: 0.9, dpMin: -1, dpMax: 2 },
  }], {
    deviceId: 'nodo-01',
    sitioNombre: () => 'Parcela "Orgánica" =test',
  });
  assert.ok(cierresCsv.includes('"Parcela ""Orgánica"" =test"'));
});

test('buildClosureIntervals, findClosureId, and rampa handle boundaries and overlaps', () => {
  const intervals = buildClosureIntervals(
    [{ id: 'C0002', inicio: 5000, fin: 7000 }, { id: 'C0001', inicio: 1000, fin: 2000 }, { id: 'C0000', inicio: 500, fin: 6500 }],
    { id: 'C0003', inicio: 9000 }
  );
  assert.equal(findClosureId(1000, intervals), 'C0001');
  assert.equal(findClosureId(2000, intervals), 'C0001');
  assert.equal(findClosureId(3000, intervals), 'C0000');
  assert.equal(findClosureId(6000, intervals), 'C0002');
  assert.equal(findClosureId(9500, intervals), 'C0003');
  assert.equal(findClosureId(NaN, intervals), '');

  assert.equal(rampa(-1, 0, 10), '--seq1');
  assert.equal(rampa(12, 0, 10), '--seq5');
  assert.equal(rampa(5, 5, 5), '--seq3');
  assert.equal(rampa(NaN, 0, 10), '--seq3');
});
