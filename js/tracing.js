// js/tracing.js
import { clamp, dist2D, fmt, isEditableElement, pointToSegmentDist } from './utils.js?v=6';

export const TRACING_SECTIONS = [
  {
    id: 'section_1',
    code: 'SECTION 1',
    title: 'Soft tissue, External cranium, Vertebrae',
    color: '#34D399'
  },
  {
    id: 'section_2',
    code: 'SECTION 2',
    title: 'Cranial base & Ear rod',
    color: '#38BDF8'
  },
  {
    id: 'section_3',
    code: 'SECTION 3',
    title: 'Maxilla & Midface',
    color: '#C084FC'
  },
  {
    id: 'section_4',
    code: 'SECTION 4',
    title: 'Mandible',
    color: '#F59E0B'
  },
  {
    id: 'section_5',
    code: 'SECTION 5',
    title: 'Teeth (Template)',
    color: '#F472B6'
  }
];

export const TRACING_STRUCTURES = [
  // SECTION 1: Soft tissue, External cranium, Vertebrae
  {
    code: '1-1',
    id: 's1_soft_tissue_upper',
    sectionId: 'section_1',
    kind: 'line',
    name: 'Soft tissue profile - Upper',
    defaultMode: 'single',
    color: '#34D399'
  },
  {
    code: '1-2',
    id: 's1_soft_tissue_lower',
    sectionId: 'section_1',
    kind: 'line',
    name: 'Soft tissue profile - Lower',
    defaultMode: 'single',
    color: '#34D399'
  },
  {
    code: '2-1',
    id: 's1_external_frontal',
    sectionId: 'section_1',
    kind: 'line',
    name: 'External contour - Frontal',
    defaultMode: 'single',
    color: '#34D399'
  },
  {
    code: '2-2',
    id: 's1_external_occipital',
    sectionId: 'section_1',
    kind: 'line',
    name: 'External contour - Occipital',
    defaultMode: 'single',
    color: '#34D399'
  },
  {
    code: '3-1',
    id: 's1_vertebra_c3',
    sectionId: 'section_1',
    kind: 'line',
    name: 'Cervical vertebra - C3',
    defaultMode: 'single',
    color: '#34D399'
  },
  {
    code: '3-2',
    id: 's1_vertebra_c4',
    sectionId: 'section_1',
    kind: 'line',
    name: 'Cervical vertebra - C4',
    defaultMode: 'single',
    color: '#34D399'
  },

  // SECTION 2: Cranial base & Ear rod
  {
    code: '1-1',
    id: 's2_internal_frontal',
    sectionId: 'section_2',
    kind: 'line',
    name: 'Internal border - Frontal',
    defaultMode: 'single',
    color: '#38BDF8'
  },
  {
    code: '1-2',
    id: 's2_internal_occipital',
    sectionId: 'section_2',
    kind: 'line',
    name: 'Internal border - Occipital',
    defaultMode: 'single',
    color: '#38BDF8'
  },
  {
    code: '2',
    id: 's2_sella_turcica',
    sectionId: 'section_2',
    kind: 'line',
    name: 'Sella turcica',
    defaultMode: 'single',
    color: '#38BDF8'
  },
  {
    code: '3',
    id: 's2_planum_sphenoidale',
    sectionId: 'section_2',
    kind: 'line',
    name: 'Planum sphenoidale',
    defaultMode: 'single',
    color: '#38BDF8'
  },
  {
    code: '4',
    id: 's2_dorsum_sellae_clivus',
    sectionId: 'section_2',
    kind: 'line',
    name: 'Dorsum sellae & posterior skull base',
    defaultMode: 'single',
    color: '#38BDF8'
  },
  {
    code: '5',
    id: 's2_middle_occipital',
    sectionId: 'section_2',
    kind: 'line',
    name: 'Middle portion of occipital',
    defaultMode: 'single',
    color: '#38BDF8'
  },
  {
    code: '6',
    id: 's2_middle_cranial_fossa',
    sectionId: 'section_2',
    kind: 'line',
    name: 'Floor of middle cranial fossa',
    defaultMode: 'single',
    color: '#38BDF8'
  },
  {
    code: '7',
    id: 's2_ear_rod',
    sectionId: 'section_2',
    kind: 'line',
    name: 'Ear rod',
    defaultMode: 'single',
    color: '#38BDF8'
  },

  // SECTION 3: Maxilla & Midface
  {
    code: '1',
    id: 's3_nasal_bone',
    sectionId: 'section_3',
    kind: 'line',
    name: 'Nasal bone',
    defaultMode: 'single',
    color: '#C084FC'
  },
  {
    code: '2',
    id: 's3_orbit',
    sectionId: 'section_3',
    kind: 'line',
    name: 'Orbit',
    defaultMode: 'bilateral',
    color: '#C084FC'
  },
  {
    code: '3',
    id: 's3_key_ridge',
    sectionId: 'section_3',
    kind: 'line',
    name: 'Key ridge',
    defaultMode: 'bilateral',
    color: '#C084FC'
  },
  {
    code: '4',
    id: 's3_pt_fissure',
    sectionId: 'section_3',
    kind: 'line',
    name: 'Pt fissure (Pterygomaxillary fissure)',
    defaultMode: 'bilateral',
    color: '#C084FC'
  },
  {
    code: '5-1',
    id: 's3_palatal_anterior',
    sectionId: 'section_3',
    kind: 'line',
    name: 'Palatal outline - Anterior (Pr–A–ANS)',
    defaultMode: 'single',
    color: '#C084FC'
  },
  {
    code: '5-2',
    id: 's3_palatal_floor',
    sectionId: 'section_3',
    kind: 'line',
    name: 'Palatal outline - Floor (ANS–PNS)',
    defaultMode: 'single',
    color: '#C084FC'
  },
  {
    code: '5-3',
    id: 's3_palatal_palatal',
    sectionId: 'section_3',
    kind: 'line',
    name: 'Palatal outline - Palatal (PNS–PPr)',
    defaultMode: 'single',
    color: '#C084FC'
  },

  // SECTION 4: Mandible
  {
    code: '1',
    id: 's4_symphysis',
    sectionId: 'section_4',
    kind: 'line',
    name: 'Symphysis',
    defaultMode: 'single',
    color: '#F59E0B'
  },
  {
    code: '2',
    id: 's4_internal_symphysis',
    sectionId: 'section_4',
    kind: 'line',
    name: 'Internal symphysis',
    defaultMode: 'single',
    color: '#F59E0B'
  },
  {
    code: '3',
    id: 's4_inferior_border',
    sectionId: 'section_4',
    kind: 'line',
    name: 'Inferior border',
    defaultMode: 'bilateral',
    color: '#F59E0B'
  },
  {
    code: '4',
    id: 's4_posterior_border_ramus',
    sectionId: 'section_4',
    kind: 'line',
    name: 'Posterior border (Ramus)',
    defaultMode: 'bilateral',
    color: '#F59E0B'
  },
  {
    code: '5',
    id: 's4_condyle',
    sectionId: 'section_4',
    kind: 'line',
    name: 'Condyle',
    defaultMode: 'bilateral',
    color: '#F59E0B'
  },
  {
    code: '6',
    id: 's4_notch_coronoid',
    sectionId: 'section_4',
    kind: 'line',
    name: 'Notch (Mandibular notch & Coronoid)',
    defaultMode: 'bilateral',
    color: '#F59E0B'
  },
  {
    code: '7',
    id: 's4_anterior_border_ramus',
    sectionId: 'section_4',
    kind: 'line',
    name: 'Anterior border (Ramus)',
    defaultMode: 'bilateral',
    color: '#F59E0B'
  },

  // SECTION 5: Teeth (Template)
  {
    code: '1',
    id: 's5_tooth_u1',
    sectionId: 'section_5',
    kind: 'template',
    toothCode: 'U1',
    name: 'Maxillary central incisor (U1)',
    defaultMode: 'template',
    color: '#F472B6'
  },
  {
    code: '2',
    id: 's5_tooth_l1',
    sectionId: 'section_5',
    kind: 'template',
    toothCode: 'L1',
    name: 'Mandibular central incisor (L1)',
    defaultMode: 'template',
    color: '#F472B6'
  },
  {
    code: '3',
    id: 's5_tooth_u6',
    sectionId: 'section_5',
    kind: 'template',
    toothCode: 'U6',
    name: 'Maxillary first molar (U6)',
    defaultMode: 'template',
    color: '#F472B6'
  },
  {
    code: '4',
    id: 's5_tooth_l6',
    sectionId: 'section_5',
    kind: 'template',
    toothCode: 'L6',
    name: 'Mandibular first molar (L6)',
    defaultMode: 'template',
    color: '#F472B6'
  }
];

/**
 * 표준 측모 치아 윤곽선 베지어 템플릿 (tooth_templates.json 기반)
 */
export const TOOTH_TEMPLATE_DEFS = {
  U1: {
    width_ratio: 0.34,
    defaultMm: 23.0,
    defaultRotation: -20,
    flipU: false,
    vOffset: 0.0,
    segments: [
      { p0: [0.0, 0.0], c1: [-0.0037, 0.1157], c2: [0.0871, 0.2477], p1: [0.2736, 0.3092] },
      { p0: [0.2736, 0.3092], c1: [0.352, 0.3349], c2: [0.3918, 0.3422], p1: [0.4806, 0.3681] },
      { p0: [0.4806, 0.3681], c1: [0.5109, 0.377], c2: [0.5704, 0.4713], p1: [0.6701, 0.4249] },
      { p0: [0.6701, 0.4249], c1: [0.7821, 0.3728], c2: [0.9944, 0.1282], p1: [1.0, 0.0] },
      { p0: [1.0, 0.0], c1: [1.0052, -0.1182], c2: [0.8801, -0.0547], p1: [0.7836, -0.1359] },
      { p0: [0.7836, -0.1359], c1: [0.7099, -0.1978], c2: [0.7161, -0.3278], p1: [0.6099, -0.3659] },
      { p0: [0.6099, -0.3659], c1: [0.5703, -0.3802], c2: [0.5288, -0.2858], p1: [0.4626, -0.2786] },
      { p0: [0.4626, -0.2786], c1: [0.2089, -0.2509], c2: [0.0042, -0.1302], p1: [0.0, 0.0] }
    ]
  },
  L1: {
    width_ratio: 0.26,
    defaultMm: 21.0,
    defaultRotation: 20,
    flipU: true,
    vOffset: 0.0,
    segments: [
      { p0: [0.0, 0.0], c1: [-0.0007, 0.0794], c2: [0.0159, 0.2451], p1: [0.205, 0.3958] },
      { p0: [0.205, 0.3958], c1: [0.261, 0.4405], c2: [0.3894, 0.5208], p1: [0.4766, 0.5702] },
      { p0: [0.4766, 0.5702], c1: [0.5346, 0.6032], c2: [0.6058, 0.64], p1: [0.6677, 0.6094] },
      { p0: [0.6677, 0.6094], c1: [0.7794, 0.5544], c2: [1.0005, 0.1666], p1: [1.0, 0.0] },
      { p0: [1.0, 0.0], c1: [0.9997, -0.0903], c2: [0.824, -0.0617], p1: [0.7782, -0.1288] },
      { p0: [0.7782, -0.1288], c1: [0.7251, -0.2066], c2: [0.7279, -0.2966], p1: [0.6698, -0.3995] },
      { p0: [0.6698, -0.3995], c1: [0.6424, -0.4481], c2: [0.5789, -0.4525], p1: [0.5231, -0.4265] },
      { p0: [0.5231, -0.4265], c1: [0.455, -0.395], c2: [0.3526, -0.4122], p1: [0.2846, -0.3825] },
      { p0: [0.2846, -0.3825], c1: [0.111, -0.3061], c2: [0.0011, -0.1239], p1: [0.0, 0.0] }
    ]
  },
  U6: {
    width_ratio: 0.4269,
    defaultMm: 21.0,
    defaultRotation: 0,
    flipU: false,
    vOffset: 0.32,
    segments: [
      { p0: [0.0, 0.0], c1: [0.0004, 0.0456], c2: [0.0949, 0.1561], p1: [0.2016, 0.1883] },
      { p0: [0.2016, 0.1883], c1: [0.3095, 0.2207], c2: [0.3516, 0.1502], p1: [0.4962, 0.1653] },
      { p0: [0.4962, 0.1653], c1: [0.6431, 0.1803], c2: [0.7641, 0.346], p1: [0.8724, 0.3582] },
      { p0: [0.8724, 0.3582], c1: [0.9237, 0.364], c2: [0.9924, 0.2256], p1: [1.0, 0.0] },
      { p0: [1.0, 0.0], c1: [1.0052, -0.1534], c2: [0.9377, -0.4034], p1: [0.9372, -0.5005] },
      { p0: [0.9372, -0.5005], c1: [0.9365, -0.6364], c2: [0.9719, -0.635], p1: [0.9688, -0.7878] },
      { p0: [0.9688, -0.7878], c1: [0.967, -0.8751], c2: [0.915, -0.9928], p1: [0.7955, -1.0] },
      { p0: [0.7955, -1.0], c1: [0.7255, -1.0042], c2: [0.5341, -0.7231], p1: [0.4509, -0.767] },
      { p0: [0.4509, -0.767], c1: [0.2372, -0.8801], c2: [0.0217, -0.8484], p1: [0.011, -0.6934] },
      { p0: [0.011, -0.6934], c1: [-0.001, -0.5205], c2: [0.1283, -0.6036], p1: [0.1245, -0.3785] },
      { p0: [0.1245, -0.3785], c1: [0.1183, -0.0036], c2: [-0.0016, -0.1771], p1: [0.0, 0.0] }
    ]
  },
  L6: {
    width_ratio: 0.4487,
    defaultMm: 22.0,
    defaultRotation: 0,
    flipU: true,
    vOffset: 0.37,
    segments: [
      { p0: [0.0, 0.0], c1: [-0.0007, 0.1153], c2: [0.1782, 0.2379], p1: [0.3201, 0.2559] },
      { p0: [0.3201, 0.2559], c1: [0.503, 0.2794], c2: [0.5474, 0.0775], p1: [0.675, 0.0853] },
      { p0: [0.675, 0.0853], c1: [0.7458, 0.0898], c2: [0.8415, 0.2017], p1: [0.8828, 0.1891] },
      { p0: [0.8828, 0.1891], c1: [0.9311, 0.1745], c2: [1.0018, 0.0883], p1: [1.0, 0.0] },
      { p0: [1.0, 0.0], c1: [0.9979, -0.103], c2: [0.9519, -0.201], p1: [0.9463, -0.2644] },
      { p0: [0.9463, -0.2644], c1: [0.9422, -0.3104], c2: [0.9731, -0.5206], p1: [0.9738, -0.5698] },
      { p0: [0.9738, -0.5698], c1: [0.9745, -0.6207], c2: [0.9495, -0.6411], p1: [0.9404, -0.7209] },
      { p0: [0.9404, -0.7209], c1: [0.9317, -0.7975], c2: [0.9339, -0.8421], p1: [0.9303, -0.8848] },
      { p0: [0.9303, -0.8848], c1: [0.9257, -0.9414], c2: [0.8776, -1.0067], p1: [0.8472, -1.0] },
      { p0: [0.8472, -1.0], c1: [0.7565, -0.9799], c2: [0.6475, -0.7599], p1: [0.5638, -0.7777] },
      { p0: [0.5638, -0.7777], c1: [0.3578, -0.8215], c2: [0.0063, -0.8072], p1: [0.0026, -0.6372] },
      { p0: [0.0026, -0.6372], c1: [-0.0001, -0.5141], c2: [0.1521, -0.5509], p1: [0.2645, -0.515] },
      { p0: [0.2645, -0.515], c1: [0.3565, -0.4854], c2: [0.4534, -0.3742], p1: [0.4534, -0.2735] },
      { p0: [0.4534, -0.2735], c1: [0.4534, -0.1728], c2: [0.3395, -0.094], p1: [0.2424, -0.0657] },
      { p0: [0.2424, -0.0657], c1: [0.1179, -0.0294], c2: [0.001, -0.1523], p1: [0.0, 0.0] }
    ]
  }
};

const AVERAGE_SAMPLE_COUNT = 50;
const SPLINE_SUBDIVISIONS = 24;
const HIT_RADIUS_PX = 10;
const CURVE_INSERT_RADIUS_PX = 8;
const TEMPLATE_ROTATE_HANDLE_OFFSET_PX = 24;
const TEMPLATE_MIN_SCALE = 0.3;
const TEMPLATE_MAX_SCALE = 3.0;

function mapToothUVToNormalizedLocal(toothCode, u, v) {
  const def = TOOTH_TEMPLATE_DEFS[toothCode];
  if (!def) return { x: 0, y: 0 };
  const lx = (v + def.vOffset) * def.width_ratio;
  const ly = def.flipU ? -(u - 0.5) : (u - 0.5);
  return { x: lx, y: ly };
}

function evalCubicBezier(p0, c1, c2, p1, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * t * c1.x + 3 * mt * t2 * c2.x + t2 * t * p1.x,
    y: mt2 * mt * p0.y + 3 * mt2 * t * c1.y + 3 * mt * t2 * c2.y + t2 * t * p1.y
  };
}

const TOOTH_LOCAL_BOUNDS_CACHE = {};

function getToothNormalizedBounds(toothCode) {
  if (TOOTH_LOCAL_BOUNDS_CACHE[toothCode]) {
    return TOOTH_LOCAL_BOUNDS_CACHE[toothCode];
  }
  const def = TOOTH_TEMPLATE_DEFS[toothCode];
  if (!def) {
    return { minX: -0.25, maxX: 0.25, minY: -0.5, maxY: 0.5 };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const seg of def.segments) {
    const p0 = mapToothUVToNormalizedLocal(toothCode, seg.p0[0], seg.p0[1]);
    const c1 = mapToothUVToNormalizedLocal(toothCode, seg.c1[0], seg.c1[1]);
    const c2 = mapToothUVToNormalizedLocal(toothCode, seg.c2[0], seg.c2[1]);
    const p1 = mapToothUVToNormalizedLocal(toothCode, seg.p1[0], seg.p1[1]);

    for (let k = 0; k <= 8; k++) {
      const pt = evalCubicBezier(p0, c1, c2, p1, k / 8);
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
  }

  const bounds = { minX, maxX, minY, maxY };
  TOOTH_LOCAL_BOUNDS_CACHE[toothCode] = bounds;
  return bounds;
}

function sampleToothOutlineInImageCoords(toothCode, tpl) {
  const def = TOOTH_TEMPLATE_DEFS[toothCode];
  if (!def || !tpl || !tpl.placed) return [];

  const rad = (tpl.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const unitLen = (tpl.baseLengthPx || 120) * (tpl.scale || 1);
  const fx = tpl.flipH ? -1 : 1;
  const fy = tpl.flipV ? -1 : 1;
  const pts = [];

  for (let s = 0; s < def.segments.length; s++) {
    const seg = def.segments[s];
    const p0 = mapToothUVToNormalizedLocal(toothCode, seg.p0[0], seg.p0[1]);
    const c1 = mapToothUVToNormalizedLocal(toothCode, seg.c1[0], seg.c1[1]);
    const c2 = mapToothUVToNormalizedLocal(toothCode, seg.c2[0], seg.c2[1]);
    const p1 = mapToothUVToNormalizedLocal(toothCode, seg.p1[0], seg.p1[1]);

    const steps = 6;
    const startK = s === 0 ? 0 : 1;
    for (let k = startK; k <= steps; k++) {
      const local = evalCubicBezier(p0, c1, c2, p1, k / steps);
      const sx = local.x * fx * unitLen;
      const sy = local.y * fy * unitLen;
      pts.push({
        x: tpl.x + sx * cos - sy * sin,
        y: tpl.y + sx * sin + sy * cos
      });
    }
  }

  return pts;
}

function createItemFromDef(def) {
  if (def.kind === 'template') {
    const tplDef = TOOTH_TEMPLATE_DEFS[def.toothCode];
    return {
      id: def.id,
      code: def.code,
      sectionId: def.sectionId,
      kind: 'template',
      toothCode: def.toothCode,
      name: def.name,
      mode: 'template',
      defaultMode: 'template',
      color: def.color,
      template: {
        placed: false,
        x: 0,
        y: 0,
        rotation: tplDef ? tplDef.defaultRotation : 0,
        scale: 1.0,
        flipH: false,
        flipV: false,
        baseLengthPx: 120,
        outlinePoints: []
      }
    };
  }

  return {
    id: def.id,
    code: def.code,
    sectionId: def.sectionId,
    kind: 'line',
    name: def.name,
    mode: def.defaultMode || 'single',
    defaultMode: def.defaultMode || 'single',
    color: def.color,
    single: [],
    lineA: [],
    lineB: [],
    averageLine: []
  };
}

export function createInitialTracingsState() {
  const items = {};
  for (const def of TRACING_STRUCTURES) {
    items[def.id] = createItemFromDef(def);
  }

  return {
    activeStructureId: null,
    drawing: {
      isDrawing: false,
      targetLine: null
    },
    selectedPoint: null,
    items
  };
}

function lerpPoint(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t
  };
}

function normalizeAngleDeg(deg) {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a === -180) a = 180;
  return Math.round(a * 10) / 10;
}

/**
 * Centripetal Catmull-Rom 스플라인 단일 구간 샘플링
 */
function sampleCatmullRomSegment(controlPoints, segIndex, subdivisions = SPLINE_SUBDIVISIONS) {
  const n = controlPoints.length;
  const p1 = controlPoints[segIndex];
  const p2 = controlPoints[segIndex + 1];

  if (n === 2) {
    const pts = [];
    for (let k = 0; k <= subdivisions; k++) {
      pts.push(lerpPoint(p1, p2, k / subdivisions));
    }
    return pts;
  }

  const p0 = segIndex === 0
    ? { x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y }
    : controlPoints[segIndex - 1];
  const p3 = segIndex === n - 2
    ? { x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y }
    : controlPoints[segIndex + 2];

  const d01 = Math.max(1e-4, dist2D(p0, p1));
  const d12 = Math.max(1e-4, dist2D(p1, p2));
  const d23 = Math.max(1e-4, dist2D(p2, p3));

  const t0 = 0;
  const t1 = t0 + Math.sqrt(d01);
  const t2 = t1 + Math.sqrt(d12);
  const t3 = t2 + Math.sqrt(d23);

  const pts = [];
  for (let k = 0; k <= subdivisions; k++) {
    const t = t1 + (t2 - t1) * (k / subdivisions);

    const a1 = lerpPoint(p0, p1, (t - t0) / (t1 - t0));
    const a2 = lerpPoint(p1, p2, (t - t1) / (t2 - t1));
    const a3 = lerpPoint(p2, p3, (t - t2) / (t3 - t2));

    const b1 = lerpPoint(a1, a2, (t - t0) / (t2 - t0));
    const b2 = lerpPoint(a2, a3, (t - t1) / (t3 - t1));

    pts.push(lerpPoint(b1, b2, (t - t1) / (t2 - t1)));
  }

  return pts;
}

/**
 * Centripetal Catmull-Rom 스플라인 전체 샘플링
 */
function sampleCatmullRomSpline(controlPoints, subdivisions = SPLINE_SUBDIVISIONS) {
  const n = controlPoints.length;
  if (n === 0) return [];
  if (n === 1) return [{ x: controlPoints[0].x, y: controlPoints[0].y }];

  const result = [];
  for (let i = 0; i < n - 1; i++) {
    const segPts = sampleCatmullRomSegment(controlPoints, i, subdivisions);
    const startK = i === 0 ? 0 : 1;
    for (let k = startK; k < segPts.length; k++) {
      result.push(segPts[k]);
    }
  }

  return result;
}

/**
 * 호 길이(Arc-length) 기준 등간격 리샘플링
 */
function resampleByArcLength(polyline, count = AVERAGE_SAMPLE_COUNT) {
  if (!polyline || polyline.length === 0) return [];
  if (polyline.length === 1) {
    return Array.from({ length: count }, () => ({ x: polyline[0].x, y: polyline[0].y }));
  }

  const cumLen = [0];
  for (let i = 1; i < polyline.length; i++) {
    cumLen.push(cumLen[i - 1] + dist2D(polyline[i - 1], polyline[i]));
  }

  const totalLen = cumLen[cumLen.length - 1];
  if (totalLen < 1e-6) {
    return Array.from({ length: count }, () => ({ x: polyline[0].x, y: polyline[0].y }));
  }

  const resampled = [];
  let segIdx = 0;

  for (let i = 0; i < count; i++) {
    const targetDist = (i / (count - 1)) * totalLen;

    while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < targetDist) {
      segIdx++;
    }

    const segStart = cumLen[segIdx];
    const segEnd = cumLen[segIdx + 1];
    const segLen = segEnd - segStart;
    const ratio = segLen > 1e-9 ? (targetDist - segStart) / segLen : 0;

    resampled.push(lerpPoint(polyline[segIdx], polyline[segIdx + 1], ratio));
  }

  return resampled;
}

export class TracingController {
  constructor(canvasCtrl, options = {}) {
    this.canvasCtrl = canvasCtrl;
    this.goToStep = typeof options.goToStep === 'function' ? options.goToStep : null;

    this.isDraggingPoint = false;
    this.hoveredPoint = null;
    this.cursorImgPos = null;
    this.fallbackMode = 'single';
    this.expandedSections = new Set(TRACING_SECTIONS.map((s) => s.id));

    // 치아 템플릿 캔버스 직접 조작 상태
    this.templateDrag = null;
    this.hoveredTemplateHit = null;

    // 정적 DOM 바인딩
    this.elAccordion = document.getElementById('tracing-accordion');
    this.elStatusBadge = document.getElementById('trace-status-badge');
    this.elActiveName = document.getElementById('trace-active-name');
    this.elActiveHint = document.getElementById('trace-active-hint');
    this.elPointCount = document.getElementById('trace-point-count');
    this.elSelectedCoord = document.getElementById('trace-selected-coord');

    this.btnFinish = document.getElementById('btn-trace-finish');
    this.btnUndoPoint = document.getElementById('btn-trace-undo-point');
    this.btnRedraw = document.getElementById('btn-trace-redraw');
    this.btnDelete = document.getElementById('btn-trace-delete');
    this.btnGoStep3 = document.getElementById('btn-go-step-3');

    this.elModeBar = document.getElementById('trace-mode-bar');
    this.elModeToggleSingle = document.getElementById('btn-trace-mode-single');
    this.elModeToggleBilateral = document.getElementById('btn-trace-mode-bilateral');
    this.elModeSuggestNote = document.getElementById('trace-mode-suggest-note');

    this.elFlipBar = document.getElementById('trace-flip-bar');
    this.elFlipStatus = document.getElementById('trace-flip-status');
    this.btnFlipH = document.getElementById('btn-tooth-flip-h');
    this.btnFlipV = document.getElementById('btn-tooth-flip-v');

    this.bindUIEvents();
    this.bindCanvasEvents();
    this.bindKeyboardEvents();
    this.renderStructureLists();
    this.updateInspectorUI();
  }

  get state() {
    return window.appState.tracings;
  }

  get layers() {
    return window.appState.layers;
  }

  isStepActive() {
    return window.appState.currentStep === 2;
  }

  hasImage() {
    return Boolean(window.appState.image.element);
  }

  notifyChanged() {
    if (typeof window.notifyAppDataChanged === 'function') {
      window.notifyAppDataChanged();
    } else if (typeof window.updateAppHud === 'function') {
      window.updateAppHud();
    }
  }

  onStepChange(stepNumber) {
    if (stepNumber !== 2) {
      this.isDraggingPoint = false;
      this.templateDrag = null;
      this.hoveredPoint = null;
      this.hoveredTemplateHit = null;
      this.cursorImgPos = null;
    }
    this.renderStructureLists();
    this.updateInspectorUI();
  }

  syncFromState() {
    if (!window.appState.tracings || !window.appState.tracings.items) {
      window.appState.tracings = createInitialTracingsState();
    } else {
      for (const def of TRACING_STRUCTURES) {
        if (!window.appState.tracings.items[def.id]) {
          window.appState.tracings.items[def.id] = createItemFromDef(def);
        }
      }
      for (const item of Object.values(window.appState.tracings.items)) {
        if (item?.kind === 'template' && item.template) {
          item.template.flipH = Boolean(item.template.flipH);
          item.template.flipV = Boolean(item.template.flipV);
          if (item.template.placed) {
            item.template.outlinePoints = sampleToothOutlineInImageCoords(item.toothCode, item.template);
          }
        }
      }
    }
    this.isDraggingPoint = false;
    this.templateDrag = null;
    this.hoveredPoint = null;
    this.hoveredTemplateHit = null;
    this.renderStructureLists();
    this.updateInspectorUI();
    this.canvasCtrl.requestRender();
  }

  ensureItemExists(structureId) {
    if (!this.state.items) {
      this.state.items = {};
    }
    if (!this.state.items[structureId]) {
      const def = TRACING_STRUCTURES.find((d) => d.id === structureId);
      if (def) {
        this.state.items[structureId] = createItemFromDef(def);
      }
    }
    return this.state.items[structureId] || null;
  }

  getActiveItem() {
    const id = this.state.activeStructureId;
    return id ? this.ensureItemExists(id) : null;
  }

  resetAll() {
    window.appState.tracings = createInitialTracingsState();
    this.isDraggingPoint = false;
    this.templateDrag = null;
    this.hoveredPoint = null;
    this.hoveredTemplateHit = null;
    this.cursorImgPos = null;
    this.renderStructureLists();
    this.updateInspectorUI();
    this.canvasCtrl.requestRender();
  }

  isItemComplete(item) {
    if (!item) return false;
    if (item.kind === 'template') {
      return Boolean(item.template && item.template.placed);
    }
    if (item.mode === 'single') {
      return Array.isArray(item.single) && item.single.length >= 2;
    }
    return Array.isArray(item.averageLine) && item.averageLine.length >= 2;
  }

  hasItemProgress(item) {
    if (!item) return false;
    if (item.kind === 'template') {
      return Boolean(item.template && item.template.placed);
    }
    if (item.mode === 'single') {
      return Array.isArray(item.single) && item.single.length > 0;
    }
    return (
      (Array.isArray(item.averageLine) && item.averageLine.length > 0) ||
      (Array.isArray(item.lineA) && item.lineA.length > 0) ||
      (Array.isArray(item.lineB) && item.lineB.length > 0)
    );
  }

  cleanupIncompleteDrawing() {
    if (!this.state.drawing?.isDrawing) return;
    const prevItem = this.getActiveItem();
    const prevKey = this.state.drawing.targetLine;
    if (prevItem && prevItem.kind !== 'template' && prevKey && Array.isArray(prevItem[prevKey]) && prevItem[prevKey].length < 2) {
      prevItem[prevKey] = [];
    }
  }

  enterAppropriateDrawingState(item) {
    if (!item || item.kind === 'template') {
      this.state.drawing = { isDrawing: false, targetLine: null };
      return;
    }

    if (item.mode === 'single') {
      if (item.single.length < 2) {
        this.state.drawing = { isDrawing: true, targetLine: 'single' };
      } else {
        this.state.drawing = { isDrawing: false, targetLine: null };
      }
    } else {
      if (Array.isArray(item.averageLine) && item.averageLine.length >= 2) {
        this.state.drawing = { isDrawing: false, targetLine: null };
      } else if (item.lineA.length < 2) {
        this.state.drawing = { isDrawing: true, targetLine: 'lineA' };
      } else if (item.lineB.length < 2) {
        this.state.drawing = { isDrawing: true, targetLine: 'lineB' };
      } else {
        this.finalizeBilateralAverage(item);
        this.state.drawing = { isDrawing: false, targetLine: null };
      }
    }
  }

  selectStructure(structureId) {
    const item = this.ensureItemExists(structureId);
    if (!item) return;

    if (this.state.drawing.isDrawing && this.state.activeStructureId !== structureId) {
      this.cleanupIncompleteDrawing();
    }

    this.state.activeStructureId = structureId;
    this.state.selectedPoint = null;

    if (item.sectionId) {
      this.expandedSections.add(item.sectionId);
    }

    this.enterAppropriateDrawingState(item);

    this.renderStructureLists();
    this.updateInspectorUI();
    window.updateAppHud?.();
    this.canvasCtrl.requestRender();
  }

  setActiveStructureMode(newMode) {
    if (newMode !== 'single' && newMode !== 'bilateral') return;

    const item = this.getActiveItem();
    if (!item) {
      this.fallbackMode = newMode;
      this.updateModeToggleUI();
      return;
    }
    if (item.kind === 'template') return;

    if (item.mode === newMode) {
      this.updateModeToggleUI();
      return;
    }

    this.cleanupIncompleteDrawing();
    item.mode = newMode;
    this.state.selectedPoint = null;

    this.enterAppropriateDrawingState(item);

    this.renderStructureLists();
    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
  }

  toggleSection(sectionId) {
    if (this.expandedSections.has(sectionId)) {
      this.expandedSections.delete(sectionId);
    } else {
      this.expandedSections.add(sectionId);
    }
    this.renderStructureLists();
  }

  // =========================================================
  // 치아 템플릿 배치 · 반전 · 캔버스 직접 조작 · 히트 테스트
  // =========================================================
  getDefaultToothBaseLengthPx(toothCode) {
    const def = TOOTH_TEMPLATE_DEFS[toothCode];
    const mmPerPx = window.appState.calibration?.mmPerPx;
    if (mmPerPx && mmPerPx > 0 && def?.defaultMm) {
      return Math.max(40, def.defaultMm / mmPerPx);
    }
    const imgH = window.appState.image?.height || 1000;
    return clamp(imgH * 0.11, 60, 240);
  }

  placeToothTemplate(item, imgX = null, imgY = null) {
    if (!item || item.kind !== 'template' || !this.hasImage()) return;

    const def = TOOTH_TEMPLATE_DEFS[item.toothCode];
    let targetX = imgX;
    let targetY = imgY;

    if (targetX === null || targetY === null) {
      const centerImg = this.canvasCtrl.screenToImage(
        this.canvasCtrl.cssWidth / 2,
        Math.max(1, this.canvasCtrl.cssHeight - this.canvasCtrl.hudHeight) / 2
      );
      targetX = centerImg.x;
      targetY = centerImg.y;
    }

    const baseLengthPx = this.getDefaultToothBaseLengthPx(item.toothCode);
    item.template = {
      placed: true,
      x: targetX,
      y: targetY,
      rotation: def ? def.defaultRotation : 0,
      scale: 1.0,
      flipH: Boolean(item.template?.flipH),
      flipV: Boolean(item.template?.flipV),
      baseLengthPx,
      outlinePoints: []
    };
    item.template.outlinePoints = sampleToothOutlineInImageCoords(item.toothCode, item.template);

    this.renderStructureLists();
    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
  }

  updateToothTemplateTransform(item, patch = {}) {
    if (!item || item.kind !== 'template' || !item.template?.placed) return;

    if (typeof patch.x === 'number' && Number.isFinite(patch.x)) {
      item.template.x = patch.x;
    }
    if (typeof patch.y === 'number' && Number.isFinite(patch.y)) {
      item.template.y = patch.y;
    }
    if (typeof patch.rotation === 'number' && Number.isFinite(patch.rotation)) {
      item.template.rotation = normalizeAngleDeg(patch.rotation);
    }
    if (typeof patch.scale === 'number' && Number.isFinite(patch.scale)) {
      item.template.scale = clamp(patch.scale, TEMPLATE_MIN_SCALE, TEMPLATE_MAX_SCALE);
    }
    if (typeof patch.flipH === 'boolean') {
      item.template.flipH = patch.flipH;
    }
    if (typeof patch.flipV === 'boolean') {
      item.template.flipV = patch.flipV;
    }

    item.template.outlinePoints = sampleToothOutlineInImageCoords(item.toothCode, item.template);
    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
  }

  toggleActiveToothFlip(axis) {
    const item = this.getActiveItem();
    if (!item || item.kind !== 'template') return;

    if (axis === 'h') {
      item.template.flipH = !item.template.flipH;
    } else if (axis === 'v') {
      item.template.flipV = !item.template.flipV;
    }

    if (item.template.placed) {
      item.template.outlinePoints = sampleToothOutlineInImageCoords(item.toothCode, item.template);
    }

    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
  }

  resetActiveToothTemplate() {
    const item = this.getActiveItem();
    if (!item || item.kind !== 'template' || !item.template?.placed) return;

    const def = TOOTH_TEMPLATE_DEFS[item.toothCode];
    item.template.rotation = def ? def.defaultRotation : 0;
    item.template.scale = 1.0;
    item.template.flipH = false;
    item.template.flipV = false;
    item.template.baseLengthPx = this.getDefaultToothBaseLengthPx(item.toothCode);
    item.template.outlinePoints = sampleToothOutlineInImageCoords(item.toothCode, item.template);

    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
  }

  deleteActiveToothTemplate() {
    const item = this.getActiveItem();
    if (!item || item.kind !== 'template') return;

    const def = TOOTH_TEMPLATE_DEFS[item.toothCode];
    item.template = {
      placed: false,
      x: 0,
      y: 0,
      rotation: def ? def.defaultRotation : 0,
      scale: 1.0,
      flipH: false,
      flipV: false,
      baseLengthPx: 120,
      outlinePoints: []
    };

    this.templateDrag = null;
    this.hoveredTemplateHit = null;
    this.renderStructureLists();
    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
  }

  toothLocalToImage(item, normLocalX, normLocalY) {
    const tpl = item.template;
    const rad = (tpl.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const unitLen = (tpl.baseLengthPx || 120) * (tpl.scale || 1);
    const fx = tpl.flipH ? -1 : 1;
    const fy = tpl.flipV ? -1 : 1;
    const sx = normLocalX * fx * unitLen;
    const sy = normLocalY * fy * unitLen;
    return {
      x: tpl.x + sx * cos - sy * sin,
      y: tpl.y + sx * sin + sy * cos
    };
  }

  imageToToothNormalizedLocal(item, imgX, imgY) {
    const tpl = item.template;
    const rad = (-tpl.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = imgX - tpl.x;
    const dy = imgY - tpl.y;
    const unitLen = Math.max(1e-4, (tpl.baseLengthPx || 120) * (tpl.scale || 1));
    const fx = tpl.flipH ? -1 : 1;
    const fy = tpl.flipV ? -1 : 1;
    return {
      x: ((dx * cos - dy * sin) / unitLen) / fx,
      y: ((dx * sin + dy * cos) / unitLen) / fy
    };
  }

  getToothHandleScreenPositions(item) {
    const bounds = getToothNormalizedBounds(item.toothCode);
    const pad = 0.06;
    const minX = bounds.minX - pad;
    const maxX = bounds.maxX + pad;
    const minY = bounds.minY - pad;
    const maxY = bounds.maxY + pad;

    const cornersLocal = [
      { key: 'tl', x: minX, y: minY },
      { key: 'tr', x: maxX, y: minY },
      { key: 'br', x: maxX, y: maxY },
      { key: 'bl', x: minX, y: maxY }
    ];

    const corners = cornersLocal.map((c) => {
      const imgPt = this.toothLocalToImage(item, c.x, c.y);
      const scrPt = this.canvasCtrl.imageToScreen(imgPt.x, imgPt.y);
      return { key: c.key, img: imgPt, screen: scrPt };
    });

    const topMidImg = this.toothLocalToImage(item, (minX + maxX) * 0.5, minY);
    const topMidScreen = this.canvasCtrl.imageToScreen(topMidImg.x, topMidImg.y);

    const centerScreen = this.canvasCtrl.imageToScreen(item.template.x, item.template.y);
    let upX = topMidScreen.x - centerScreen.x;
    let upY = topMidScreen.y - centerScreen.y;
    const upLen = Math.hypot(upX, upY);
    if (upLen > 1e-4) {
      upX /= upLen;
      upY /= upLen;
    } else {
      upX = 0;
      upY = -1;
    }

    const rotateScreen = {
      x: topMidScreen.x + upX * TEMPLATE_ROTATE_HANDLE_OFFSET_PX,
      y: topMidScreen.y + upY * TEMPLATE_ROTATE_HANDLE_OFFSET_PX
    };

    return {
      corners,
      topMidScreen,
      rotateScreen,
      centerScreen
    };
  }

  hitTestActiveTemplateHandles(screenX, screenY) {
    if (!this.layers.tracing) return null;
    const active = this.getActiveItem();
    if (!active || active.kind !== 'template' || !active.template?.placed) return null;

    const handles = this.getToothHandleScreenPositions(active);

    if (Math.hypot(handles.rotateScreen.x - screenX, handles.rotateScreen.y - screenY) <= 12) {
      return { structureId: active.id, part: 'rotate' };
    }

    for (const c of handles.corners) {
      if (Math.hypot(c.screen.x - screenX, c.screen.y - screenY) <= 10) {
        return { structureId: active.id, part: 'scale', corner: c.key };
      }
    }

    return null;
  }

  hitTestTemplateBody(screenX, screenY) {
    if (!this.layers.tracing) return null;

    const imgPt = this.canvasCtrl.screenToImage(screenX, screenY);
    const templateItems = Object.values(this.state.items || {}).filter(
      (it) => it && it.kind === 'template' && it.template?.placed
    );

    const activeId = this.state.activeStructureId;
    templateItems.sort((a, b) => (a.id === activeId ? -1 : b.id === activeId ? 1 : 0));

    for (const item of templateItems) {
      const bounds = getToothNormalizedBounds(item.toothCode);
      const local = this.imageToToothNormalizedLocal(item, imgPt.x, imgPt.y);
      const pad = 0.08;
      if (
        local.x >= bounds.minX - pad &&
        local.x <= bounds.maxX + pad &&
        local.y >= bounds.minY - pad &&
        local.y <= bounds.maxY + pad
      ) {
        return { structureId: item.id, part: 'body' };
      }
    }

    return null;
  }

  // =========================================================
  // 양측선 평균 계산 (완료 후 임시선 Line A/B 삭제, 평균선만 유지)
  // =========================================================
  alignLineBDirection(item) {
    if (item.lineA.length < 2 || item.lineB.length < 2) return;
    const startA = item.lineA[0];
    const startB = item.lineB[0];
    const endB = item.lineB[item.lineB.length - 1];

    if (dist2D(startA, endB) < dist2D(startA, startB)) {
      item.lineB.reverse();
    }
  }

  computeBilateralAverage(item) {
    if (!item || item.kind === 'template' || item.mode !== 'bilateral') return;
    if (item.lineA.length < 2 || item.lineB.length < 2) {
      item.averageLine = [];
      return;
    }

    const startA = item.lineA[0];
    const startB = item.lineB[0];
    const endB = item.lineB[item.lineB.length - 1];
    const orderedB = dist2D(startA, endB) < dist2D(startA, startB)
      ? [...item.lineB].reverse()
      : item.lineB;

    const splineA = sampleCatmullRomSpline(item.lineA, SPLINE_SUBDIVISIONS);
    const splineB = sampleCatmullRomSpline(orderedB, SPLINE_SUBDIVISIONS);

    const resampledA = resampleByArcLength(splineA, AVERAGE_SAMPLE_COUNT);
    const resampledB = resampleByArcLength(splineB, AVERAGE_SAMPLE_COUNT);

    const denseAvg = [];
    for (let i = 0; i < AVERAGE_SAMPLE_COUNT; i++) {
      denseAvg.push({
        x: (resampledA[i].x + resampledB[i].x) / 2,
        y: (resampledA[i].y + resampledB[i].y) / 2
      });
    }

    const ctrlCount = clamp(Math.round((item.lineA.length + item.lineB.length) / 2), 5, 12);
    item.averageLine = resampleByArcLength(denseAvg, ctrlCount);
  }

  finalizeBilateralAverage(item) {
    this.alignLineBDirection(item);
    this.computeBilateralAverage(item);
    // 임시 선(Line A, Line B) 삭제 후 평균선 1개만 최종 곡선으로 유지
    item.lineA = [];
    item.lineB = [];
  }

  undoLastPoint() {
    if (!this.state.drawing.isDrawing) return false;
    const item = this.getActiveItem();
    const key = this.state.drawing.targetLine;
    if (!item || item.kind === 'template' || !key) return false;

    const pts = item[key];
    if (!Array.isArray(pts) || pts.length === 0) return false;

    pts.pop();
    if (pts.length > 0) {
      this.state.selectedPoint = {
        structureId: item.id,
        lineKey: key,
        index: pts.length - 1
      };
    } else {
      this.state.selectedPoint = null;
    }

    this.renderStructureLists();
    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
    return true;
  }

  finishCurrentLine() {
    if (!this.state.drawing.isDrawing) return;
    const item = this.getActiveItem();
    const key = this.state.drawing.targetLine;
    if (!item || item.kind === 'template' || !key) return;

    if (item[key].length < 2) {
      return;
    }

    if (item.mode === 'single') {
      this.state.drawing = { isDrawing: false, targetLine: null };
    } else if (key === 'lineA') {
      if (item.lineB.length < 2) {
        this.state.drawing = { isDrawing: true, targetLine: 'lineB' };
      } else {
        this.finalizeBilateralAverage(item);
        this.state.drawing = { isDrawing: false, targetLine: null };
        this.state.selectedPoint = null;
      }
    } else if (key === 'lineB') {
      this.finalizeBilateralAverage(item);
      this.state.drawing = { isDrawing: false, targetLine: null };
      this.state.selectedPoint = null;
    }

    this.renderStructureLists();
    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
  }

  cancelCurrentLine() {
    if (!this.state.drawing.isDrawing) return;
    const item = this.getActiveItem();
    const key = this.state.drawing.targetLine;

    if (item && item.kind !== 'template' && key) {
      item[key] = [];
    }

    this.state.drawing = { isDrawing: false, targetLine: null };
    this.state.selectedPoint = null;
    this.renderStructureLists();
    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
  }

  redrawActiveStructure() {
    const item = this.getActiveItem();
    if (!item) return;

    if (item.kind === 'template') {
      if (item.template?.placed) {
        this.resetActiveToothTemplate();
      } else {
        this.placeToothTemplate(item);
      }
      return;
    }

    if (item.mode === 'single') {
      item.single = [];
    } else {
      item.lineA = [];
      item.lineB = [];
      item.averageLine = [];
    }

    this.state.selectedPoint = null;
    this.state.drawing = {
      isDrawing: true,
      targetLine: item.mode === 'single' ? 'single' : 'lineA'
    };

    this.renderStructureLists();
    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
  }

  deleteActiveStructure() {
    const item = this.getActiveItem();
    if (!item) return;

    if (item.kind === 'template') {
      this.deleteActiveToothTemplate();
      return;
    }

    item.single = [];
    item.lineA = [];
    item.lineB = [];
    item.averageLine = [];
    this.state.selectedPoint = null;
    this.state.drawing = { isDrawing: false, targetLine: null };

    this.renderStructureLists();
    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
  }

  deleteControlPoint(target) {
    if (!target) return false;
    const item = this.state.items[target.structureId];
    if (!item || item.kind === 'template' || !Array.isArray(item[target.lineKey])) return false;
    if (target.index < 0 || target.index >= item[target.lineKey].length) return false;

    item[target.lineKey].splice(target.index, 1);

    if (item.mode === 'bilateral' && (target.lineKey === 'lineA' || target.lineKey === 'lineB')) {
      if (item.lineA.length >= 2 && item.lineB.length >= 2) {
        this.computeBilateralAverage(item);
      } else {
        item.averageLine = [];
      }
    }

    const sel = this.state.selectedPoint;
    if (sel && sel.structureId === target.structureId && sel.lineKey === target.lineKey) {
      if (sel.index === target.index) {
        this.state.selectedPoint = null;
      } else if (sel.index > target.index) {
        sel.index -= 1;
      }
    }

    if (
      this.hoveredPoint &&
      this.hoveredPoint.structureId === target.structureId &&
      this.hoveredPoint.lineKey === target.lineKey
    ) {
      this.hoveredPoint = null;
    }

    this.renderStructureLists();
    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
    return true;
  }

  deleteSelectedPoint() {
    if (!this.state.selectedPoint) return;
    this.deleteControlPoint(this.state.selectedPoint);
  }

  tryInsertPointOnActiveCurve(screenX, screenY) {
    const item = this.getActiveItem();
    if (!item || item.kind !== 'line') return false;

    const candidateKeys = item.mode === 'single'
      ? ['single']
      : (item.averageLine.length >= 2 ? ['averageLine'] : ['lineA', 'lineB']);

    let bestHit = null;

    for (const lineKey of candidateKeys) {
      const pts = item[lineKey];
      if (!Array.isArray(pts) || pts.length < 2) continue;

      for (let segIdx = 0; segIdx < pts.length - 1; segIdx++) {
        const segSamples = sampleCatmullRomSegment(pts, segIdx, SPLINE_SUBDIVISIONS);
        for (let k = 0; k < segSamples.length - 1; k++) {
          const s1 = this.canvasCtrl.imageToScreen(segSamples[k].x, segSamples[k].y);
          const s2 = this.canvasCtrl.imageToScreen(segSamples[k + 1].x, segSamples[k + 1].y);
          const dist = pointToSegmentDist(screenX, screenY, s1.x, s1.y, s2.x, s2.y);

          if (dist <= CURVE_INSERT_RADIUS_PX && (!bestHit || dist < bestHit.dist)) {
            bestHit = { lineKey, insertIndex: segIdx + 1, dist };
          }
        }
      }
    }

    if (!bestHit) return false;

    const imgPt = this.canvasCtrl.screenToImage(screenX, screenY);
    item[bestHit.lineKey].splice(bestHit.insertIndex, 0, { x: imgPt.x, y: imgPt.y });
    this.state.selectedPoint = {
      structureId: item.id,
      lineKey: bestHit.lineKey,
      index: bestHit.insertIndex
    };

    if (item.mode === 'bilateral' && (bestHit.lineKey === 'lineA' || bestHit.lineKey === 'lineB')) {
      if (item.lineA.length >= 2 && item.lineB.length >= 2) {
        this.computeBilateralAverage(item);
      }
    }

    this.renderStructureLists();
    this.updateInspectorUI();
    this.notifyChanged();
    this.canvasCtrl.requestRender();
    return true;
  }

  hitTestControlPoint(screenX, screenY) {
    if (!this.layers.tracing) return null;

    const structureIds = Object.keys(this.state.items || {});
    const activeId = this.state.activeStructureId;
    if (activeId) {
      structureIds.sort((a, b) => (a === activeId ? -1 : b === activeId ? 1 : 0));
    }

    let closest = null;
    let minDist = HIT_RADIUS_PX;

    for (const id of structureIds) {
      const item = this.state.items[id];
      if (!item || item.kind === 'template') continue;

      const keys = [];
      if (item.mode === 'single') {
        keys.push('single');
      } else {
        if (this.layers.averageLine && Array.isArray(item.averageLine) && item.averageLine.length > 0) {
          keys.push('averageLine');
        }
        if ((item.averageLine.length === 0) || (id === activeId && this.state.drawing.isDrawing)) {
          keys.push('lineA', 'lineB');
        }
      }

      for (const lineKey of keys) {
        const pts = item[lineKey] || [];
        for (let i = 0; i < pts.length; i++) {
          const sp = this.canvasCtrl.imageToScreen(pts[i].x, pts[i].y);
          const d = Math.hypot(sp.x - screenX, sp.y - screenY);
          if (d <= minDist) {
            minDist = d;
            closest = { structureId: id, lineKey, index: i };
          }
        }
      }
    }

    return closest;
  }

  bindUIEvents() {
    this.btnFinish?.addEventListener('click', () => {
      this.finishCurrentLine();
    });

    this.btnUndoPoint?.addEventListener('click', () => {
      this.undoLastPoint();
    });

    this.btnRedraw?.addEventListener('click', () => {
      this.redrawActiveStructure();
    });

    this.btnDelete?.addEventListener('click', () => {
      this.deleteActiveStructure();
    });

    this.elModeToggleSingle?.addEventListener('click', () => {
      this.setActiveStructureMode('single');
    });

    this.elModeToggleBilateral?.addEventListener('click', () => {
      this.setActiveStructureMode('bilateral');
    });

    this.btnFlipH?.addEventListener('click', () => {
      this.toggleActiveToothFlip('h');
    });

    this.btnFlipV?.addEventListener('click', () => {
      this.toggleActiveToothFlip('v');
    });

    this.btnGoStep3?.addEventListener('click', () => {
      if (this.goToStep) this.goToStep(3);
    });
  }

  bindCanvasEvents() {
    const canvas = this.canvasCtrl.canvas;

    canvas.addEventListener('mousedown', (e) => {
      if (!this.isStepActive() || !this.hasImage()) return;
      if (this.canvasCtrl.isSpaceDown || this.canvasCtrl.isPanning) return;
      if (e.button !== 0) return;

      const pos = this.canvasCtrl.getCanvasMousePos(e);
      const imgPt = this.canvasCtrl.screenToImage(pos.x, pos.y);

      // 0) Option(Alt) + 좌클릭: 기존 제어점 즉시 삭제
      if (e.altKey) {
        const altHit = this.hitTestControlPoint(pos.x, pos.y);
        if (altHit) {
          e.preventDefault();
          this.deleteControlPoint(altHit);
          return;
        }
      }

      // 1) 라인 작도 모드: 제어점 추가
      if (this.state.drawing.isDrawing) {
        if (e.detail >= 2) return;

        const item = this.getActiveItem();
        const key = this.state.drawing.targetLine;
        if (!item || item.kind === 'template' || !key) return;

        item[key].push({ x: imgPt.x, y: imgPt.y });
        this.state.selectedPoint = {
          structureId: item.id,
          lineKey: key,
          index: item[key].length - 1
        };

        this.renderStructureLists();
        this.updateInspectorUI();
        this.notifyChanged();
        this.canvasCtrl.requestRender();
        return;
      }

      // 2) 선택된 치아 템플릿의 회전 / 스케일 핸들 히트 테스트
      const handleHit = this.hitTestActiveTemplateHandles(pos.x, pos.y);
      if (handleHit) {
        const item = this.state.items[handleHit.structureId];
        if (item && item.template?.placed) {
          const tpl = item.template;
          if (handleHit.part === 'rotate') {
            const startAngle = Math.atan2(imgPt.y - tpl.y, imgPt.x - tpl.x);
            this.templateDrag = {
              type: 'rotate',
              structureId: item.id,
              origRotation: tpl.rotation,
              startAngle
            };
            this.canvasCtrl.setInteractionCursor('grabbing');
            return;
          }
          if (handleHit.part === 'scale') {
            const startDist = Math.max(1e-3, Math.hypot(imgPt.x - tpl.x, imgPt.y - tpl.y));
            this.templateDrag = {
              type: 'scale',
              structureId: item.id,
              origScale: tpl.scale,
              startDist
            };
            this.canvasCtrl.setInteractionCursor('nwse-resize');
            return;
          }
        }
      }

      // 3) 기존 라인 제어점 선택 및 드래그 시작
      const hit = this.hitTestControlPoint(pos.x, pos.y);
      if (hit) {
        this.state.activeStructureId = hit.structureId;
        this.state.selectedPoint = hit;
        this.isDraggingPoint = true;
        this.canvasCtrl.setInteractionCursor('grabbing');
        this.renderStructureLists();
        this.updateInspectorUI();
        window.updateAppHud?.();
        this.canvasCtrl.requestRender();
        return;
      }

      // 4) 배치된 치아 템플릿 본체 선택 및 이동 드래그 시작
      const bodyHit = this.hitTestTemplateBody(pos.x, pos.y);
      if (bodyHit) {
        const item = this.state.items[bodyHit.structureId];
        if (item && item.template?.placed) {
          this.state.activeStructureId = item.id;
          this.state.selectedPoint = null;
          if (item.sectionId) {
            this.expandedSections.add(item.sectionId);
          }
          this.templateDrag = {
            type: 'move',
            structureId: item.id,
            startImgPt: { x: imgPt.x, y: imgPt.y },
            origX: item.template.x,
            origY: item.template.y
          };
          this.canvasCtrl.setInteractionCursor('move');
          this.renderStructureLists();
          this.updateInspectorUI();
          window.updateAppHud?.();
          this.canvasCtrl.requestRender();
          return;
        }
      }

      // 5) 미배치 치아 템플릿이 선택된 상태에서 캔버스 클릭 -> 해당 위치에 배치
      const activeItem = this.getActiveItem();
      if (activeItem && activeItem.kind === 'template' && !activeItem.template?.placed) {
        this.placeToothTemplate(activeItem, imgPt.x, imgPt.y);
        return;
      }

      if (this.state.selectedPoint) {
        this.state.selectedPoint = null;
        this.updateInspectorUI();
        this.canvasCtrl.requestRender();
      }
    });

    canvas.addEventListener('dblclick', (e) => {
      if (!this.isStepActive() || !this.hasImage()) return;
      if (this.canvasCtrl.isSpaceDown || this.canvasCtrl.isPanning) return;

      e.preventDefault();

      if (this.state.drawing.isDrawing) {
        const item = this.getActiveItem();
        const key = this.state.drawing.targetLine;
        if (item && key && Array.isArray(item[key]) && item[key].length >= 3) {
          const pts = item[key];
          const pLast = this.canvasCtrl.imageToScreen(pts[pts.length - 1].x, pts[pts.length - 1].y);
          const pPrev = this.canvasCtrl.imageToScreen(pts[pts.length - 2].x, pts[pts.length - 2].y);
          if (Math.hypot(pLast.x - pPrev.x, pLast.y - pPrev.y) <= 6) {
            pts.pop();
          }
        }
        this.finishCurrentLine();
        return;
      }

      const pos = this.canvasCtrl.getCanvasMousePos(e);
      this.tryInsertPointOnActiveCurve(pos.x, pos.y);
    });

    canvas.addEventListener('mousemove', (e) => {
      if (!this.isStepActive() || !this.hasImage()) return;
      if (this.canvasCtrl.isPanning || this.canvasCtrl.isSpaceDown) return;

      const pos = this.canvasCtrl.getCanvasMousePos(e);
      this.cursorImgPos = this.canvasCtrl.screenToImage(pos.x, pos.y);

      if (this.templateDrag) {
        const item = this.state.items[this.templateDrag.structureId];
        if (item && item.template?.placed) {
          const tpl = item.template;
          if (this.templateDrag.type === 'move') {
            const dx = this.cursorImgPos.x - this.templateDrag.startImgPt.x;
            const dy = this.cursorImgPos.y - this.templateDrag.startImgPt.y;
            this.updateToothTemplateTransform(item, {
              x: this.templateDrag.origX + dx,
              y: this.templateDrag.origY + dy
            });
          } else if (this.templateDrag.type === 'rotate') {
            const curAngle = Math.atan2(this.cursorImgPos.y - tpl.y, this.cursorImgPos.x - tpl.x);
            const deltaDeg = ((curAngle - this.templateDrag.startAngle) * 180) / Math.PI;
            this.updateToothTemplateTransform(item, {
              rotation: this.templateDrag.origRotation + deltaDeg
            });
          } else if (this.templateDrag.type === 'scale') {
            const curDist = Math.max(1e-3, Math.hypot(this.cursorImgPos.x - tpl.x, this.cursorImgPos.y - tpl.y));
            const ratio = curDist / this.templateDrag.startDist;
            this.updateToothTemplateTransform(item, {
              scale: this.templateDrag.origScale * ratio
            });
          }
        }
        return;
      }

      if (this.isDraggingPoint && this.state.selectedPoint) {
        const { structureId, lineKey, index } = this.state.selectedPoint;
        const item = this.state.items[structureId];
        if (item && item.kind !== 'template' && item[lineKey] && item[lineKey][index]) {
          item[lineKey][index] = { x: this.cursorImgPos.x, y: this.cursorImgPos.y };

          if (item.mode === 'bilateral' && (lineKey === 'lineA' || lineKey === 'lineB')) {
            if (item.lineA.length >= 2 && item.lineB.length >= 2) {
              this.computeBilateralAverage(item);
            }
          }

          this.updateInspectorUI();
          this.notifyChanged();
          this.canvasCtrl.requestRender();
        }
        return;
      }

      if (this.state.drawing.isDrawing) {
        this.canvasCtrl.setInteractionCursor('crosshair');
        this.canvasCtrl.requestRender();
        return;
      }

      const handleHit = this.hitTestActiveTemplateHandles(pos.x, pos.y);
      if (handleHit) {
        this.hoveredTemplateHit = handleHit;
        this.hoveredPoint = null;
        this.canvasCtrl.setInteractionCursor(handleHit.part === 'rotate' ? 'grab' : 'nwse-resize');
        this.canvasCtrl.requestRender();
        return;
      }

      const ptHit = this.hitTestControlPoint(pos.x, pos.y);
      if (ptHit) {
        const changed =
          this.hoveredTemplateHit !== null ||
          this.hoveredPoint === null ||
          ptHit.structureId !== this.hoveredPoint.structureId ||
          ptHit.lineKey !== this.hoveredPoint.lineKey ||
          ptHit.index !== this.hoveredPoint.index;
        this.hoveredTemplateHit = null;
        this.hoveredPoint = ptHit;
        this.canvasCtrl.setInteractionCursor(e.altKey ? 'pointer' : 'grab');
        if (changed) this.canvasCtrl.requestRender();
        return;
      }

      const bodyHit = this.hitTestTemplateBody(pos.x, pos.y);
      if (bodyHit) {
        const changed =
          this.hoveredPoint !== null ||
          !this.hoveredTemplateHit ||
          this.hoveredTemplateHit.structureId !== bodyHit.structureId ||
          this.hoveredTemplateHit.part !== 'body';
        this.hoveredPoint = null;
        this.hoveredTemplateHit = bodyHit;
        this.canvasCtrl.setInteractionCursor('move');
        if (changed) this.canvasCtrl.requestRender();
        return;
      }

      const hadHover = this.hoveredPoint !== null || this.hoveredTemplateHit !== null;
      this.hoveredPoint = null;
      this.hoveredTemplateHit = null;
      this.canvasCtrl.setInteractionCursor('crosshair');
      if (hadHover) {
        this.canvasCtrl.requestRender();
      }
    });

    canvas.addEventListener('mouseleave', () => {
      this.cursorImgPos = null;
      this.hoveredPoint = null;
      this.hoveredTemplateHit = null;
      if (this.isStepActive() && this.state.drawing.isDrawing) {
        this.canvasCtrl.requestRender();
      }
    });

    window.addEventListener('mouseup', () => {
      if (this.templateDrag) {
        this.templateDrag = null;
        this.canvasCtrl.setInteractionCursor('crosshair');
        return;
      }
      if (!this.isDraggingPoint) return;
      this.isDraggingPoint = false;
      this.canvasCtrl.setInteractionCursor(this.hoveredPoint ? 'grab' : 'crosshair');
    });
  }

  bindKeyboardEvents() {
    window.addEventListener('keydown', (e) => {
      if (!this.isStepActive() || !this.hasImage()) return;
      if (isEditableElement()) return;

      // 작도 중: Backspace 또는 Cmd(Ctrl)+Z 로 직전 제어점 1개 삭제
      if (this.state.drawing.isDrawing) {
        const isUndoShortcut = (e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z';
        if (e.key === 'Backspace' || isUndoShortcut) {
          e.preventDefault();
          this.undoLastPoint();
          return;
        }
      }

      if (e.key === 'Enter' && this.state.drawing.isDrawing) {
        e.preventDefault();
        this.finishCurrentLine();
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (this.state.drawing.isDrawing) {
          this.cancelCurrentLine();
        } else if (this.state.selectedPoint) {
          this.state.selectedPoint = null;
          this.updateInspectorUI();
          this.canvasCtrl.requestRender();
        } else if (this.getActiveItem()?.kind === 'template') {
          this.state.activeStructureId = null;
          this.renderStructureLists();
          this.updateInspectorUI();
          window.updateAppHud?.();
          this.canvasCtrl.requestRender();
        }
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && this.state.selectedPoint) {
        e.preventDefault();
        this.deleteSelectedPoint();
        return;
      }

      const activeItem = this.getActiveItem();
      if ((e.key === 'Delete' || e.key === 'Backspace') && activeItem?.kind === 'template' && activeItem.template?.placed) {
        e.preventDefault();
        this.deleteActiveToothTemplate();
        return;
      }

      // 방향키 미세 이동 (1px, Shift 5px)
      const step = e.shiftKey ? 5 : 1;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;

      if (dx !== 0 || dy !== 0) {
        if (this.state.selectedPoint) {
          e.preventDefault();
          const { structureId, lineKey, index } = this.state.selectedPoint;
          const item = this.state.items[structureId];
          if (item && item.kind !== 'template' && item[lineKey] && item[lineKey][index]) {
            item[lineKey][index].x += dx;
            item[lineKey][index].y += dy;

            if (item.mode === 'bilateral' && (lineKey === 'lineA' || lineKey === 'lineB')) {
              if (item.lineA.length >= 2 && item.lineB.length >= 2) {
                this.computeBilateralAverage(item);
              }
            }

            this.updateInspectorUI();
            this.notifyChanged();
            this.canvasCtrl.requestRender();
          }
        } else if (activeItem && activeItem.kind === 'template' && activeItem.template?.placed) {
          e.preventDefault();
          this.updateToothTemplateTransform(activeItem, {
            x: activeItem.template.x + dx,
            y: activeItem.template.y + dy
          });
        }
      }
    });
  }

  updateModeToggleUI() {
    const item = this.getActiveItem();
    const isTemplate = Boolean(item && item.kind === 'template');

    if (this.elModeBar) {
      this.elModeBar.classList.toggle('hidden', isTemplate);
    }

    if (this.elFlipBar) {
      this.elFlipBar.classList.toggle('hidden', !isTemplate);
    }

    if (isTemplate) {
      const flipH = Boolean(item.template?.flipH);
      const flipV = Boolean(item.template?.flipV);

      if (this.btnFlipH) {
        this.btnFlipH.classList.toggle('active', flipH);
        this.btnFlipH.setAttribute('aria-pressed', String(flipH));
      }
      if (this.btnFlipV) {
        this.btnFlipV.classList.toggle('active', flipV);
        this.btnFlipV.setAttribute('aria-pressed', String(flipV));
      }
      if (this.elFlipStatus) {
        const labels = [];
        if (flipH) labels.push('좌우');
        if (flipV) labels.push('상하');
        this.elFlipStatus.textContent = labels.length ? `${labels.join('·')} 반전됨` : '기본 방향';
      }
      return;
    }

    const currentMode = item ? item.mode : this.fallbackMode;

    if (this.elModeToggleSingle) {
      const isSingle = currentMode === 'single';
      this.elModeToggleSingle.classList.toggle('active', isSingle);
      this.elModeToggleSingle.setAttribute('aria-pressed', String(isSingle));
    }

    if (this.elModeToggleBilateral) {
      const isBilateral = currentMode === 'bilateral';
      this.elModeToggleBilateral.classList.toggle('active', isBilateral);
      this.elModeToggleBilateral.setAttribute('aria-pressed', String(isBilateral));
    }

    if (this.elModeSuggestNote) {
      if (!item) {
        this.elModeSuggestNote.textContent = '구조물 선택 시 자동 제안';
      } else if (item.defaultMode === 'bilateral') {
        this.elModeSuggestNote.textContent = item.mode === 'bilateral'
          ? '양측 기본 · 2선 평균 활성'
          : '양측 기본 · 단일선 전환됨';
      } else {
        this.elModeSuggestNote.textContent = item.mode === 'bilateral'
          ? '2선 평균 모드 활성'
          : '단일선 모드 활성';
      }
    }
  }

  renderStructureLists() {
    if (!this.elAccordion) return;

    const prevScrollTop = this.elAccordion.scrollTop;
    this.elAccordion.innerHTML = '';

    for (const sec of TRACING_SECTIONS) {
      const defs = TRACING_STRUCTURES.filter((d) => d.sectionId === sec.id);
      const doneInSec = defs.filter((d) => this.isItemComplete(this.ensureItemExists(d.id))).length;
      const isExpanded = this.expandedSections.has(sec.id);

      const sectionEl = document.createElement('div');
      sectionEl.className = `trace-accordion-section${isExpanded ? ' expanded' : ''}`;

      const headerBtn = document.createElement('button');
      headerBtn.type = 'button';
      headerBtn.className = 'trace-accordion-header';
      headerBtn.setAttribute('aria-expanded', String(isExpanded));
      headerBtn.innerHTML = `
        <span class="trace-acc-left">
          <span class="trace-acc-chevron">${isExpanded ? '▾' : '▸'}</span>
          <span class="trace-color-dot" style="background:${sec.color}"></span>
          <span class="trace-acc-titles">
            <span class="trace-acc-code">${sec.code}</span>
            <span class="trace-acc-subtitle">${sec.title}</span>
          </span>
        </span>
        <span class="trace-acc-count${doneInSec === defs.length ? ' done' : ''}">${doneInSec}/${defs.length}</span>
      `;

      headerBtn.addEventListener('click', () => {
        this.toggleSection(sec.id);
      });

      sectionEl.appendChild(headerBtn);

      if (isExpanded) {
        const bodyEl = document.createElement('div');
        bodyEl.className = 'trace-accordion-body';

        for (const def of defs) {
          const item = this.ensureItemExists(def.id);
          const isActive = this.state.activeStructureId === def.id;
          const isComplete = this.isItemComplete(item);
          const isPartial = this.hasItemProgress(item);

          let statusHtml = '';
          let statusClass = 'trace-badge-empty';

          if (item.kind === 'template') {
            if (isComplete) {
              statusHtml = '✓';
              statusClass = 'trace-badge-done';
            }
          } else if (isActive && this.state.drawing.isDrawing) {
            if (item.mode === 'single') {
              statusHtml = '작도중';
            } else {
              statusHtml = this.state.drawing.targetLine === 'lineA' ? 'Line A' : 'Line B';
            }
            statusClass = 'trace-badge-drawing';
          } else if (isComplete) {
            statusHtml = '✓';
            statusClass = 'trace-badge-done';
          } else if (isPartial) {
            statusHtml = '진행중';
            statusClass = 'trace-badge-partial';
          }

          let modeTag = '';
          if (item.kind === 'template') {
            modeTag = '<span class="trace-mode-chip template" title="치아 템플릿">템플릿</span>';
          } else if (item.mode === 'bilateral') {
            modeTag = '<span class="trace-mode-chip bilateral" title="2선 평균 모드">2선</span>';
          }

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `trace-item-btn${isActive ? ' active' : ''}${isComplete ? ' completed' : ''}`;
          btn.dataset.structureId = def.id;
          btn.title = `${def.code}. ${def.name}`;
          btn.innerHTML = `
            <span class="trace-item-left">
              <span class="trace-item-num mono-val">${def.code}.</span>
              <span class="trace-item-name">${def.name}</span>
            </span>
            <span class="trace-item-right">
              ${modeTag}
              ${statusHtml ? `<span class="trace-item-badge ${statusClass}">${statusHtml}</span>` : ''}
            </span>
          `;

          btn.addEventListener('click', () => {
            this.selectStructure(def.id);
          });

          bodyEl.appendChild(btn);
        }

        sectionEl.appendChild(bodyEl);
      }

      this.elAccordion.appendChild(sectionEl);
    }

    this.elAccordion.scrollTop = prevScrollTop;
  }

  updateInspectorUI() {
    const item = this.getActiveItem();
    const { isDrawing, targetLine } = this.state.drawing;

    this.updateModeToggleUI();

    const totalCount = TRACING_STRUCTURES.length;
    const doneCount = TRACING_STRUCTURES.filter((d) => this.isItemComplete(this.ensureItemExists(d.id))).length;
    if (this.elStatusBadge) {
      this.elStatusBadge.textContent = `${doneCount} / ${totalCount}`;
      const isAllDone = doneCount === totalCount;
      this.elStatusBadge.classList.toggle('status-ok', isAllDone);
      this.elStatusBadge.classList.toggle('status-progress', doneCount > 0 && !isAllDone);
      this.elStatusBadge.classList.toggle('status-pending', doneCount === 0);
    }

    if (!item) {
      if (this.elActiveName) this.elActiveName.textContent = '구조물을 선택하세요';
      if (this.elActiveHint) {
        this.elActiveHint.textContent = 'Section 1~4는 단일선/2선 평균으로 작도하고, Section 5는 치아 템플릿을 배치해 직접 조작하세요.';
      }
      if (this.elPointCount) this.elPointCount.textContent = '-';
      if (this.elSelectedCoord) this.elSelectedCoord.textContent = '미선택';
      if (this.btnFinish) this.btnFinish.disabled = true;
      if (this.btnUndoPoint) this.btnUndoPoint.disabled = true;
      if (this.btnRedraw) {
        this.btnRedraw.textContent = '다시 그리기';
        this.btnRedraw.disabled = true;
      }
      if (this.btnDelete) this.btnDelete.disabled = true;
      return;
    }

    if (this.elActiveName) {
      this.elActiveName.textContent = `${item.code ? `${item.code}. ` : ''}${item.name}`;
    }

    // Section 5: 치아 템플릿 선택 시
    if (item.kind === 'template') {
      const tpl = item.template;
      const isPlaced = Boolean(tpl && tpl.placed);

      if (this.elActiveHint) {
        this.elActiveHint.textContent = isPlaced
          ? '[치아 템플릿] 본체 드래그(방향키 1px/Shift 5px) 이동 · 모서리 크기 조절 · 상단 핸들 회전'
          : '[치아 템플릿] 캔버스에서 치아 위치를 클릭하거나 [중앙 배치] 버튼을 눌러 배치하세요.';
      }
      if (this.elPointCount) {
        this.elPointCount.textContent = isPlaced
          ? `${fmt(tpl.rotation, 1)}° / ${Math.round(tpl.scale * 100)}%`
          : '미배치';
      }
      if (this.elSelectedCoord) {
        this.elSelectedCoord.textContent = isPlaced
          ? `(${fmt(tpl.x, 1)}, ${fmt(tpl.y, 1)})`
          : '미배치';
      }
      if (this.btnFinish) this.btnFinish.disabled = true;
      if (this.btnUndoPoint) this.btnUndoPoint.disabled = true;
      if (this.btnRedraw) {
        this.btnRedraw.textContent = isPlaced ? '각도/크기 초기화' : '중앙 배치';
        this.btnRedraw.disabled = false;
      }
      if (this.btnDelete) this.btnDelete.disabled = !isPlaced;
      return;
    }

    // Section 1~4: 라인 트레이싱 선택 시
    if (this.btnRedraw) {
      this.btnRedraw.textContent = '다시 그리기';
    }

    if (isDrawing) {
      const targetPts = item[targetLine] || [];
      if (this.elActiveHint) {
        if (item.mode === 'single') {
          this.elActiveHint.textContent = '[단일선] 좌클릭: 점 추가 · Backspace/Cmd+Z: 점 취소 · 더블클릭/Enter: 선 완료';
        } else if (targetLine === 'lineA') {
          this.elActiveHint.textContent = '[2선 평균 1/2] 첫 번째 외곽선(Line A) 작도 중 · 완료 후 두 번째 선을 그립니다.';
        } else {
          this.elActiveHint.textContent = '[2선 평균 2/2] 두 번째 외곽선(Line B) 완료 시 임시선이 삭제되고 평균선만 유지됩니다.';
        }
      }
      if (this.btnFinish) this.btnFinish.disabled = targetPts.length < 2;
      if (this.btnUndoPoint) this.btnUndoPoint.disabled = targetPts.length < 1;
    } else {
      if (this.elActiveHint) {
        this.elActiveHint.textContent = '제어점 드래그·방향키(1px, Shift 5px)·Alt+클릭(삭제), 완성 곡선 더블클릭(점 삽입)';
      }
      if (this.btnFinish) this.btnFinish.disabled = true;
      if (this.btnUndoPoint) this.btnUndoPoint.disabled = true;
    }

    if (this.elPointCount) {
      if (item.mode === 'single') {
        this.elPointCount.textContent = `${item.single.length} pts`;
      } else if (item.averageLine.length >= 2) {
        this.elPointCount.textContent = `평균선 ${item.averageLine.length} pts`;
      } else {
        this.elPointCount.textContent = `A:${item.lineA.length} / B:${item.lineB.length}`;
      }
    }

    if (this.elSelectedCoord) {
      const sel = this.state.selectedPoint;
      if (sel && this.state.items[sel.structureId]?.[sel.lineKey]?.[sel.index]) {
        const pt = this.state.items[sel.structureId][sel.lineKey][sel.index];
        this.elSelectedCoord.textContent = `(${fmt(pt.x, 1)}, ${fmt(pt.y, 1)})`;
      } else {
        this.elSelectedCoord.textContent = '미선택';
      }
    }

    const hasAnyData = item.mode === 'single'
      ? item.single.length > 0
      : (item.averageLine.length > 0 || item.lineA.length > 0 || item.lineB.length > 0);
    if (this.btnRedraw) this.btnRedraw.disabled = false;
    if (this.btnDelete) this.btnDelete.disabled = !hasAnyData;
  }

  // =========================================================
  // 캔버스 오버레이 렌더링
  // =========================================================
  drawPolyline(ctx, imgPoints, { color, lineWidth, dashed = false, dashPattern = [6, 4], alpha = 1.0 }) {
    if (!imgPoints || imgPoints.length < 2) return;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (dashed) {
      ctx.setLineDash(dashPattern);
    } else {
      ctx.setLineDash([]);
    }

    ctx.beginPath();
    const first = this.canvasCtrl.imageToScreen(imgPoints[0].x, imgPoints[0].y);
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < imgPoints.length; i++) {
      const sp = this.canvasCtrl.imageToScreen(imgPoints[i].x, imgPoints[i].y);
      ctx.lineTo(sp.x, sp.y);
    }

    // 밝은 치아·피질골 및 반전 영상에서도 선이 묻히지 않도록 어두운 외곽선(Casing) 우선 렌더링
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.70)';
    ctx.lineWidth = lineWidth + 2;
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
    ctx.restore();
  }

  drawControlPoints(ctx, structureId, lineKey, pts, color, isActiveStructure) {
    if (!pts || pts.length === 0) return;

    const sel = this.state.selectedPoint;
    const hov = this.hoveredPoint;

    for (let i = 0; i < pts.length; i++) {
      const sp = this.canvasCtrl.imageToScreen(pts[i].x, pts[i].y);
      const isSelected = sel &&
        sel.structureId === structureId &&
        sel.lineKey === lineKey &&
        sel.index === i;
      const isHovered = hov &&
        hov.structureId === structureId &&
        hov.lineKey === lineKey &&
        hov.index === i;

      const radius = isSelected ? 5.5 : isHovered ? 5 : isActiveStructure ? 4 : 3;

      ctx.save();
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#FDE047' : color;
      ctx.fill();
      ctx.lineWidth = isSelected || isHovered ? 2 : 1.2;
      ctx.strokeStyle = isSelected ? '#FFFFFF' : '#121212';
      ctx.stroke();
      ctx.restore();
    }
  }

  drawToothTemplate(ctx, item, isActive, showHandles) {
    const tpl = item.template;
    const def = TOOTH_TEMPLATE_DEFS[item.toothCode];
    if (!tpl || !tpl.placed || !def) return;

    const strokeColor = item.color || '#F472B6';
    const isHovered = this.hoveredTemplateHit?.structureId === item.id;
    const unitLen = (tpl.baseLengthPx || 120) * (tpl.scale || 1);
    const rad = (tpl.rotation * Math.PI) / 180;
    const fx = tpl.flipH ? -1 : 1;
    const fy = tpl.flipV ? -1 : 1;

    this.canvasCtrl.withImageTransform(ctx, (imgCtx, viewScale) => {
      imgCtx.save();
      imgCtx.translate(tpl.x, tpl.y);
      imgCtx.rotate(rad);
      imgCtx.scale(fx, fy);

      imgCtx.beginPath();
      def.segments.forEach((seg, idx) => {
        const p0 = mapToothUVToNormalizedLocal(item.toothCode, seg.p0[0], seg.p0[1]);
        const c1 = mapToothUVToNormalizedLocal(item.toothCode, seg.c1[0], seg.c1[1]);
        const c2 = mapToothUVToNormalizedLocal(item.toothCode, seg.c2[0], seg.c2[1]);
        const p1 = mapToothUVToNormalizedLocal(item.toothCode, seg.p1[0], seg.p1[1]);

        if (idx === 0) {
          imgCtx.moveTo(p0.x * unitLen, p0.y * unitLen);
        }
        imgCtx.bezierCurveTo(
          c1.x * unitLen,
          c1.y * unitLen,
          c2.x * unitLen,
          c2.y * unitLen,
          p1.x * unitLen,
          p1.y * unitLen
        );
      });
      imgCtx.closePath();

      imgCtx.fillStyle = isActive
        ? 'rgba(244, 114, 182, 0.14)'
        : isHovered
          ? 'rgba(244, 114, 182, 0.08)'
          : 'rgba(244, 114, 182, 0.04)';
      imgCtx.fill();

      imgCtx.strokeStyle = strokeColor;
      imgCtx.lineWidth = (isActive ? 2.4 : 1.9) / Math.max(0.05, viewScale);
      imgCtx.lineJoin = 'round';
      imgCtx.lineCap = 'round';
      imgCtx.stroke();
      imgCtx.restore();
    });

    // 치아 라벨 표시 (U1, L1, U6, L6 · 공통 고대비 박스 규격)
    const centerScr = this.canvasCtrl.imageToScreen(tpl.x, tpl.y);
    const labelW = 28;
    const labelH = 18;
    const labelX = centerScr.x - labelW / 2;
    const labelY = centerScr.y - labelH / 2;

    ctx.save();
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(15, 18, 22, 0.90)';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1;

    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(labelX + 0.5, labelY + 0.5, labelW - 1, labelH - 1, 3);
    } else {
      ctx.rect(labelX + 0.5, labelY + 0.5, labelW - 1, labelH - 1);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(item.toothCode, centerScr.x, centerScr.y + 0.5);
    ctx.restore();

    if (showHandles && isActive) {
      const handles = this.getToothHandleScreenPositions(item);

      ctx.save();
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      handles.corners.forEach((c, idx) => {
        if (idx === 0) ctx.moveTo(c.screen.x, c.screen.y);
        else ctx.lineTo(c.screen.x, c.screen.y);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(handles.topMidScreen.x, handles.topMidScreen.y);
      ctx.lineTo(handles.rotateScreen.x, handles.rotateScreen.y);
      ctx.stroke();

      const isRotHover = this.hoveredTemplateHit?.part === 'rotate';
      ctx.beginPath();
      ctx.arc(handles.rotateScreen.x, handles.rotateScreen.y, isRotHover ? 7 : 6, 0, Math.PI * 2);
      ctx.fillStyle = '#FDE047';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#121212';
      ctx.stroke();

      for (const c of handles.corners) {
        const isScaleHover = this.hoveredTemplateHit?.part === 'scale' && this.hoveredTemplateHit?.corner === c.key;
        const size = isScaleHover ? 9 : 7;
        ctx.fillStyle = '#E4E4E4';
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.8;
        ctx.fillRect(c.screen.x - size / 2, c.screen.y - size / 2, size, size);
        ctx.strokeRect(c.screen.x - size / 2, c.screen.y - size / 2, size, size);
      }

      ctx.restore();
    }
  }

  drawOverlay(ctx) {
    if (!this.hasImage()) return;
    if (!this.layers.tracing) return;

    const showHandles = this.isStepActive();
    const activeId = this.state.activeStructureId;
    const allItems = Object.values(this.state.items || {});

    for (const item of allItems) {
      if (!item) continue;
      const isActive = item.id === activeId;

      if (item.kind === 'template') {
        this.drawToothTemplate(ctx, item, isActive, showHandles);
        continue;
      }

      const strokeColor = item.color || '#38BDF8';

      if (item.mode === 'single') {
        if (Array.isArray(item.single) && item.single.length >= 2) {
          const spline = sampleCatmullRomSpline(item.single, SPLINE_SUBDIVISIONS);
          this.drawPolyline(ctx, spline, {
            color: strokeColor,
            lineWidth: isActive ? 2.4 : 1.8,
            dashed: false,
            alpha: 1.0
          });
        }

        if (showHandles && Array.isArray(item.single)) {
          this.drawControlPoints(ctx, item.id, 'single', item.single, strokeColor, isActive);
        }
      } else {
        // 2선 평균 작도 중인 임시선 (완료 시 자동 삭제됨)
        if (Array.isArray(item.lineA) && item.lineA.length >= 2) {
          const splineA = sampleCatmullRomSpline(item.lineA, SPLINE_SUBDIVISIONS);
          this.drawPolyline(ctx, splineA, {
            color: strokeColor,
            lineWidth: 1.3,
            dashed: false,
            alpha: 0.5
          });
        }
        if (Array.isArray(item.lineB) && item.lineB.length >= 2) {
          const splineB = sampleCatmullRomSpline(item.lineB, SPLINE_SUBDIVISIONS);
          this.drawPolyline(ctx, splineB, {
            color: strokeColor,
            lineWidth: 1.3,
            dashed: false,
            alpha: 0.5
          });
        }

        if (showHandles) {
          if (Array.isArray(item.lineA) && item.lineA.length > 0) {
            this.drawControlPoints(ctx, item.id, 'lineA', item.lineA, strokeColor, isActive);
          }
          if (Array.isArray(item.lineB) && item.lineB.length > 0) {
            this.drawControlPoints(ctx, item.id, 'lineB', item.lineB, strokeColor, isActive);
          }
        }

        // 최종 평균선: 스플라인 점선 + 제어점
        if (this.layers.averageLine && Array.isArray(item.averageLine) && item.averageLine.length >= 2) {
          const avgSpline = sampleCatmullRomSpline(item.averageLine, SPLINE_SUBDIVISIONS);
          this.drawPolyline(ctx, avgSpline, {
            color: strokeColor,
            lineWidth: isActive ? 2.6 : 2.1,
            dashed: true,
            dashPattern: [8, 5],
            alpha: 1.0
          });

          if (showHandles) {
            this.drawControlPoints(ctx, item.id, 'averageLine', item.averageLine, strokeColor, isActive);
          }
        }
      }
    }

    // 작도 중 마우스 커서까지 미리보기 안내선
    if (showHandles && this.state.drawing.isDrawing && this.cursorImgPos) {
      const activeItem = this.getActiveItem();
      const key = this.state.drawing.targetLine;
      const pts = activeItem?.[key];
      if (pts && pts.length > 0) {
        const lastPt = pts[pts.length - 1];
        this.drawPolyline(ctx, [lastPt, this.cursorImgPos], {
          color: activeItem.color || '#38BDF8',
          lineWidth: 1.2,
          dashed: true,
          dashPattern: [4, 4],
          alpha: 0.75
        });
      }
    }
  }
}