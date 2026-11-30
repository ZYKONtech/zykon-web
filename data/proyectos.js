/**
 * Catálogo local de proyectos propios y trabajos de Zykon LLC.
 *
 * Cómo agregar un proyecto nuevo en menos de 1 minuto:
 *   Opción 1 (asistente interactivo): ejecuta `node scripts/agregar-proyecto.mjs`
 *   Opción 2 (manual): copia el bloque de ejemplo de abajo y agrégalo al array ZYKON_PROYECTOS.
 *
 * Valores válidos:
 *   - tipo:         "propio" (I+D / producto propio) | "trabajo" (encargo / cliente / colaboración)
 *   - especialidad: "robotica" | "embebidos" | "control_iot" | "ia_borde" | "energia_solar" | "mecatronica"
 *   - estado:       "idea" | "en_desarrollo" | "piloto" | "investigacion" | "terminado"
 *   - widget:       null | "altitud" | "solar" | "brazo"
 *
 * Ejemplo mínimo:
 * {
 *   slug: "mi-proyecto",
 *   orden: 40,
 *   publicado: true,
 *   tipo: "trabajo",
 *   especialidad: "control_iot",
 *   estado: "terminado",
 *   widget: null,
 *   contexto_es: "Cliente / colaboración",
 *   contexto_en: "Client / collaboration",
 *   etiqueta_es: "Entregado en producción",
 *   etiqueta_en: "Delivered in production",
 *   titulo_es: "Título claro del proyecto o trabajo",
 *   titulo_en: "Clear title of the project or engagement",
 *   resumen_es: "Qué problema mecatrónico resolvimos y qué resultado medible se obtuvo.",
 *   resumen_en: "What mechatronics problem we solved and the measurable outcome.",
 *   habilidades: ["ESP32", "Diseño PCB", "Control PID", "CAD / Impresión 3D", "Telemetría"],
 *   puntos_es: ["Logro técnico 1", "Logro técnico 2"],
 *   puntos_en: ["Technical achievement 1", "Technical achievement 2"],
 *   cifras: [{ valor: "±0.2 °C", es: "estabilidad térmica", en: "thermal stability" }],
 *   enlaces: [{ es: "Ver demo", en: "View demo", url: "https://..." }],
 *   imagen_url: null
 * }
 */
((root, factory) => {
  const data = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  else root.ZYKON_PROYECTOS = data;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => ([
  {
    slug: 'flujo-co2',
    orden: 10,
    publicado: true,
    tipo: 'propio',
    especialidad: 'control_iot',
    estado: 'en_desarrollo',
    widget: 'altitud',
    contexto_es: 'I+D propio · Instrumentación ambiental en altura',
    contexto_en: 'In-house R&D · High-altitude environmental instrumentation',
    etiqueta_es: 'Probado con un simulador del hardware',
    etiqueta_en: 'Tested with a hardware simulator',
    titulo_es: 'Flujo CO₂ Altiplano: medir el suelo donde la presión es 37 % menor',
    titulo_en: 'Flujo CO₂ Altiplano: measuring soil where air pressure is 37% lower',
    resumen_es: 'Una cámara cerrada mide cuánto CO₂ respira el suelo. En el Altiplano, un sensor NDIR calibrado a nivel del mar lee muy por debajo de lo real y ese error pasa directo al flujo. Hicimos el nodo, la nube y la plataforma que corrige cada lectura con una calibración versionada.',
    resumen_en: 'A closed chamber measures how much CO₂ the soil breathes out. On the Altiplano, an NDIR sensor calibrated at sea level reads far below the true value, and that error goes straight into the flux. We built the node, the cloud and the platform that corrects every reading with a versioned calibration.',
    ficha_ampliada_es: 'Incluye diseño mecánico de cámara cilíndrica (20 cm diámetro, collar de inserción), esquema eléctrico del nodo ESP32 + K30 FR + doble BME280 + MPXV7002DP/ADS1115, firmware con cola en microSD, y despliegue llave en mano en Supabase con roles Calibrador y Visualizador. Tiempo estimado de adaptación para campañas nuevas: 3 a 5 semanas.',
    ficha_ampliada_en: 'Includes cylindrical chamber mechanical design (20 cm diameter, insertion collar), ESP32 + K30 FR + dual BME280 + MPXV7002DP/ADS1115 schematic, microSD-buffered firmware, and turnkey Supabase deployment with Calibrator and Viewer roles. Estimated adaptation time for new field campaigns: 3–5 weeks.',
    ficha_ampliada_es: 'Arquitectura entregable: nodo autónomo IP65 con batería Li-Ion 2S, PCB de interconexión para K30 FR + doble BME280 + MPXV7002DP/ADS1115 + GPS NEO-6M, firmware C++ con cola en microSD y plataforma web con calibración versionada y control de acceso por roles en PostgreSQL.',
    ficha_ampliada_en: 'Deliverable architecture: IP65 autonomous node with 2S Li-Ion battery, carrier PCB for K30 FR + dual BME280 + MPXV7002DP/ADS1115 + NEO-6M GPS, C++ firmware with microSD queue, and web platform with versioned calibration and PostgreSQL role-based access.',
    habilidades: [
      'ESP32 / Firmware 1 Hz',
      'Sensores NDIR + BME280 + ΔP',
      'Diseño mecánico de cámara',
      'Compensación barométrica',
      'Respaldo microSD offline',
      'Supabase / PostgreSQL RLS',
    ],
    puntos_es: [
      'Nodo ESP32 con Senseair K30 FR, dos BME280, ΔP, GPS y sensores de suelo.',
      'Una fila por segundo; sin señal guarda en la SD y la sube sola al volver.',
      'Flujo por regresión lineal, con R² y control de calidad automático.',
      'Roles de calibrador y visualizador que protege la base de datos, no solo la página.',
    ],
    puntos_en: [
      'ESP32 node with a Senseair K30 FR, two BME280s, ΔP, GPS and soil sensors.',
      'One row per second; without signal it saves to SD and uploads on its own when back online.',
      'Flux by linear regression, with R² and automatic quality control.',
      'Calibrator and viewer roles enforced by the database, not just the page.',
    ],
    cifras: [],
    enlaces: [
      { es: 'Probar la plataforma', en: 'Try the platform', url: '#demo' },
    ],
    imagen_url: null,
  },
  {
    slug: 'solar-flow',
    orden: 20,
    publicado: true,
    tipo: 'propio',
    especialidad: 'energia_solar',
    estado: 'en_desarrollo',
    widget: 'solar',
    contexto_es: 'I+D propio · Energía solar flotante en embalses andinos',
    contexto_en: 'In-house R&D · Floating solar on Andean reservoirs',
    etiqueta_es: 'Piloto en diseño',
    etiqueta_en: 'Pilot in design',
    titulo_es: 'Solar Flow: paneles solares flotantes para el altiplano',
    titulo_en: 'Solar Flow: floating solar panels for the Altiplano',
    resumen_es: 'Una plataforma de validación doble: un arreglo fotovoltaico flotante sobre un embalse y otro igual en tierra firme, lado a lado, para medir con datos propios cuánto rinde la energía solar flotante a gran altitud en Bolivia.',
    resumen_en: 'A twin validation platform: a floating photovoltaic array on a reservoir and an identical one on land, side by side, to measure with our own data how floating solar performs at high altitude in Bolivia.',
    ficha_ampliada_es: 'Entregables del piloto: ingeniería de flotadores y fondeo para altura andina, instrumentación sincronizada de piranómetro + sensores PT100 de temperatura de celda + medición DC/AC en ambos arreglos, y dashboard comparativo de rendimiento energético y evaporación evitada.',
    ficha_ampliada_en: 'Pilot deliverables: pontoon and mooring engineering for Andean altitude, synchronized pyranometer + PT100 cell-temperature + DC/AC metering on both arrays, and comparative dashboard for energy yield and avoided evaporation.',
    ficha_ampliada_es: 'Alcance técnico del piloto: diseño estructural de flotadores y fondeo para embalses altoandinos, instrumentación gemela (piranómetro, Pt100 en cara posterior de módulos, potencia DC/AC), registro local con respaldo y análisis comparativo de ganancia térmica y reducción de evaporación.',
    ficha_ampliada_en: 'Pilot technical scope: pontoon and mooring structural design for high-Andean reservoirs, twin instrumentation (pyranometer, back-sheet Pt100 sensors, DC/AC power), local backed-up logging, and comparative thermal-gain and evaporation analysis.',
    habilidades: [
      'Instrumentación fotovoltaica',
      'Modelado térmico (Faiman)',
      'Estructura flotante y anclaje',
      'Adquisición de irradiancia',
      'Telemetría comparativa',
    ],
    puntos_es: [
      'Dos arreglos gemelos, flotante y terrestre, con la misma instrumentación para compararlos en idénticas condiciones.',
      'Telemetría de generación, irradiancia y temperatura de módulos en ambos arreglos.',
      'Sobre el agua los módulos trabajan más fríos, y su sombra reduce la evaporación y el crecimiento de algas.',
      'Planteado por fases: piloto, escalamiento y réplica en otros embalses de la región.',
    ],
    puntos_en: [
      'Twin arrays, floating and on land, with the same instrumentation so they are compared under identical conditions.',
      'Telemetry of generation, irradiance and module temperature on both arrays.',
      'On water the modules run cooler, and their shade cuts evaporation and algae growth.',
      'Planned in phases: pilot, scale-up and replication on other reservoirs in the region.',
    ],
    cifras: [],
    enlaces: [],
    imagen_url: null,
  },
  {
    slug: 'brazo-llm',
    orden: 30,
    publicado: true,
    tipo: 'trabajo',
    especialidad: 'robotica',
    estado: 'investigacion',
    widget: 'brazo',
    contexto_es: 'Investigación conjunta · Universidad Católica Boliviana (IEEE HRFEST 2026)',
    contexto_en: 'Joint research · Universidad Católica Boliviana (IEEE HRFEST 2026)',
    etiqueta_es: 'Paper para IEEE HRFEST 2026, con la Universidad Católica Boliviana',
    etiqueta_en: 'Paper for IEEE HRFEST 2026, with Universidad Católica Boliviana',
    titulo_es: 'Un brazo que entiende español: el modelo propone, la validación decide',
    titulo_en: 'An arm that understands Spanish: the model proposes, validation decides',
    resumen_es: 'Probamos LLM locales como planificadores de un brazo de 4 GDL con Kinect. El modelo solo devuelve un plan en JSON; percepción, alcance, cinemática inversa y autorización de motores son deterministas, así que nunca mueve una articulación por su cuenta.',
    resumen_en: 'We tested local LLMs as planners for a 4-DOF arm with a Kinect. The model only returns a JSON plan; perception, reachability, inverse kinematics and motor authorization are deterministic, so it never moves a joint on its own.',
    ficha_ampliada_es: 'Arquitectura reproducible en ROS 2 Humble sobre Jetson Orin Nano: calibración extrínseca cámara-base, validación en 4 capas (esquema JSON, grounding 3D, envolvente de alcance a 636 mm y safety guard cinemático) y protocolo de benchmark con 120 comandos en español. Disponible para transferencia tecnológica o integración en celdas robotizadas.',
    ficha_ampliada_en: 'Reproducible ROS 2 Humble architecture on Jetson Orin Nano: camera-to-base extrinsic calibration, 4-layer deterministic validation (JSON schema, 3D grounding, 636 mm reach envelope, and kinematic safety guard), and 120-command Spanish benchmark protocol. Available for tech transfer or robotic cell integration.',
    ficha_ampliada_es: 'Detalles para integración industrial o académica: arquitectura ROS 2 Humble en Jetson Orin Nano, validación en 4 capas (esquema JSON estricto, grounding contra escena RGB-D, envolvente de alcance 636 mm y safety guard articular), reproducible con modelos cuantizados de 3B a 14B sin dependencia de nube externa.',
    ficha_ampliada_en: 'Industrial/academic integration details: ROS 2 Humble stack on Jetson Orin Nano, 4-layer deterministic validation (strict JSON schema, RGB-D scene grounding, 636 mm reach envelope, and joint safety guard), reproducible with local 3B–14B quantized models without cloud dependency.',
    habilidades: [
      'Manipulador 4 GDL (DH / IK)',
      'ROS 2 Humble',
      'Visión RGB-D (Kinect)',
      'Jetson Orin Nano',
      'LLM locales (Ollama)',
      'Safety guard determinista',
    ],
    puntos_es: [],
    puntos_en: [],
    cifras: [
      { valor: '10', es: 'LLM locales en una Jetson Orin Nano', en: 'local LLMs on a Jetson Orin Nano' },
      { valor: '3B–14B', es: 'parámetros, cuantizados a 4 bits', en: 'parameters, 4-bit quantized' },
      { valor: '120', es: 'instrucciones en español, 3 corridas cada una', en: 'Spanish instructions, 3 runs each' },
    ],
    enlaces: [],
    imagen_url: null,
  },
]));
