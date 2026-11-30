((root, factory) => {
  const api = factory(
    typeof module !== 'undefined' && module.exports
      ? require('./core.js')
      : root.ZykonCore
  );
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ZykonPortal = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, core => {
  'use strict';

  const { normalizarProyecto, sanitizeSlug, safeUrl } = core;

  const PORTAL_ROLES = Object.freeze({ admin: true, cliente: true });
  const MSG_STATES = Object.freeze({ nuevo: true, leido: true, respondido: true });
  const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

  function isValidPortalRole(rol) {
    return typeof rol === 'string' && Object.hasOwn(PORTAL_ROLES, rol);
  }

  function canManageProjects(rol) {
    return rol === 'admin';
  }

  function canViewAllMessages(rol) {
    return rol === 'admin';
  }

  function canContactOrRequestInfo(rol) {
    return isValidPortalRole(rol);
  }

  function trimLen(v, max) {
    return String(v ?? '').trim().slice(0, max);
  }

  function validateMessageInput(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const nombre = trimLen(src.nombre, 120);
    const correo = trimLen(src.correo, 160);
    const empresa = trimLen(src.empresa, 120);
    const tipo_proyecto = trimLen(src.tipo_proyecto, 80);
    const proyecto_slug = src.proyecto_slug ? sanitizeSlug(src.proyecto_slug, '') : '';
    const mensaje = trimLen(src.mensaje, 2500);

    const errors = [];
    if (!nombre) errors.push('nombre');
    if (!correo || !EMAIL_RE.test(correo)) errors.push('correo');
    if (!mensaje) errors.push('mensaje');

    if (errors.length) return { ok: false, errors };
    return {
      ok: true,
      errors: [],
      value: { nombre, correo, empresa, tipo_proyecto, proyecto_slug, mensaje },
    };
  }

  function splitField(v, sep) {
    if (Array.isArray(v)) return v.map(x => String(x ?? '').trim()).filter(Boolean);
    return String(v ?? '').split(sep).map(s => s.trim()).filter(Boolean);
  }

  function validateAdminProjectInput(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const titulo_es = trimLen(src.titulo_es, 160);
    const resumen_es = trimLen(src.resumen_es, 1000);
    const habilidades = splitField(src.habilidades, ',');

    const errors = [];
    if (!titulo_es) errors.push('titulo_es');
    if (!resumen_es) errors.push('resumen_es');
    if (!habilidades.length) errors.push('habilidades');
    if (errors.length) return { ok: false, errors };

    const safeHref = src.enlace_url ? safeUrl(src.enlace_url) : null;
    const enlaces = safeHref
      ? [{ es: trimLen(src.enlace_es, 60) || 'Ver más', en: trimLen(src.enlace_en, 60) || 'Learn more', url: safeHref }]
      : [];

    const value = normalizarProyecto({
      slug: sanitizeSlug(src.slug || titulo_es, Date.now()),
      orden: Number.isFinite(Number(src.orden)) ? Number(src.orden) : 40,
      publicado: src.publicado !== false,
      tipo: src.tipo,
      especialidad: src.especialidad,
      estado: src.estado,
      widget: src.widget || null,
      contexto_es: trimLen(src.contexto_es, 160),
      contexto_en: trimLen(src.contexto_en, 160),
      etiqueta_es: trimLen(src.etiqueta_es, 120),
      etiqueta_en: trimLen(src.etiqueta_en, 120),
      titulo_es,
      titulo_en: trimLen(src.titulo_en, 160),
      resumen_es,
      resumen_en: trimLen(src.resumen_en, 1000),
      ficha_ampliada_es: trimLen(src.ficha_ampliada_es, 2000),
      ficha_ampliada_en: trimLen(src.ficha_ampliada_en, 2000),
      habilidades,
      puntos_es: splitField(src.puntos_es, ';'),
      puntos_en: splitField(src.puntos_en, ';'),
      cifras: Array.isArray(src.cifras) ? src.cifras : [],
      enlaces,
      imagen_url: src.imagen_url ? safeUrl(src.imagen_url, { allowRelative: false }) : null,
    });

    return { ok: true, errors: [], value };
  }

  function normalizeMessageRow(row) {
    const src = row && typeof row === 'object' ? row : {};
    const estado = typeof src.estado === 'string' && Object.hasOwn(MSG_STATES, src.estado) ? src.estado : 'nuevo';
    return {
      id: src.id ?? null,
      user_id: typeof src.user_id === 'string' ? src.user_id : '',
      nombre: trimLen(src.nombre, 120),
      correo: trimLen(src.correo, 160),
      empresa: trimLen(src.empresa, 120),
      tipo_proyecto: trimLen(src.tipo_proyecto, 80),
      proyecto_slug: src.proyecto_slug ? sanitizeSlug(src.proyecto_slug, '') : '',
      mensaje: trimLen(src.mensaje, 2500),
      estado,
      creado: typeof src.creado === 'string' ? src.creado : new Date().toISOString(),
    };
  }

  return {
    PORTAL_ROLES,
    MSG_STATES,
    isValidPortalRole,
    canManageProjects,
    canViewAllMessages,
    canContactOrRequestInfo,
    validateMessageInput,
    validateAdminProjectInput,
    normalizeMessageRow,
  };
});
