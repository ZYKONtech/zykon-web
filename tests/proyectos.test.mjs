import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { normalizarProyecto, filtrarProyectos } = require('../lib/core.js');
const proyectos = require('../data/proyectos.js');
const { buildProjectEntry, renderCatalogModule } = await import('../scripts/agregar-proyecto.mjs');

test('normalizarProyecto normalizes tipo, especialidad, contexto, and deduplicates habilidades', () => {
  const p = normalizarProyecto({
    id: 5,
    slug: 'mi-robot',
    tipo: 'trabajo',
    especialidad: 'robotica',
    estado: 'terminado',
    habilidades: ['  ROS 2 ', 'Cinemática', 'ROS 2', '', null, 'ESP32'],
    contexto_es: 'Cliente industrial',
    titulo_es: 'Robot',
    resumen_es: 'Resumen.',
  });
  assert.equal(p.tipo, 'trabajo');
  assert.equal(p.especialidad, 'robotica');
  assert.deepEqual(p.habilidades, ['ROS 2', 'Cinemática', 'ESP32']);
  assert.equal(p.contexto_es, 'Cliente industrial');

  const fallback = normalizarProyecto({ tipo: 'invalido', especialidad: 'constructor', habilidades: 'nope' });
  assert.equal(fallback.tipo, 'propio');
  assert.equal(fallback.especialidad, 'mecatronica');
  assert.deepEqual(fallback.habilidades, []);
});

test('filtrarProyectos combines tipo, especialidad, and estado filters', () => {
  const list = [
    normalizarProyecto({ slug: 'a', tipo: 'propio', especialidad: 'embebidos', estado: 'en_desarrollo' }),
    normalizarProyecto({ slug: 'b', tipo: 'trabajo', especialidad: 'robotica', estado: 'terminado' }),
    normalizarProyecto({ slug: 'c', tipo: 'propio', especialidad: 'robotica', estado: 'investigacion' }),
  ];
  assert.equal(filtrarProyectos(list, { tipo: 'todos', especialidad: 'todas', estado: 'todos' }).length, 3);
  assert.deepEqual(
    filtrarProyectos(list, { tipo: 'propio', especialidad: 'robotica', estado: 'todos' }).map(p => p.slug),
    ['c']
  );
  assert.deepEqual(
    filtrarProyectos(list, { tipo: 'trabajo', especialidad: 'todas', estado: 'terminado' }).map(p => p.slug),
    ['b']
  );
});

test('data/proyectos.js catalog has valid unique projects with visible mechatronics skills', () => {
  assert.ok(Array.isArray(proyectos) && proyectos.length >= 3);
  const slugs = new Set();
  for (const raw of proyectos) {
    const p = normalizarProyecto(raw);
    assert.ok(!slugs.has(p.slug), `Duplicate slug: ${p.slug}`);
    slugs.add(p.slug);
    assert.ok(p.titulo_es.length > 5);
    assert.ok(p.resumen_es.length > 20);
    assert.ok(p.habilidades.length >= 3, `${p.slug} should list at least 3 skills`);
  }
});

test('buildProjectEntry and renderCatalogModule generate a valid normalized project entry', () => {
  const entry = buildProjectEntry({
    titulo_es: 'Controlador PID para invernadero',
    resumen_es: 'Sistema mecatrónico de control climático en altura.',
    tipo: 'trabajo',
    especialidad: 'control_iot',
    estado: 'piloto',
    contexto_es: 'Agroindustria en La Paz',
    habilidades: 'STM32, Control PID, Sensores I2C, PCB',
    puntos_es: 'Diseño de PCB de 4 capas; Lazo PID estable a ±0.5 °C',
    orden: 40,
  });
  assert.equal(entry.slug, 'controlador-pid-para-invernadero');
  assert.equal(entry.tipo, 'trabajo');
  assert.equal(entry.especialidad, 'control_iot');
  assert.deepEqual(entry.habilidades, ['STM32', 'Control PID', 'Sensores I2C', 'PCB']);
  assert.deepEqual(entry.puntos_es, ['Diseño de PCB de 4 capas', 'Lazo PID estable a ±0.5 °C']);

  const source = renderCatalogModule([...proyectos, entry]);
  assert.ok(source.includes('root.ZYKON_PROYECTOS'));
  assert.ok(source.includes('controlador-pid-para-invernadero'));
});
