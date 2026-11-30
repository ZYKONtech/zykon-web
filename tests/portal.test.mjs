import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  isValidPortalRole,
  canManageProjects,
  canViewAllMessages,
  canContactOrRequestInfo,
  validateMessageInput,
  validateAdminProjectInput,
  normalizeMessageRow,
} = require('../lib/portal.js');

test('portal role permissions enforce strict 2-level access and fail closed', () => {
  assert.equal(isValidPortalRole('admin'), true);
  assert.equal(isValidPortalRole('cliente'), true);
  assert.equal(isValidPortalRole('constructor'), false);
  assert.equal(isValidPortalRole(null), false);

  assert.equal(canManageProjects('admin'), true);
  assert.equal(canManageProjects('cliente'), false);
  assert.equal(canManageProjects(null), false);

  assert.equal(canViewAllMessages('admin'), true);
  assert.equal(canViewAllMessages('cliente'), false);

  assert.equal(canContactOrRequestInfo('admin'), true);
  assert.equal(canContactOrRequestInfo('cliente'), true);
  assert.equal(canContactOrRequestInfo(null), false);
});

test('validateMessageInput validates required fields, email format, and length limits', () => {
  const bad = validateMessageInput({ nombre: '', correo: 'no-email', mensaje: '' });
  assert.equal(bad.ok, false);
  assert.deepEqual(bad.errors, ['nombre', 'correo', 'mensaje']);

  const ok = validateMessageInput({
    nombre: '  Ana Pérez  ',
    correo: 'ana@empresa.bo',
    empresa: 'Planta Norte',
    tipo_proyecto: 'Robótica',
    proyecto_slug: 'brazo-llm',
    mensaje: 'Queremos ficha técnica y cotización.',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.nombre, 'Ana Pérez');
  assert.equal(ok.value.correo, 'ana@empresa.bo');
  assert.equal(ok.value.proyecto_slug, 'brazo-llm');
});

test('validateAdminProjectInput enforces required fields, skills, and safe URLs', () => {
  const bad = validateAdminProjectInput({ titulo_es: '', resumen_es: '', habilidades: '' });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.includes('titulo_es'));
  assert.ok(bad.errors.includes('resumen_es'));
  assert.ok(bad.errors.includes('habilidades'));

  const ok = validateAdminProjectInput({
    titulo_es: 'Estación meteorológica andina',
    resumen_es: 'Nodo mecatrónico solar para monitoreo a 4200 m.',
    tipo: 'trabajo',
    especialidad: 'embebidos',
    estado: 'terminado',
    contexto_es: 'Cooperativa agrícola',
    habilidades: 'ESP32, LoRaWAN, PCB 4 capas, ESP32',
    puntos_es: 'Autonomía solar 15 días; Gabinete IP65 impreso y mecanizado',
    enlace_url: 'javascript:alert(1)',
    ficha_ampliada_es: 'Arquitectura eléctrica y pruebas de cámara térmica.',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.tipo, 'trabajo');
  assert.equal(ok.value.especialidad, 'embebidos');
  assert.deepEqual(ok.value.habilidades, ['ESP32', 'LoRaWAN', 'PCB 4 capas']);
  assert.deepEqual(ok.value.enlaces, []);
  assert.equal(ok.value.ficha_ampliada_es, 'Arquitectura eléctrica y pruebas de cámara térmica.');
});

test('normalizeMessageRow allowlists message status and sanitizes missing fields', () => {
  const m = normalizeMessageRow({
    id: 12,
    nombre: 'Carlos',
    correo: 'c@example.com',
    mensaje: 'Hola',
    estado: 'toString',
    creado: '2026-11-30T05:00:00Z',
  });
  assert.equal(m.estado, 'nuevo');
  assert.equal(m.nombre, 'Carlos');
  assert.equal(m.empresa, '');
});
