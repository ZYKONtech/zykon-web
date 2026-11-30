#!/usr/bin/env node
/**
 * Asistente interactivo sin dependencias para agregar un proyecto propio o trabajo
 * a data/proyectos.js (y mostrar el SQL opcional para Supabase web_proyectos).
 *
 * Uso:
 *   node scripts/agregar-proyecto.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { normalizarProyecto, sanitizeSlug, safeUrl } = require('../lib/core.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG_PATH = path.join(ROOT, 'data', 'proyectos.js');

function splitList(raw, sep) {
  if (Array.isArray(raw)) return raw.map(x => String(x).trim()).filter(Boolean);
  return String(raw || '')
    .split(sep)
    .map(s => s.trim())
    .filter(Boolean);
}

export function buildProjectEntry(inputObj) {
  const tituloEs = String(inputObj.titulo_es || '').trim();
  const slug = sanitizeSlug(inputObj.slug || tituloEs, Date.now());
  const enlacesRaw = Array.isArray(inputObj.enlaces)
    ? inputObj.enlaces
    : (inputObj.enlace_url && safeUrl(inputObj.enlace_url)
      ? [{ es: inputObj.enlace_es || 'Ver más', en: inputObj.enlace_en || 'Learn more', url: safeUrl(inputObj.enlace_url) }]
      : []);

  return normalizarProyecto({
    slug,
    orden: Number.isFinite(Number(inputObj.orden)) ? Number(inputObj.orden) : 40,
    publicado: true,
    tipo: inputObj.tipo || 'propio',
    especialidad: inputObj.especialidad || 'mecatronica',
    estado: inputObj.estado || 'en_desarrollo',
    widget: inputObj.widget || null,
    contexto_es: String(inputObj.contexto_es || '').trim(),
    contexto_en: String(inputObj.contexto_en || '').trim(),
    etiqueta_es: String(inputObj.etiqueta_es || '').trim(),
    etiqueta_en: String(inputObj.etiqueta_en || '').trim(),
    titulo_es: tituloEs,
    titulo_en: String(inputObj.titulo_en || '').trim(),
    resumen_es: String(inputObj.resumen_es || '').trim(),
    resumen_en: String(inputObj.resumen_en || '').trim(),
    habilidades: splitList(inputObj.habilidades, ','),
    puntos_es: splitList(inputObj.puntos_es, ';'),
    puntos_en: splitList(inputObj.puntos_en, ';'),
    cifras: Array.isArray(inputObj.cifras) ? inputObj.cifras : [],
    enlaces: enlacesRaw,
    imagen_url: inputObj.imagen_url && safeUrl(inputObj.imagen_url, { allowRelative: false })
      ? safeUrl(inputObj.imagen_url, { allowRelative: false })
      : null,
  });
}

export function renderCatalogModule(projects) {
  const serialized = JSON.stringify(projects, null, 2);
  return `/**
 * Catálogo local de proyectos propios y trabajos de Zykon LLC.
 * Edita este archivo directamente o ejecuta: node scripts/agregar-proyecto.mjs
 *
 * Campos clave:
 *   tipo:         "propio" | "trabajo"
 *   especialidad: "robotica" | "embebidos" | "control_iot" | "ia_borde" | "energia_solar" | "mecatronica"
 *   estado:       "idea" | "en_desarrollo" | "piloto" | "investigacion" | "terminado"
 *   habilidades:  ["ESP32", "Diseño PCB", "ROS 2", ...]
 */
((root, factory) => {
  const data = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  else root.ZYKON_PROYECTOS = data;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => (${serialized}));
`;
}

async function runCli() {
  const current = require(CATALOG_PATH);
  const nextOrder = current.reduce((m, p) => Math.max(m, Number(p.orden) || 0), 0) + 10;
  const rl = readline.createInterface({ input, output });
  try {
    console.log('\n=== Nuevo proyecto o trabajo (Zykon LLC) ===\n');
    const tipo = (await rl.question('Tipo [propio / trabajo] (propio): ')).trim() || 'propio';
    const especialidad = (await rl.question('Especialidad mecatrónica [robotica / embebidos / control_iot / ia_borde / energia_solar / mecatronica] (mecatronica): ')).trim() || 'mecatronica';
    const estado = (await rl.question('Estado [idea / en_desarrollo / piloto / investigacion / terminado] (en_desarrollo): ')).trim() || 'en_desarrollo';
    const titulo_es = (await rl.question('Título (ES): ')).trim();
    if (!titulo_es) {
      console.error('Error: el título es obligatorio.');
      process.exitCode = 1;
      return;
    }
    const resumen_es = (await rl.question('Resumen técnico (ES): ')).trim();
    const contexto_es = (await rl.question('Cliente o contexto (ej. "I+D propio" o nombre del cliente): ')).trim();
    const etiqueta_es = (await rl.question('Etiqueta corta opcional (ej. "Entregado en planta"): ')).trim();
    const habilidades = (await rl.question('Habilidades usadas (separadas por coma, ej. STM32, Control PID, PCB, CAD 3D): ')).trim();
    const puntos_es = (await rl.question('Logros/puntos clave (separados por punto y coma ";"): ')).trim();
    const enlace_url = (await rl.question('URL de enlace opcional (https://... o #demo): ')).trim();
    const enlace_es = enlace_url ? ((await rl.question('Texto del botón (Ver más): ')).trim() || 'Ver más') : '';
    const titulo_en = (await rl.question('Título en inglés (opcional, Enter para omitir): ')).trim();
    const resumen_en = (await rl.question('Resumen en inglés (opcional, Enter para omitir): ')).trim();

    const entry = buildProjectEntry({
      orden: nextOrder,
      tipo,
      especialidad,
      estado,
      contexto_es,
      etiqueta_es,
      titulo_es,
      titulo_en,
      resumen_es,
      resumen_en,
      habilidades,
      puntos_es,
      enlace_url,
      enlace_es,
    });

    const updated = [...current, entry];
    fs.writeFileSync(CATALOG_PATH, renderCatalogModule(updated), 'utf8');
    console.log(`\n✓ Agregado "${entry.titulo_es}" (slug: ${entry.slug}) en data/proyectos.js`);
    console.log('Ejecuta `node --test tests/*.test.mjs` para validar el catálogo.\n');
  } finally {
    rl.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli();
}
