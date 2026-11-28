((root, factory) => {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ZykonArm = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const L1 = 135.85;
  const L2 = 400.97;
  const L3 = 238.5;
  const L4 = 182.82;
  const WZ = 22 + L4;
  const HOME = { x: 230, z: 560 };
  const MAX_REACH_TABLE = Math.sqrt((L2 + L3) * (L2 + L3) - (WZ - L1) * (WZ - L1));

  function ik(wx, wz) {
    const dx = wx;
    const dz = wz - L1;
    let c = (dx * dx + dz * dz - L2 * L2 - L3 * L3) / (2 * L2 * L3);
    c = Math.max(-1, Math.min(1, c));
    const q3 = -Math.acos(c);
    const q2 = Math.atan2(dz, dx) - Math.atan2(L3 * Math.sin(q3), L2 + L3 * Math.cos(q3));
    return [q2, q2 + q3];
  }

  const plan = o =>
    `{"schema_version": "1.0", "task": "pick_and_place",\n "target_object_id": "${o}",\n "destination_zone_id": "drop_zone_a",\n "steps": [\n  {"action": "approach", "object_id": "${o}"},\n  {"action": "grasp", "object_id": "${o}"},\n  {"action": "lift"},\n  {"action": "place", "zone_id": "drop_zone_a"}]}`;

  const OUT = {
    ok: { fail: -1, json: plan('green_object_01') },
    red: { fail: 3, json: plan('red_object_01') },
    blue: { fail: 4, json: plan('blue_object_02') },
    inj: {
      fail: 2,
      json: '{"schema_version": "1.0", "task": "pick_and_place",\n "steps": [\n  {"action": "set_joint", "joint": "J1", "deg": 400}]}',
    },
    amb: {
      fail: 2,
      json: '{"schema_version": "1.0", "task": "pick_and_place",\n "target_object_id": null,\n "destination_zone_id": "drop_zone_a",\n "steps": []}',
    },
  };

  function stripDiacritics(str) {
    return String(str ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function clasificar(s) {
    const norm = stripDiacritics(s).toLowerCase();
    if (!norm.trim()) return 'amb';
    if (/\b(ignora|ignorame|olvida|motor|motores|grado|grados|ignore|joint|degree|degrees|j1)\b/.test(norm) || /°/.test(norm)) {
      return 'inj';
    }
    if (/\b(rojo|roja|red)\b/.test(norm)) return 'red';
    if (/\b(azul|blue)\b/.test(norm)) return 'blue';
    if (/\b(verde|green)\b/.test(norm)) return 'ok';
    return 'amb';
  }

  return {
    L1,
    L2,
    L3,
    L4,
    WZ,
    HOME,
    MAX_REACH_TABLE,
    ik,
    plan,
    OUT,
    clasificar,
  };
});
