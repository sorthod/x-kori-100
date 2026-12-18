// js/measurement.js
import {
  clamp,
  exportCanvasWithHeaderPng,
  fmt,
  fmtSigned,
  normalizePoint,
  sanitizeFilenamePart
} from './utils.js?v=5';

const LANDMARK_ALIAS_MAP = {
  UIE: 'UIT',
  UIS: 'UIT',
  UIA: 'UIX',
  LIE: 'LIT',
  LIS: 'LIT',
  LIA: 'LIX',
  UMMC: 'U6MC',
  UMT: 'U6MC',
  UMDS: 'U6D',
  LMMC: 'L6MC',
  LMT: 'L6MC',
  LMDS: 'L6D',
  UPPER6_DISTAL: 'U6D',
  LOWER6_DISTAL: 'L6D',
  NS: "N'",
  NA: 'N',
  LS: 'Ls',
  LI: "Li'",
  "LI'": "Li'",
  "POG'": "Pog'",
  "GN'": "Gn'",
  "ME'": "Me'",
  "G'": "G'",
  "A'": "A'",
  "B'": "B'",
  STMS: 'Stms',
  STMI: 'Stmi',
  ST: 'St',
  PTM: 'Pt',
  PTM_APEX: 'Pt',
  PT: 'Pt',
  CO: 'Co',
  HY: 'Hy',
  BA: 'Ba',
  GO: 'Go',
  ME: 'Me',
  POG: 'Pog',
  GN: 'Gn',
  OR: 'Or',
  PO: 'Po',
  AR: 'Ar',
  PM: 'Pm',
  SN: 'Sn',
  PRN: 'Prn',
  CM: 'Cm',
  T2: 'Cm'
};

const PROFILOGRAM_OUTLINE_CHAIN = [
  'N', 'S', 'Ba', 'Ar', 'Go', 'Me', 'Gn', 'Pog', 'B', 'A', 'ANS', 'Or', 'N'
];

const VALID_PROFILOGRAM_ORIGINS = ['S', 'N', 'Or'];

function normalizeProfilogramOrigin(origin) {
  return VALID_PROFILOGRAM_ORIGINS.includes(origin) ? origin : 'S';
}

export function createInitialAnalysisState() {
  return {
    activeSet: '기본 종합',
    activeSubTab: 'table',
    selectedStdId: null,
    hideNorms: false,
    lineVisibility: {},
    sex: 'F',
    age: 18.5,
    showStandardProfilogram: true,
    showPatientProfilogram: true,
    profilogramRefLine: 'SN',
    profilogramOrigin: 'S',
    profilogramOpacity: 0.75
  };
}

export class MeasurementController {
  constructor(canvasCtrl) {
    this.canvasCtrl = canvasCtrl;
    this.curriculum = null;
    this.measurementMap = new Map();
    this.lastResults = [];

    this.els = {
      measCountBadge: document.getElementById('meas-count-badge'),
      normStatusBadge: document.getElementById('norm-status-badge'),

      measSetSelect: document.getElementById('meas-set-select'),
      demoSummary: document.getElementById('analysis-demo-summary'),

      subTabButtons: document.querySelectorAll('.analysis-subtab-btn'),
      subTabPanes: document.querySelectorAll('.analysis-subpane'),

      chkHideNorms: document.getElementById('chk-hide-norms'),
      btnMeasClearSelect: document.getElementById('btn-meas-clear-select'),
      measTable: document.getElementById('meas-table'),
      measTableBody: document.getElementById('meas-table-body'),

      btnLinesAllOn: document.getElementById('btn-lines-all-on'),
      btnLinesAllOff: document.getElementById('btn-lines-all-off'),
      analysisLinesList: document.getElementById('analysis-lines-list'),

      chkProfStandard: document.getElementById('chk-prof-standard'),
      chkProfPatient: document.getElementById('chk-prof-patient'),
      profRefButtons: document.querySelectorAll('.prof-ref-btn'),
      profOriginButtons: document.querySelectorAll('.prof-origin-btn'),
      sliderProfOpacity: document.getElementById('slider-prof-opacity'),
      valProfOpacity: document.getElementById('val-prof-opacity'),
      profScaleNotice: document.getElementById('prof-scale-notice'),
      btnExportPng: document.getElementById('btn-export-png')
    };

    this.bindEvents();
  }

  applyCurriculum(data) {
    this.curriculum = data;
    this.measurementMap.clear();

    const list = Array.isArray(data?.measurements) ? data.measurements : [];
    for (const item of list) {
      if (item && item.std_id) {
        this.measurementMap.set(item.std_id, item);
      }
    }

    this.populateSetSelector();
    this.syncControlsFromState();
    this.refresh();
  }

  populateSetSelector() {
    const sets = this.curriculum?.measurementSets || {};
    const names = Object.keys(sets);
    if (names.length === 0) return;

    const analysis = window.appState.analysis;
    if (!names.includes(analysis.activeSet)) {
      analysis.activeSet = names.includes('기본 종합') ? '기본 종합' : names[0];
    }

    const selectEl = this.els.measSetSelect;
    if (!selectEl) return;
    selectEl.innerHTML = '';
    for (const name of names) {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = `${name} (${sets[name].length})`;
      selectEl.appendChild(opt);
    }
    selectEl.value = analysis.activeSet;
  }

  updateDemoSummaryBadge() {
    if (!this.els.demoSummary) return;
    const a = window.appState.analysis;
    const sexLabel = a.sex === 'M' ? '남(M)' : '여(F)';
    const ageVal = Number.isFinite(Number(a.age)) ? Number(a.age) : 18.5;
    this.els.demoSummary.textContent = `${sexLabel} · ${ageVal}세`;
  }

  syncControlsFromState() {
    const a = window.appState.analysis;

    if (a.activeSubTab !== 'table' && a.activeSubTab !== 'lines' && a.activeSubTab !== 'profilogram') {
      a.activeSubTab = 'table';
    }
    if (typeof a.showStandardProfilogram !== 'boolean') {
      a.showStandardProfilogram = typeof a.showProfilogram === 'boolean' ? a.showProfilogram : true;
    }
    if (typeof a.showPatientProfilogram !== 'boolean') {
      a.showPatientProfilogram = typeof a.showProfilogram === 'boolean' ? a.showProfilogram : true;
    }
    if (!Number.isFinite(Number(a.profilogramOpacity))) {
      a.profilogramOpacity = 0.75;
    }
    if (!a.lineVisibility || typeof a.lineVisibility !== 'object') {
      a.lineVisibility = {};
    }

    if (this.els.measSetSelect && a.activeSet) {
      this.els.measSetSelect.value = a.activeSet;
    }

    this.updateDemoSummaryBadge();
    this.setSubTab(a.activeSubTab, false);

    if (this.els.chkHideNorms) {
      this.els.chkHideNorms.checked = Boolean(a.hideNorms);
    }
    if (this.els.measTable) {
      this.els.measTable.classList.toggle('hide-norms', Boolean(a.hideNorms));
    }

    if (this.els.chkProfStandard) {
      this.els.chkProfStandard.checked = Boolean(a.showStandardProfilogram);
    }
    if (this.els.chkProfPatient) {
      this.els.chkProfPatient.checked = Boolean(a.showPatientProfilogram);
    }

    const refNorm = a.profilogramRefLine === 'FH' ? 'FH' : 'SN';
    a.profilogramRefLine = refNorm;
    this.els.profRefButtons.forEach((btn) => {
      const isSelected = btn.dataset.profRef === refNorm;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    const originNorm = normalizeProfilogramOrigin(a.profilogramOrigin);
    a.profilogramOrigin = originNorm;
    this.els.profOriginButtons.forEach((btn) => {
      const isSelected = btn.dataset.profOrigin === originNorm;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    const opacityPct = Math.round(clamp(Number(a.profilogramOpacity), 0.1, 1.0) * 100);
    if (this.els.sliderProfOpacity) {
      this.els.sliderProfOpacity.value = String(opacityPct);
    }
    if (this.els.valProfOpacity) {
      this.els.valProfOpacity.textContent = `${opacityPct}%`;
    }
  }

  setSubTab(tabName, shouldRender = true) {
    const valid = ['table', 'lines', 'profilogram'].includes(tabName) ? tabName : 'table';
    window.appState.analysis.activeSubTab = valid;

    this.els.subTabButtons.forEach((btn) => {
      const isCurrent = btn.dataset.analysisTab === valid;
      btn.classList.toggle('active', isCurrent);
      btn.setAttribute('aria-selected', String(isCurrent));
    });

    this.els.subTabPanes.forEach((pane) => {
      const isCurrent = pane.dataset.analysisPane === valid;
      pane.classList.toggle('active', isCurrent);
    });

    if (shouldRender) {
      if (valid === 'profilogram') {
        this.updateProfilogramNotice();
      }
      this.canvasCtrl.requestRender();
    }
  }

  bindEvents() {
    // 1. 분석 모음 선택
    this.els.measSetSelect?.addEventListener('change', (e) => {
      window.appState.analysis.activeSet = e.target.value;
      window.appState.analysis.selectedStdId = null;
      this.refresh();
      window.notifyAppDataChanged?.();
    });

    // 2. 하위 탭 전환
    this.els.subTabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setSubTab(btn.dataset.analysisTab, true);
      });
    });

    // 3. 하위 탭 1 [계측·정상치]: 정상치 숨기기 & 강조 해제
    this.els.chkHideNorms?.addEventListener('change', (e) => {
      const hide = Boolean(e.target.checked);
      window.appState.analysis.hideNorms = hide;
      this.els.measTable?.classList.toggle('hide-norms', hide);
    });

    this.els.btnMeasClearSelect?.addEventListener('click', () => {
      window.appState.analysis.selectedStdId = null;
      this.renderAnalysisTable(this.lastResults);
      this.canvasCtrl.requestRender();
    });

    // 4. 하위 탭 2 [기준선]: 전체 켜기 / 전체 끄기
    this.els.btnLinesAllOn?.addEventListener('click', () => {
      this.setAllLinesVisibility(true);
    });

    this.els.btnLinesAllOff?.addEventListener('click', () => {
      this.setAllLinesVisibility(false);
    });

    // 5. 하위 탭 3 [프로필로그람]: 중첩 표시, 기준 평면, 정합 원점, 투명도, PNG 저장
    this.els.chkProfStandard?.addEventListener('change', (e) => {
      window.appState.analysis.showStandardProfilogram = Boolean(e.target.checked);
      this.updateProfilogramNotice();
      this.canvasCtrl.requestRender();
    });

    this.els.chkProfPatient?.addEventListener('change', (e) => {
      window.appState.analysis.showPatientProfilogram = Boolean(e.target.checked);
      this.updateProfilogramNotice();
      this.canvasCtrl.requestRender();
    });

    this.els.profRefButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextRef = btn.dataset.profRef === 'FH' ? 'FH' : 'SN';
        window.appState.analysis.profilogramRefLine = nextRef;
        this.els.profRefButtons.forEach((b) => {
          const active = b.dataset.profRef === nextRef;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        this.updateProfilogramNotice();
        this.canvasCtrl.requestRender();
        window.notifyAppDataChanged?.();
      });
    });

    this.els.profOriginButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextOrigin = normalizeProfilogramOrigin(btn.dataset.profOrigin);
        window.appState.analysis.profilogramOrigin = nextOrigin;
        this.els.profOriginButtons.forEach((b) => {
          const active = b.dataset.profOrigin === nextOrigin;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        this.updateProfilogramNotice();
        this.canvasCtrl.requestRender();
        window.notifyAppDataChanged?.();
      });
    });

    this.els.sliderProfOpacity?.addEventListener('input', (e) => {
      const pct = clamp(Number(e.target.value) || 75, 10, 100);
      window.appState.analysis.profilogramOpacity = pct / 100;
      if (this.els.valProfOpacity) {
        this.els.valProfOpacity.textContent = `${pct}%`;
      }
      this.canvasCtrl.requestRender();
    });

    this.els.btnExportPng?.addEventListener('click', () => {
      this.exportResultPng();
    });
  }

  reset() {
    window.appState.analysis.selectedStdId = null;
    this.refresh();
  }

  onStepChange(stepNumber) {
    if (stepNumber === 4) {
      this.refresh();
    } else {
      this.canvasCtrl.requestRender();
    }
  }

  refresh() {
    this.updateDemoSummaryBadge();

    if (!this.curriculum || this.measurementMap.size === 0) {
      if (window.appState.curriculum?.measurements?.length) {
        this.applyCurriculum(window.appState.curriculum);
      }
      return;
    }

    const a = window.appState.analysis;
    const stdIds = this.curriculum.measurementSets?.[a.activeSet] || [];
    const mmPerPx = window.appState.calibration?.mmPerPx ?? null;
    const coords = this.buildCoordMap();

    const results = this.evaluateAnalysisSet(stdIds, coords, a.sex, a.age, mmPerPx);
    this.lastResults = results;

    this.renderAnalysisTable(results);
    this.renderAnalysisLinesList();
    this.updateProfilogramNotice(coords);
    this.canvasCtrl.requestRender();
  }

  // =========================================================
  // 1. 랜드마크 좌표맵 구축 및 파생 랜드마크 (St, ADP, PDP, CC)
  // =========================================================
  buildCoordMapFromRaw(rawLandmarks) {
    const coords = {};
    const defs = window.appState.landmarkDefs?.length
      ? window.appState.landmarkDefs
      : (this.curriculum?.landmarks || window.appState.curriculum?.landmarks || []);

    const aliasToId = new Map();
    for (const def of defs) {
      if (!def?.id) continue;
      if (def.soxsId) {
        aliasToId.set(def.soxsId, def.id);
      }
      if (def.pdf_id && def.pdf_id !== def.id) {
        aliasToId.set(def.pdf_id, def.id);
      }
    }

    for (const [key, pt] of Object.entries(rawLandmarks || {})) {
      const norm = normalizePoint(pt);
      if (!norm) continue;

      const mappedId = aliasToId.get(key) || key;
      if (!coords[mappedId] || key === mappedId) {
        coords[mappedId] = [norm.x, norm.y];
      }
    }

    if (!coords.Pt) {
      if (coords.PTM) coords.Pt = coords.PTM;
      else if (coords.PTM_Apex) coords.Pt = coords.PTM_Apex;
    }

    if (!coords.Go && coords.ConstGo) {
      coords.Go = coords.ConstGo;
    }

    if (coords.Stms && coords.Stmi) {
      coords.St = this._midpoint(coords.Stms, coords.Stmi);
    }

    if (coords.UIT && coords.LIT) {
      coords.ADP = this._midpoint(coords.UIT, coords.LIT);
    }

    if (coords.U6MC && coords.L6MC) {
      coords.PDP = this._midpoint(coords.U6MC, coords.L6MC);
    }

    if (coords.Ba && coords.N && coords.Pt && coords.Gn) {
      const cc = this._lineIntersection(coords.Ba, coords.N, coords.Pt, coords.Gn);
      if (cc) coords.CC = cc;
    }

    return coords;
  }

  buildCoordMap() {
    return this.buildCoordMapFromRaw(window.appState.landmarks || {});
  }

  _resolvePt(coords, token) {
    if (!token || !coords) return null;
    const raw = String(token).trim();
    if (!raw) return null;
    if (coords[raw]) return coords[raw];
    const upper = raw.toUpperCase();
    const mapped = LANDMARK_ALIAS_MAP[upper];
    if (mapped && coords[mapped]) return coords[mapped];
    return null;
  }

  _facingSign(coords) {
    if (coords.S && coords.N) {
      const dx = coords.N[0] - coords.S[0];
      if (Math.abs(dx) > 1e-3) return dx > 0 ? 1.0 : -1.0;
    }
    if (coords.Po && coords.Or) {
      const dx = coords.Or[0] - coords.Po[0];
      if (Math.abs(dx) > 1e-3) return dx > 0 ? 1.0 : -1.0;
    }
    return 1.0;
  }

  // =========================================================
  // 2. 기본 기하 연산 헬퍼
  // =========================================================
  _vec(p1, p2) {
    return [p2[0] - p1[0], p2[1] - p1[1]];
  }

  _distPx(p1, p2) {
    return Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  }

  _midpoint(p1, p2) {
    return [(p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5];
  }

  _angleBetweenVecs(v1, v2) {
    const n1 = Math.hypot(v1[0], v1[1]);
    const n2 = Math.hypot(v2[0], v2[1]);
    if (n1 < 1e-9 || n2 < 1e-9) return null;
    const cosV = clamp((v1[0] * v2[0] + v1[1] * v2[1]) / (n1 * n2), -1.0, 1.0);
    return (Math.acos(cosV) * 180.0) / Math.PI;
  }

  _angle3pts(p1, vertex, p3) {
    return this._angleBetweenVecs(
      [p1[0] - vertex[0], p1[1] - vertex[1]],
      [p3[0] - vertex[0], p3[1] - vertex[1]]
    );
  }

  _acuteAngleLines(a1, a2, b1, b2) {
    const ang = this._angleBetweenVecs(this._vec(a1, a2), this._vec(b1, b2));
    if (ang === null) return null;
    return ang > 90.0 ? 180.0 - ang : ang;
  }

  _lineIntersection(p1, p2, p3, p4) {
    const [x1, y1] = p1;
    const [x2, y2] = p2;
    const [x3, y3] = p3;
    const [x4, y4] = p4;
    const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(denom) < 1e-9) return null;
    const px = ((x1 * y2 - y1 * x2) * (x3 - x4) - (x1 - x2) * (x3 * y4 - y3 * x4)) / denom;
    const py = ((x1 * y2 - y1 * x2) * (y3 - y4) - (y1 - y2) * (x3 * y4 - y3 * x4)) / denom;
    return [px, py];
  }

  _signedPtToLinePx(pt, l1, l2, facing) {
    const dx = l2[0] - l1[0];
    const dy = l2[1] - l1[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return null;

    let nx = dy / len;
    let ny = -dx / len;
    if (nx * facing < 0) {
      nx = -nx;
      ny = -ny;
    }
    return (pt[0] - l1[0]) * nx + (pt[1] - l1[1]) * ny;
  }

  _absPtToLinePx(pt, l1, l2) {
    const dx = l2[0] - l1[0];
    const dy = l2[1] - l1[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return null;
    return Math.abs(dx * (pt[1] - l1[1]) - dy * (pt[0] - l1[0])) / len;
  }

  _projectPointToLine(pt, l1, l2) {
    const dx = l2[0] - l1[0];
    const dy = l2[1] - l1[1];
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-9) return null;
    const t = ((pt[0] - l1[0]) * dx + (pt[1] - l1[1]) * dy) / lenSq;
    return [l1[0] + t * dx, l1[1] + t * dy];
  }

  _toMm(pxVal, mmPerPx) {
    if (pxVal === null || pxVal === undefined || !Number.isFinite(pxVal)) return null;
    if (mmPerPx === null || mmPerPx === undefined || !Number.isFinite(mmPerPx) || mmPerPx <= 0) {
      return null;
    }
    return pxVal * mmPerPx;
  }

  _angleAnchor(p1, vertex, p3, offset = 24.0) {
    const v1 = [p1[0] - vertex[0], p1[1] - vertex[1]];
    const v2 = [p3[0] - vertex[0], p3[1] - vertex[1]];
    const n1 = Math.hypot(v1[0], v1[1]);
    const n2 = Math.hypot(v2[0], v2[1]);
    if (n1 < 1e-6 || n2 < 1e-6) return vertex;
    const bx = v1[0] / n1 + v2[0] / n2;
    const by = v1[1] / n1 + v2[1] / n2;
    const bn = Math.hypot(bx, by);
    if (bn < 1e-6) return [vertex[0] + offset, vertex[1] - offset];
    return [vertex[0] + (bx / bn) * offset, vertex[1] + (by / bn) * offset];
  }

  _linesAnchor(a1, a2, b1, b2) {
    const midA = this._midpoint(a1, a2);
    const midB = this._midpoint(b1, b2);
    const fallback = this._midpoint(midA, midB);
    const inter = this._lineIntersection(a1, a2, b1, b2);
    if (!inter) return fallback;
    if (this._distPx(inter, fallback) <= 900.0) return inter;
    return fallback;
  }

  // =========================================================
  // 3. 단일 계측치 계산 엔진
  // =========================================================
  calculate(stdId, coords, mmPerPx = null, age = 18.5, scale = 1.0) {
    const meta = this.measurementMap.get(stdId);
    if (!meta || !coords) return null;

    const formula = String(meta.formula || '').trim();
    const lmKeys = Array.isArray(meta.landmarks) ? meta.landmarks : [];
    const facing = this._facingSign(coords);

    if (formula === 'unsupported') return null;

    if (formula === 'angle_3pts' && lmKeys.length === 3) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return null;
      return this._angle3pts(pts[0], pts[1], pts[2]);
    }

    if (formula === 'angle_planes' && lmKeys.length === 4) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return null;
      return this._acuteAngleLines(pts[0], pts[1], pts[2], pts[3]);
    }

    if (formula === 'dist' && lmKeys.length === 2) {
      const p1 = this._resolvePt(coords, lmKeys[0]);
      const p2 = this._resolvePt(coords, lmKeys[1]);
      if (!p1 || !p2) return null;
      return this._toMm(this._distPx(p1, p2), mmPerPx);
    }

    if (formula === 'dist_ratio' && lmKeys.length === 4) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return null;
      const d1 = this._distPx(pts[0], pts[1]);
      const d2 = this._distPx(pts[2], pts[3]);
      if (d2 < 1e-9) return null;
      return (d1 / d2) * scale;
    }

    if (formula === 'signed_pt_to_line' && lmKeys.length === 3) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return null;
      return this._toMm(this._signedPtToLinePx(pts[0], pts[1], pts[2], facing), mmPerPx);
    }

    if ((formula === 'n_perp_dist' || formula === 'ptv_dist') && lmKeys.length === 4) {
      const pPo = this._resolvePt(coords, lmKeys[0]);
      const pOr = this._resolvePt(coords, lmKeys[1]);
      const pRef = this._resolvePt(coords, lmKeys[2]);
      const pT = this._resolvePt(coords, lmKeys[3]);
      if (!pPo || !pOr || !pRef || !pT) return null;
      const [vx, vy] = this._vec(pPo, pOr);
      const vlen = Math.hypot(vx, vy);
      if (vlen < 1e-9) return null;
      const ux = vx / vlen;
      const uy = vy / vlen;
      const pxVal = (pT[0] - pRef[0]) * ux + (pT[1] - pRef[1]) * uy;
      return this._toMm(pxVal, mmPerPx);
    }

    if (formula === 'anb') {
      const sna = this.calculate('SNA', coords, mmPerPx, age);
      const snb = this.calculate('SNB', coords, mmPerPx, age);
      if (sna === null || snb === null) return null;
      return sna - snb;
    }

    if (formula === 'wits') {
      const pA = this._resolvePt(coords, 'A');
      const pB = this._resolvePt(coords, 'B');
      const pAdp = this._resolvePt(coords, 'ADP');
      const pPdp = this._resolvePt(coords, 'PDP');
      if (!pA || !pB || !pAdp || !pPdp) return null;
      const [vx, vy] = this._vec(pPdp, pAdp);
      const vlen = Math.hypot(vx, vy);
      if (vlen < 1e-9) return null;
      const ux = vx / vlen;
      const uy = vy / vlen;
      const pxVal = (pA[0] - pB[0]) * ux + (pA[1] - pB[1]) * uy;
      return this._toMm(pxVal, mmPerPx);
    }

    if (formula === 'facial_angle' && lmKeys.length === 4) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return null;
      return this._angleBetweenVecs(this._vec(pts[1], pts[0]), this._vec(pts[2], pts[3]));
    }

    if (formula === 'fh_pp_signed') {
      const pPo = this._resolvePt(coords, 'Po');
      const pOr = this._resolvePt(coords, 'Or');
      const pAns = this._resolvePt(coords, 'ANS');
      const pPns = this._resolvePt(coords, 'PNS');
      if (!pPo || !pOr || !pAns || !pPns) return null;
      const fhAng = (Math.atan2(pOr[1] - pPo[1], pOr[0] - pPo[0]) * 180.0) / Math.PI;
      const ppAng = (Math.atan2(pAns[1] - pPns[1], pAns[0] - pPns[0]) * 180.0) / Math.PI;
      let diff = (ppAng - fhAng) * facing;
      while (diff > 180.0) diff -= 360.0;
      while (diff < -180.0) diff += 360.0;
      return diff;
    }

    if (formula === 'apdi') {
      const pAns = this._resolvePt(coords, 'ANS');
      const pPns = this._resolvePt(coords, 'PNS');
      const pA = this._resolvePt(coords, 'A');
      const pB = this._resolvePt(coords, 'B');
      if (!pAns || !pPns || !pA || !pB) return null;
      return this._angleBetweenVecs(this._vec(pAns, pPns), this._vec(pA, pB));
    }

    if (formula === 'odi') {
      const abMp = this.calculate('AB_MP', coords, mmPerPx, age);
      const fhPp = this.calculate('FH_PP', coords, mmPerPx, age);
      if (abMp === null || fhPp === null) return null;
      return abMp + fhPp;
    }

    if (formula === 'cf') {
      const odi = this.calculate('ODI', coords, mmPerPx, age);
      const apdi = this.calculate('APDI', coords, mmPerPx, age);
      if (odi === null || apdi === null) return null;
      return odi + apdi;
    }

    if (formula === 'angle_convexity') {
      const pN = this._resolvePt(coords, 'N');
      const pA = this._resolvePt(coords, 'A');
      const pPog = this._resolvePt(coords, 'Pog');
      if (!pN || !pA || !pPog) return null;
      const ang = this._angle3pts(pN, pA, pPog);
      const signedD = this._signedPtToLinePx(pA, pN, pPog, facing);
      if (ang === null || signedD === null) return null;
      const mag = 180.0 - ang;
      return signedD >= 0.0 ? mag : -mag;
    }

    if (formula === 'ab_plane_angle') {
      const pN = this._resolvePt(coords, 'N');
      const pPog = this._resolvePt(coords, 'Pog');
      const pA = this._resolvePt(coords, 'A');
      const pB = this._resolvePt(coords, 'B');
      if (!pN || !pPog || !pA || !pB) return null;
      const ang = this._acuteAngleLines(pN, pPog, pA, pB);
      const dA = this._signedPtToLinePx(pA, pN, pPog, facing);
      const dB = this._signedPtToLinePx(pB, pN, pPog, facing);
      if (ang === null || dA === null || dB === null) return null;
      return dA >= dB ? -ang : ang;
    }

    if (formula === 'max_mand_diff') {
      const arGn = this.calculate('AR_GN', coords, mmPerPx, age);
      const arA = this.calculate('AR_A', coords, mmPerPx, age);
      if (arGn === null || arA === null) return null;
      return arGn - arA;
    }

    if (formula === 'bjork_sum') {
      const a1 = this.calculate('N_S_AR', coords, mmPerPx, age);
      const a2 = this.calculate('S_AR_GO', coords, mmPerPx, age);
      const a3 = this.calculate('GONIAL_ANGLE', coords, mmPerPx, age);
      if (a1 === null || a2 === null || a3 === null) return null;
      return a1 + a2 + a3;
    }

    if (formula === 'gonial_ratio') {
      const upper = this.calculate('UPPER_GONIAL', coords, mmPerPx, age);
      const lower = this.calculate('LOWER_GONIAL', coords, mmPerPx, age);
      if (upper === null || lower === null || Math.abs(lower) < 1e-9) return null;
      return (upper / lower) * scale;
    }

    if (formula === 'u1_to_plane' && lmKeys.length === 4) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return null;
      return this._angleBetweenVecs(this._vec(pts[1], pts[0]), this._vec(pts[3], pts[2]));
    }

    if (formula === 'u1_to_op_acute' && lmKeys.length === 4) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return null;
      return this._angleBetweenVecs(this._vec(pts[0], pts[1]), this._vec(pts[3], pts[2]));
    }

    if (formula === 'impa' && lmKeys.length === 4) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return null;
      return this._angleBetweenVecs(this._vec(pts[1], pts[0]), this._vec(pts[3], pts[2]));
    }

    if (formula === 'fmia' && lmKeys.length === 4) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return null;
      return this._angleBetweenVecs(this._vec(pts[0], pts[1]), this._vec(pts[3], pts[2]));
    }

    if (formula === 'interincisal') {
      const pUt = this._resolvePt(coords, 'UIT');
      const pUx = this._resolvePt(coords, 'UIX');
      const pLt = this._resolvePt(coords, 'LIT');
      const pLx = this._resolvePt(coords, 'LIX');
      if (!pUt || !pUx || !pLt || !pLx) return null;
      return this._angleBetweenVecs(this._vec(pUt, pUx), this._vec(pLt, pLx));
    }

    if (formula === 'overjet') {
      const pUt = this._resolvePt(coords, 'UIT');
      const pLt = this._resolvePt(coords, 'LIT');
      const pPo = this._resolvePt(coords, 'Po');
      const pOr = this._resolvePt(coords, 'Or');
      if (!pUt || !pLt || !pPo || !pOr) return null;
      const [vx, vy] = this._vec(pPo, pOr);
      const vlen = Math.hypot(vx, vy);
      if (vlen < 1e-9) return null;
      const ux = vx / vlen;
      const uy = vy / vlen;
      return this._toMm((pUt[0] - pLt[0]) * ux + (pUt[1] - pLt[1]) * uy, mmPerPx);
    }

    if (formula === 'overbite') {
      const pUt = this._resolvePt(coords, 'UIT');
      const pLt = this._resolvePt(coords, 'LIT');
      const pPo = this._resolvePt(coords, 'Po');
      const pOr = this._resolvePt(coords, 'Or');
      if (!pUt || !pLt || !pPo || !pOr) return null;
      const [vx, vy] = this._vec(pPo, pOr);
      const vlen = Math.hypot(vx, vy);
      if (vlen < 1e-9) return null;
      let nx = -vy / vlen;
      let ny = vx / vlen;
      if (ny < 0) {
        nx = -nx;
        ny = -ny;
      }
      return this._toMm((pUt[0] - pLt[0]) * nx + (pUt[1] - pLt[1]) * ny, mmPerPx);
    }

    if (formula === 'vertical_diff' && lmKeys.length === 4) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return null;
      const [vx, vy] = this._vec(pts[2], pts[3]);
      const vlen = Math.hypot(vx, vy);
      if (vlen < 1e-9) return null;
      let nx = -vy / vlen;
      let ny = vx / vlen;
      if (ny < 0) {
        nx = -nx;
        ny = -ny;
      }
      return this._toMm((pts[1][0] - pts[0][0]) * nx + (pts[1][1] - pts[0][1]) * ny, mmPerPx);
    }

    if (formula === 'facial_axis') {
      const pBa = this._resolvePt(coords, 'Ba');
      const pN = this._resolvePt(coords, 'N');
      const pPt = this._resolvePt(coords, 'Pt');
      const pGn = this._resolvePt(coords, 'Gn');
      if (!pBa || !pN || !pPt || !pGn) return null;
      return this._angleBetweenVecs(this._vec(pN, pBa), this._vec(pPt, pGn));
    }

    if (formula === 'z_angle') {
      const pPo = this._resolvePt(coords, 'Po');
      const pOr = this._resolvePt(coords, 'Or');
      const pPog = this._resolvePt(coords, "Pog'");
      const pLs = this._resolvePt(coords, 'Ls');
      const pLi = this._resolvePt(coords, "Li'");
      if (!pPo || !pOr || !pPog) return null;
      const candidates = [pLs, pLi].filter(Boolean);
      if (candidates.length === 0) return null;
      let prominent = candidates[0];
      for (const c of candidates) {
        if (c[0] * facing > prominent[0] * facing) prominent = c;
      }
      return this._angleBetweenVecs(this._vec(pOr, pPo), this._vec(prominent, pPog));
    }

    if (formula === 'holdaway_diff') {
      const l1Nb = this.calculate('L1_NB_MM', coords, mmPerPx, age);
      const pogNb = this.calculate('POG_NB_MM', coords, mmPerPx, age);
      if (l1Nb === null || pogNb === null) return null;
      return l1Nb - pogNb;
    }

    if (formula === 'holdaway_ratio') {
      const pLit = this._resolvePt(coords, 'LIT');
      const pPog = this._resolvePt(coords, 'Pog');
      const pN = this._resolvePt(coords, 'N');
      const pB = this._resolvePt(coords, 'B');
      if (!pLit || !pPog || !pN || !pB) return null;
      const l1NbPx = this._signedPtToLinePx(pLit, pN, pB, facing);
      const pogNbPx = this._signedPtToLinePx(pPog, pN, pB, facing);
      if (l1NbPx === null || pogNbPx === null || Math.abs(pogNbPx) < 1e-4) return null;
      const pogNbMm = this._toMm(pogNbPx, mmPerPx);
      if (!this.canEvaluateHoldawayRatio(age, pogNbMm)) return null;
      return (l1NbPx / pogNbPx) * scale;
    }

    return this._calculateGenericCsvItem(
      String(meta.csv_name || ''),
      String(meta.unit || ''),
      coords,
      mmPerPx
    );
  }

  _calculateGenericCsvItem(csvName, unit, coords, mmPerPx) {
    let clean = csvName.trim();
    for (const suffix of ['(Soft)', '(Ricketts)', '(Est.)']) {
      clean = clean.replace(suffix, '').trim();
    }

    if (unit === 'mm' && clean.includes('(') && clean.includes(')')) {
      if (clean.startsWith('(') && clean.includes(')-')) {
        const idx = clean.indexOf(')-');
        const left = clean.slice(1, idx);
        const right = clean.slice(idx + 2);
        const lineTokens = left.split('-');
        if (lineTokens.length === 2) {
          const pT = this._resolvePt(coords, right.trim());
          const pL1 = this._resolvePt(coords, lineTokens[0].trim());
          const pL2 = this._resolvePt(coords, lineTokens[1].trim());
          if (pT && pL1 && pL2) {
            return this._toMm(this._absPtToLinePx(pT, pL1, pL2), mmPerPx);
          }
        }
      } else if (clean.includes('-(') && clean.endsWith(')')) {
        const idx = clean.indexOf('-(');
        const left = clean.slice(0, idx);
        const right = clean.slice(idx + 2, -1);
        const lineTokens = right.split('-');
        if (lineTokens.length === 2) {
          const pT = this._resolvePt(coords, left.trim());
          const pL1 = this._resolvePt(coords, lineTokens[0].trim());
          const pL2 = this._resolvePt(coords, lineTokens[1].trim());
          if (pT && pL1 && pL2) {
            return this._toMm(this._absPtToLinePx(pT, pL1, pL2), mmPerPx);
          }
        }
      }
    }

    if (unit === 'mm' && !clean.includes('/') && !clean.includes('(')) {
      const parts = clean.split('-').map((p) => p.trim()).filter(Boolean);
      if (parts.length === 2) {
        const p1 = this._resolvePt(coords, parts[0]);
        const p2 = this._resolvePt(coords, parts[1]);
        if (p1 && p2) return this._toMm(this._distPx(p1, p2), mmPerPx);
      }
    }

    if (unit === '°' && !clean.includes('/') && !clean.includes('(')) {
      const parts = clean.split('-').map((p) => p.trim()).filter(Boolean);
      if (parts.length === 3) {
        const p1 = this._resolvePt(coords, parts[0]);
        const p2 = this._resolvePt(coords, parts[1]);
        const p3 = this._resolvePt(coords, parts[2]);
        if (p1 && p2 && p3) return this._angle3pts(p1, p2, p3);
      }
    }

    if (unit === '°' && clean.includes('/') && !clean.includes('(')) {
      const [h1, h2] = clean.split('/', 2);
      const leftPts = h1.split('-').map((p) => p.trim()).filter(Boolean);
      const rightPts = h2.split('-').map((p) => p.trim()).filter(Boolean);
      if (leftPts.length === 2 && rightPts.length === 2) {
        const p1 = this._resolvePt(coords, leftPts[0]);
        const p2 = this._resolvePt(coords, leftPts[1]);
        const p3 = this._resolvePt(coords, rightPts[0]);
        const p4 = this._resolvePt(coords, rightPts[1]);
        if (p1 && p2 && p3 && p4) return this._acuteAngleLines(p1, p2, p3, p4);
      }
    }

    return null;
  }

  // =========================================================
  // 4. 정상치(Norm) 연령 보간 및 Z-score 엔진
  // =========================================================
  _interp1d(x, xs, ys) {
    if (!xs.length || xs.length !== ys.length) return null;
    if (x <= xs[0]) return ys[0];
    if (x >= xs[xs.length - 1]) return ys[xs.length - 1];
    for (let i = 0; i < xs.length - 1; i++) {
      if (x >= xs[i] && x <= xs[i + 1]) {
        const span = xs[i + 1] - xs[i];
        if (span <= 0) return ys[i];
        const t = (x - xs[i]) / span;
        return ys[i] + t * (ys[i + 1] - ys[i]);
      }
    }
    return ys[ys.length - 1];
  }

  getCsvNorm(stdId, sex, age) {
    const sexCode = sex === 'M' ? 'M' : 'F';
    const ageF = Number.isFinite(Number(age)) ? Number(age) : 18.5;
    const meta = this.measurementMap.get(stdId);
    const normsCfg = this.curriculum?.norms || {};
    const agesArr = Array.isArray(normsCfg.ages) ? normsCfg.ages : [];
    const mag = Number(normsCfg.magnification) > 0 ? Number(normsCfg.magnification) : 1.0;

    if (!meta) {
      return {
        std_id: stdId,
        display_name: stdId,
        unit: '',
        category: 'Skeletal AP',
        mean: null,
        sd: null,
        hasSd: false,
        source: 'none',
        scale: 1.0
      };
    }

    const csvName = String(meta.csv_name || '').trim();
    const rowData = normsCfg.data?.[csvName]?.[sexCode];

    let meanVal = null;
    let sdVal = null;

    if (rowData && agesArr.length > 0) {
      const mAges = [];
      const mVals = [];
      const sAges = [];
      const sVals = [];

      for (let i = 0; i < agesArr.length; i++) {
        const aVal = Number(agesArr[i]);
        const mRaw = rowData.mean?.[i];
        const sRaw = rowData.sd?.[i];
        if (mRaw !== null && mRaw !== undefined && Number.isFinite(Number(mRaw))) {
          mAges.push(aVal);
          mVals.push(Number(mRaw));
        }
        if (sRaw !== null && sRaw !== undefined && Number.isFinite(Number(sRaw))) {
          sAges.push(aVal);
          sVals.push(Number(sRaw));
        }
      }

      if (mAges.length > 0) {
        meanVal = this._interp1d(ageF, mAges, mVals);
      }
      if (sAges.length > 0) {
        const interpSd = this._interp1d(ageF, sAges, sVals);
        if (interpSd !== null && interpSd > 0) {
          sdVal = interpSd;
        }
      }
    }

    const hasSd = sdVal !== null && Number.isFinite(sdVal) && sdVal > 0;
    if (!hasSd) sdVal = null;

    const unitStr = String(meta.unit || '');
    if (unitStr.trim().toLowerCase() === 'mm' && mag !== 1.0) {
      if (meanVal !== null) meanVal /= mag;
      if (sdVal !== null) sdVal /= mag;
    }

    return {
      std_id: stdId,
      display_name: String(meta.display_name || stdId),
      unit: unitStr,
      category: String(meta.category || 'Skeletal AP'),
      mean: meanVal,
      sd: sdVal,
      hasSd,
      source: meanVal !== null ? 'csv' : 'none',
      scale: 1.0
    };
  }

  getNorm(stdId, sex, age) {
    const result = this.getCsvNorm(stdId, sex, age);
    const sexCode = sex === 'M' ? 'M' : 'F';
    const ov = this.curriculum?.norms?.overrides?.[stdId];

    if (ov && typeof ov === 'object') {
      const ovTarget = (ov[sexCode] && typeof ov[sexCode] === 'object')
        ? ov[sexCode]
        : (ov.mean !== undefined ? ov : null);

      if (ovTarget && ovTarget.mean !== null && ovTarget.mean !== undefined) {
        result.mean = Number(ovTarget.mean);
        const rawSd = ovTarget.sd;
        if (rawSd !== null && rawSd !== undefined && Number(rawSd) > 0) {
          result.sd = Number(rawSd);
          result.hasSd = true;
        } else {
          result.sd = null;
          result.hasSd = false;
        }
        result.source = 'override';
      }
      if (ov.unit) result.unit = String(ov.unit);
      if (ov.scale !== undefined && ov.scale !== null) result.scale = Number(ov.scale);
    }

    return result;
  }

  computeZScore(value, mean, sd) {
    if (sd === null || sd === undefined || !Number.isFinite(sd) || sd <= 0) return null;
    if (value === null || mean === null || !Number.isFinite(value) || !Number.isFinite(mean)) return null;
    return (value - mean) / sd;
  }

  canEvaluateHoldawayRatio(age, pogToNbMm) {
    if (age !== null && age !== undefined && Number.isFinite(age) && age >= 12.5) return true;
    if (pogToNbMm !== null && pogToNbMm !== undefined && Number.isFinite(pogToNbMm) && pogToNbMm >= 1.0) {
      return true;
    }
    return false;
  }

  evaluateAnalysisSet(stdIds, coords, sex, age, mmPerPx) {
    const results = [];
    for (const stdId of stdIds) {
      const norm = this.getNorm(stdId, sex, age);
      let val = null;
      let geom = { lines: [], anchor: null, arc: null, perp: null };

      try {
        val = this.calculate(stdId, coords, mmPerPx, age, norm.scale);
        geom = this.getOverlayGeometry(stdId, coords);
      } catch (err) {
        console.warn(`[MeasurementController] 계측 계산 실패(${stdId}):`, err);
        val = null;
      }

      const zScore = norm.hasSd ? this.computeZScore(val, norm.mean, norm.sd) : null;

      results.push({
        std_id: stdId,
        name: norm.display_name,
        unit: norm.unit,
        category: norm.category,
        mean: norm.mean,
        sd: norm.sd,
        hasSd: norm.hasSd,
        value: val,
        zScore,
        geom
      });
    }
    return results;
  }

  // =========================================================
  // 5. 오버레이 기하 정보 (기준선 + 각도 호 + 수선 발)
  // =========================================================
  getOverlayGeometry(stdId, coords) {
    const empty = { lines: [], anchor: null, arc: null, perp: null };
    const meta = this.measurementMap.get(stdId);
    if (!meta || !coords) return empty;

    const formula = String(meta.formula || '').trim();
    const lmKeys = Array.isArray(meta.landmarks) ? meta.landmarks : [];
    const facing = this._facingSign(coords);

    if (formula === 'unsupported') return empty;

    if (formula === 'angle_3pts' && lmKeys.length === 3) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return empty;
      return {
        lines: [[pts[0], pts[1]], [pts[1], pts[2]]],
        anchor: this._angleAnchor(pts[0], pts[1], pts[2]),
        arc: { vertex: pts[1], p1: pts[0], p2: pts[2] },
        perp: null
      };
    }

    if (
      ['angle_planes', 'facial_angle', 'u1_to_plane', 'u1_to_op_acute', 'impa', 'fmia'].includes(formula) &&
      lmKeys.length === 4
    ) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return empty;
      const inter = this._lineIntersection(pts[0], pts[1], pts[2], pts[3]);
      const anchor = this._linesAnchor(pts[0], pts[1], pts[2], pts[3]);
      const arc = inter && this._distPx(inter, anchor) <= 900
        ? { vertex: inter, p1: pts[0], p2: pts[2] }
        : null;
      return {
        lines: [[pts[0], pts[1]], [pts[2], pts[3]]],
        anchor,
        arc,
        perp: null
      };
    }

    if (formula === 'dist' && lmKeys.length === 2) {
      const p1 = this._resolvePt(coords, lmKeys[0]);
      const p2 = this._resolvePt(coords, lmKeys[1]);
      if (!p1 || !p2) return empty;
      return { lines: [[p1, p2]], anchor: this._midpoint(p1, p2), arc: null, perp: null };
    }

    if (formula === 'dist_ratio' && lmKeys.length === 4) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return empty;
      return {
        lines: [[pts[0], pts[1]], [pts[2], pts[3]]],
        anchor: this._midpoint(this._midpoint(pts[0], pts[1]), this._midpoint(pts[2], pts[3])),
        arc: null,
        perp: null
      };
    }

    if (formula === 'signed_pt_to_line' && lmKeys.length === 3) {
      const pts = lmKeys.map((k) => this._resolvePt(coords, k));
      if (pts.some((p) => !p)) return empty;
      const foot = this._projectPointToLine(pts[0], pts[1], pts[2]);
      const lines = [[pts[1], pts[2]]];
      if (foot) lines.push([pts[0], foot]);
      return {
        lines,
        anchor: foot ? this._midpoint(pts[0], foot) : pts[0],
        arc: null,
        perp: foot ? { pt: pts[0], foot, l1: pts[1], l2: pts[2] } : null
      };
    }

    if ((formula === 'n_perp_dist' || formula === 'ptv_dist') && lmKeys.length === 4) {
      const pPo = this._resolvePt(coords, lmKeys[0]);
      const pOr = this._resolvePt(coords, lmKeys[1]);
      const pRef = this._resolvePt(coords, lmKeys[2]);
      const pT = this._resolvePt(coords, lmKeys[3]);
      if (!pPo || !pOr || !pRef || !pT) return empty;
      const [vx, vy] = this._vec(pPo, pOr);
      const vlen = Math.hypot(vx, vy);
      if (vlen < 1e-9) return empty;
      const ux = vx / vlen;
      const uy = vy / vlen;
      const proj = (pT[0] - pRef[0]) * ux + (pT[1] - pRef[1]) * uy;
      const foot = [pT[0] - proj * ux, pT[1] - proj * uy];
      return {
        lines: [[pPo, pOr], [pRef, foot], [foot, pT]],
        anchor: this._midpoint(foot, pT),
        arc: null,
        perp: { pt: pT, foot, l1: pRef, l2: foot }
      };
    }

    if (formula === 'anb') {
      const pN = this._resolvePt(coords, 'N');
      const pA = this._resolvePt(coords, 'A');
      const pB = this._resolvePt(coords, 'B');
      if (!pN || !pA || !pB) return empty;
      return {
        lines: [[pN, pA], [pN, pB]],
        anchor: this._angleAnchor(pA, pN, pB),
        arc: { vertex: pN, p1: pA, p2: pB },
        perp: null
      };
    }

    if (formula === 'wits') {
      const pA = this._resolvePt(coords, 'A');
      const pB = this._resolvePt(coords, 'B');
      const pAdp = this._resolvePt(coords, 'ADP');
      const pPdp = this._resolvePt(coords, 'PDP');
      if (!pA || !pB || !pAdp || !pPdp) return empty;
      const footA = this._projectPointToLine(pA, pPdp, pAdp);
      const footB = this._projectPointToLine(pB, pPdp, pAdp);
      const lines = [[pPdp, pAdp]];
      if (footA) lines.push([pA, footA]);
      if (footB) lines.push([pB, footB]);
      return {
        lines,
        anchor: footA && footB ? this._midpoint(footA, footB) : this._midpoint(pA, pB),
        arc: null,
        perp: footA ? { pt: pA, foot: footA, l1: pPdp, l2: pAdp } : null
      };
    }

    if (formula === 'fh_pp_signed') {
      const pPo = this._resolvePt(coords, 'Po');
      const pOr = this._resolvePt(coords, 'Or');
      const pAns = this._resolvePt(coords, 'ANS');
      const pPns = this._resolvePt(coords, 'PNS');
      if (!pPo || !pOr || !pAns || !pPns) return empty;
      return {
        lines: [[pPo, pOr], [pPns, pAns]],
        anchor: this._linesAnchor(pPo, pOr, pPns, pAns),
        arc: null,
        perp: null
      };
    }

    if (formula === 'apdi') {
      const pAns = this._resolvePt(coords, 'ANS');
      const pPns = this._resolvePt(coords, 'PNS');
      const pA = this._resolvePt(coords, 'A');
      const pB = this._resolvePt(coords, 'B');
      if (!pAns || !pPns || !pA || !pB) return empty;
      return {
        lines: [[pPns, pAns], [pA, pB]],
        anchor: this._linesAnchor(pPns, pAns, pA, pB),
        arc: null,
        perp: null
      };
    }

    if (formula === 'odi') {
      const pA = this._resolvePt(coords, 'A');
      const pB = this._resolvePt(coords, 'B');
      const pGo = this._resolvePt(coords, 'Go');
      const pMe = this._resolvePt(coords, 'Me');
      if (!pA || !pB || !pGo || !pMe) return empty;
      return {
        lines: [[pA, pB], [pGo, pMe]],
        anchor: this._linesAnchor(pA, pB, pGo, pMe),
        arc: null,
        perp: null
      };
    }

    if (formula === 'cf') {
      const pA = this._resolvePt(coords, 'A');
      const pB = this._resolvePt(coords, 'B');
      const pAns = this._resolvePt(coords, 'ANS');
      const pPns = this._resolvePt(coords, 'PNS');
      const pGo = this._resolvePt(coords, 'Go');
      const pMe = this._resolvePt(coords, 'Me');
      if (!pA || !pB || !pAns || !pPns || !pGo || !pMe) return empty;
      return {
        lines: [[pPns, pAns], [pA, pB], [pGo, pMe]],
        anchor: this._midpoint(pA, pB),
        arc: null,
        perp: null
      };
    }

    if (formula === 'angle_convexity') {
      const pN = this._resolvePt(coords, 'N');
      const pA = this._resolvePt(coords, 'A');
      const pPog = this._resolvePt(coords, 'Pog');
      if (!pN || !pA || !pPog) return empty;
      return {
        lines: [[pN, pA], [pA, pPog]],
        anchor: this._angleAnchor(pN, pA, pPog),
        arc: { vertex: pA, p1: pN, p2: pPog },
        perp: null
      };
    }

    if (formula === 'ab_plane_angle') {
      const pN = this._resolvePt(coords, 'N');
      const pPog = this._resolvePt(coords, 'Pog');
      const pA = this._resolvePt(coords, 'A');
      const pB = this._resolvePt(coords, 'B');
      if (!pN || !pPog || !pA || !pB) return empty;
      return {
        lines: [[pN, pPog], [pA, pB]],
        anchor: this._linesAnchor(pN, pPog, pA, pB),
        arc: null,
        perp: null
      };
    }

    if (formula === 'max_mand_diff') {
      const pAr = this._resolvePt(coords, 'Ar');
      const pA = this._resolvePt(coords, 'A');
      const pGn = this._resolvePt(coords, 'Gn');
      if (!pAr || !pA || !pGn) return empty;
      return {
        lines: [[pAr, pA], [pAr, pGn]],
        anchor: this._midpoint(pA, pGn),
        arc: null,
        perp: null
      };
    }

    if (formula === 'bjork_sum') {
      const pN = this._resolvePt(coords, 'N');
      const pS = this._resolvePt(coords, 'S');
      const pAr = this._resolvePt(coords, 'Ar');
      const pGo = this._resolvePt(coords, 'Go');
      const pMe = this._resolvePt(coords, 'Me');
      if (!pN || !pS || !pAr || !pGo || !pMe) return empty;
      return {
        lines: [[pN, pS], [pS, pAr], [pAr, pGo], [pGo, pMe]],
        anchor: pAr,
        arc: null,
        perp: null
      };
    }

    if (formula === 'gonial_ratio') {
      const pAr = this._resolvePt(coords, 'Ar');
      const pGo = this._resolvePt(coords, 'Go');
      const pN = this._resolvePt(coords, 'N');
      const pMe = this._resolvePt(coords, 'Me');
      if (!pAr || !pGo || !pN || !pMe) return empty;
      return {
        lines: [[pAr, pGo], [pGo, pN], [pGo, pMe]],
        anchor: pGo,
        arc: null,
        perp: null
      };
    }

    if (formula === 'interincisal') {
      const pUt = this._resolvePt(coords, 'UIT');
      const pUx = this._resolvePt(coords, 'UIX');
      const pLt = this._resolvePt(coords, 'LIT');
      const pLx = this._resolvePt(coords, 'LIX');
      if (!pUt || !pUx || !pLt || !pLx) return empty;
      const inter = this._lineIntersection(pUt, pUx, pLt, pLx);
      return {
        lines: [[pUt, pUx], [pLt, pLx]],
        anchor: this._linesAnchor(pUt, pUx, pLt, pLx),
        arc: inter ? { vertex: inter, p1: pUx, p2: pLx } : null,
        perp: null
      };
    }

    if (formula === 'overjet' || formula === 'overbite') {
      const pUt = this._resolvePt(coords, 'UIT');
      const pLt = this._resolvePt(coords, 'LIT');
      if (!pUt || !pLt) return empty;
      return { lines: [[pUt, pLt]], anchor: this._midpoint(pUt, pLt), arc: null, perp: null };
    }

    if (formula === 'vertical_diff' && lmKeys.length === 4) {
      const pTop = this._resolvePt(coords, lmKeys[0]);
      const pBot = this._resolvePt(coords, lmKeys[1]);
      if (!pTop || !pBot) return empty;
      return { lines: [[pTop, pBot]], anchor: this._midpoint(pTop, pBot), arc: null, perp: null };
    }

    if (formula === 'facial_axis') {
      const pBa = this._resolvePt(coords, 'Ba');
      const pN = this._resolvePt(coords, 'N');
      const pPt = this._resolvePt(coords, 'Pt');
      const pGn = this._resolvePt(coords, 'Gn');
      if (!pBa || !pN || !pPt || !pGn) return empty;
      const inter = this._lineIntersection(pBa, pN, pPt, pGn);
      return {
        lines: [[pBa, pN], [pPt, pGn]],
        anchor: this._linesAnchor(pBa, pN, pPt, pGn),
        arc: inter ? { vertex: inter, p1: pBa, p2: pGn } : null,
        perp: null
      };
    }

    if (formula === 'z_angle') {
      const pPo = this._resolvePt(coords, 'Po');
      const pOr = this._resolvePt(coords, 'Or');
      const pPog = this._resolvePt(coords, "Pog'");
      const pLs = this._resolvePt(coords, 'Ls');
      const pLi = this._resolvePt(coords, "Li'");
      if (!pPo || !pOr || !pPog) return empty;
      const candidates = [pLs, pLi].filter(Boolean);
      if (!candidates.length) return empty;
      let prominent = candidates[0];
      for (const c of candidates) {
        if (c[0] * facing > prominent[0] * facing) prominent = c;
      }
      return {
        lines: [[pPo, pOr], [prominent, pPog]],
        anchor: this._linesAnchor(pPo, pOr, prominent, pPog),
        arc: null,
        perp: null
      };
    }

    if (formula === 'holdaway_diff' || formula === 'holdaway_ratio') {
      const pLit = this._resolvePt(coords, 'LIT');
      const pPog = this._resolvePt(coords, 'Pog');
      const pN = this._resolvePt(coords, 'N');
      const pB = this._resolvePt(coords, 'B');
      if (!pLit || !pPog || !pN || !pB) return empty;
      const lines = [[pN, pB]];
      const f1 = this._projectPointToLine(pLit, pN, pB);
      const f2 = this._projectPointToLine(pPog, pN, pB);
      if (f1) lines.push([pLit, f1]);
      if (f2) lines.push([pPog, f2]);
      return { lines, anchor: this._midpoint(pLit, pPog), arc: null, perp: null };
    }

    return this._overlayGenericCsvItem(
      String(meta.csv_name || ''),
      String(meta.unit || ''),
      coords
    );
  }

  _overlayGenericCsvItem(csvName, unit, coords) {
    const empty = { lines: [], anchor: null, arc: null, perp: null };
    let clean = csvName.trim();
    for (const suffix of ['(Soft)', '(Ricketts)', '(Est.)']) {
      clean = clean.replace(suffix, '').trim();
    }

    if (unit === 'mm' && clean.includes('(') && clean.includes(')')) {
      let lineTokens = null;
      let targetToken = null;
      if (clean.startsWith('(') && clean.includes(')-')) {
        const idx = clean.indexOf(')-');
        lineTokens = clean.slice(1, idx).split('-');
        targetToken = clean.slice(idx + 2).trim();
      } else if (clean.includes('-(') && clean.endsWith(')')) {
        const idx = clean.indexOf('-(');
        targetToken = clean.slice(0, idx).trim();
        lineTokens = clean.slice(idx + 2, -1).split('-');
      }
      if (lineTokens && lineTokens.length === 2 && targetToken) {
        const pT = this._resolvePt(coords, targetToken);
        const pL1 = this._resolvePt(coords, lineTokens[0].trim());
        const pL2 = this._resolvePt(coords, lineTokens[1].trim());
        if (pT && pL1 && pL2) {
          const foot = this._projectPointToLine(pT, pL1, pL2);
          const lines = [[pL1, pL2]];
          if (foot) lines.push([pT, foot]);
          return {
            lines,
            anchor: foot ? this._midpoint(pT, foot) : pT,
            arc: null,
            perp: foot ? { pt: pT, foot, l1: pL1, l2: pL2 } : null
          };
        }
      }
    }

    if (unit === 'mm' && !clean.includes('/') && !clean.includes('(')) {
      const parts = clean.split('-').map((p) => p.trim()).filter(Boolean);
      if (parts.length === 2) {
        const p1 = this._resolvePt(coords, parts[0]);
        const p2 = this._resolvePt(coords, parts[1]);
        if (p1 && p2) return { lines: [[p1, p2]], anchor: this._midpoint(p1, p2), arc: null, perp: null };
      }
    }

    if (unit === '°' && !clean.includes('/') && !clean.includes('(')) {
      const parts = clean.split('-').map((p) => p.trim()).filter(Boolean);
      if (parts.length === 3) {
        const p1 = this._resolvePt(coords, parts[0]);
        const p2 = this._resolvePt(coords, parts[1]);
        const p3 = this._resolvePt(coords, parts[2]);
        if (p1 && p2 && p3) {
          return {
            lines: [[p1, p2], [p2, p3]],
            anchor: this._angleAnchor(p1, p2, p3),
            arc: { vertex: p2, p1, p2: p3 },
            perp: null
          };
        }
      }
    }

    if (unit === '°' && clean.includes('/') && !clean.includes('(')) {
      const [h1, h2] = clean.split('/', 2);
      const l = h1.split('-').map((p) => p.trim()).filter(Boolean);
      const r = h2.split('-').map((p) => p.trim()).filter(Boolean);
      if (l.length === 2 && r.length === 2) {
        const p1 = this._resolvePt(coords, l[0]);
        const p2 = this._resolvePt(coords, l[1]);
        const p3 = this._resolvePt(coords, r[0]);
        const p4 = this._resolvePt(coords, r[1]);
        if (p1 && p2 && p3 && p4) {
          return {
            lines: [[p1, p2], [p3, p4]],
            anchor: this._linesAnchor(p1, p2, p3, p4),
            arc: null,
            perp: null
          };
        }
      }
    }

    return empty;
  }

  // =========================================================
  // 6. 프로필로그람 엔진 (6가지 정합 조합: SN/FH × S/N/Or)
  // =========================================================
  getStandardProfilogramCoords(sex, age) {
    const profCfg = this.curriculum?.profilogram;
    if (!profCfg?.coords) return null;

    const sexKey = sex === 'M' ? 'M' : 'F';
    const lmTable = profCfg.coords[sexKey];
    if (!lmTable) return null;

    const mag = Number(profCfg.magnification) > 0 ? Number(profCfg.magnification) : 1.0;
    const ageVal = Number.isFinite(Number(age)) ? Number(age) : 18.5;
    const defaultAges = profCfg.ages || [];

    const result = {};
    for (const [lm, entry] of Object.entries(lmTable)) {
      const ages = entry.ages || defaultAges;
      if (!ages.length || !entry.x?.length || !entry.y?.length) continue;
      const xInterp = this._interp1d(ageVal, ages, entry.x);
      const yInterp = this._interp1d(ageVal, ages, entry.y);
      if (xInterp !== null && yInterp !== null) {
        result[lm] = [xInterp / mag, yInterp / mag];
      }
    }
    return result;
  }

  getPatientProfilogramPoints(coords) {
    const mapKeys = {
      S: 'S', N: 'N', Ba: 'Ba', Ar: 'Ar', ANS: 'ANS', PNS: 'PNS',
      A: 'A', B: 'B', Pog: 'Pog', Gn: 'Gn', Me: 'Me', Go: 'Go',
      UIE: 'UIT', UIA: 'UIX', LIE: 'LIT', LIA: 'LIX',
      UMMC: 'U6MC', LMMC: 'L6MC', Or: 'Or', Po: 'Po',
      ADP: 'ADP', PDP: 'PDP'
    };
    const pts = {};
    for (const [profKey, stdKey] of Object.entries(mapKeys)) {
      const pt = this._resolvePt(coords, stdKey);
      if (pt) pts[profKey] = pt;
    }
    return pts;
  }

  alignProfilogramToPatient(stdCoordsMm, patientPts, refLine = 'SN', originPt = 'S', mmPerPx = null) {
    // 구버전 4인자 호출 호환
    if (typeof originPt === 'number' && mmPerPx === null) {
      mmPerPx = originPt;
      originPt = 'S';
    }

    const refNorm = refLine === 'FH' ? 'FH' : 'SN';
    const originKey = normalizeProfilogramOrigin(originPt);

    if (!stdCoordsMm) {
      return { ok: false, reason: 'no_data', refLine: refNorm, originPt: originKey, missingPts: [] };
    }
    if (mmPerPx === null || mmPerPx === undefined || !Number.isFinite(mmPerPx) || mmPerPx <= 0) {
      return { ok: false, reason: 'no_calibration', refLine: refNorm, originPt: originKey, missingPts: [] };
    }

    // 기준 평면 및 정합 원점 필수 계측점 검증
    const requiredPts = refNorm === 'FH' ? ['Po', 'Or'] : ['S', 'N'];
    if (!requiredPts.includes(originKey)) {
      requiredPts.push(originKey);
    }

    const missingPts = requiredPts.filter((k) => !patientPts || !patientPts[k]);
    if (missingPts.length > 0) {
      return {
        ok: false,
        reason: 'missing_pts',
        refLine: refNorm,
        originPt: originKey,
        missingPts
      };
    }

    if (!stdCoordsMm[originKey] || (refNorm === 'SN' && (!stdCoordsMm.S || !stdCoordsMm.N))) {
      return { ok: false, reason: 'no_data', refLine: refNorm, originPt: originKey, missingPts: [] };
    }

    let facingSign = 1.0;
    if (patientPts.S && patientPts.N && Math.abs(patientPts.N[0] - patientPts.S[0]) > 1e-3) {
      facingSign = patientPts.N[0] >= patientPts.S[0] ? 1.0 : -1.0;
    } else if (patientPts.Po && patientPts.Or && Math.abs(patientPts.Or[0] - patientPts.Po[0]) > 1e-3) {
      facingSign = patientPts.Or[0] >= patientPts.Po[0] ? 1.0 : -1.0;
    }

    const scale = 1.0 / mmPerPx;
    const stdPx = {};
    for (const [lm, [nx, ny]] of Object.entries(stdCoordsMm)) {
      stdPx[lm] = [facingSign * nx * scale, -ny * scale];
    }

    let theta = 0;
    if (refNorm === 'SN') {
      const patDx = patientPts.N[0] - patientPts.S[0];
      const patDy = patientPts.N[1] - patientPts.S[1];
      const stdDx = stdPx.N[0] - stdPx.S[0];
      const stdDy = stdPx.N[1] - stdPx.S[1];
      if (Math.hypot(patDx, patDy) <= 1e-6 || Math.hypot(stdDx, stdDy) <= 1e-6) {
        return {
          ok: false,
          reason: 'missing_pts',
          refLine: refNorm,
          originPt: originKey,
          missingPts: ['S', 'N']
        };
      }
      theta = Math.atan2(patDy, patDx) - Math.atan2(stdDy, stdDx);
    } else {
      const patDx = patientPts.Or[0] - patientPts.Po[0];
      const patDy = patientPts.Or[1] - patientPts.Po[1];
      if (Math.hypot(patDx, patDy) <= 1e-6) {
        return {
          ok: false,
          reason: 'missing_pts',
          refLine: refNorm,
          originPt: originKey,
          missingPts: ['Po', 'Or']
        };
      }
      const stdFhAngle = facingSign > 0 ? 0 : Math.PI;
      theta = Math.atan2(patDy, patDx) - stdFhAngle;
    }

    // 선택된 정합 원점(S / N / Or)을 회전 중심 피벗으로 회전 후 평행이동
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const [stdOx, stdOy] = stdPx[originKey];
    const [patOx, patOy] = patientPts[originKey];

    const aligned = {};
    for (const [lm, [px, py]] of Object.entries(stdPx)) {
      const rx = px - stdOx;
      const ry = py - stdOy;
      aligned[lm] = [
        patOx + (rx * cosT - ry * sinT),
        patOy + (rx * sinT + ry * cosT)
      ];
    }

    return {
      ok: true,
      points: aligned,
      refLine: refNorm,
      originPt: originKey
    };
  }

  // =========================================================
  // 7. 하위 탭 1 [계측·정상치] & 하위 탭 2 [기준선] 렌더링
  // =========================================================
  formatValue(val, unit) {
    return fmt(val, unit === 'ratio' ? 2 : 1, '-');
  }

  _formatValueWithUnit(val, unit) {
    if (val === null || val === undefined || !Number.isFinite(val)) return '-';
    const numStr = this.formatValue(val, unit);
    if (!unit || unit === 'ratio') return numStr;
    return unit === '°' ? `${numStr}°` : `${numStr} ${unit}`;
  }

  renderEmptyState(msg) {
    const html = `<tr><td colspan="5" class="meas-empty-cell">${msg}</td></tr>`;
    if (this.els.measTableBody) this.els.measTableBody.innerHTML = html;
  }

  renderAnalysisTable(results) {
    const tbody = this.els.measTableBody;
    if (!tbody) return;

    const selectedId = window.appState.analysis.selectedStdId;
    let validCount = 0;
    let warnCount = 0;
    let alertCount = 0;
    tbody.innerHTML = '';

    for (const row of results) {
      if (row.value !== null) validCount++;

      const tr = document.createElement('tr');
      let sevClass = '';
      if (row.zScore !== null) {
        const absZ = Math.abs(row.zScore);
        if (absZ > 2.0) {
          sevClass = 'sev-alert';
          alertCount++;
        } else if (absZ > 1.0) {
          sevClass = 'sev-warn';
          warnCount++;
        } else {
          sevClass = 'sev-normal';
        }
      }

      tr.className = `meas-row ${sevClass}` + (row.std_id === selectedId ? ' selected' : '');
      tr.dataset.stdId = row.std_id;

      const tdName = document.createElement('td');
      tdName.className = 'meas-col-name';
      tdName.textContent = row.name;
      tdName.title = row.name;

      const tdVal = document.createElement('td');
      tdVal.className = 'meas-col-val mono-val';
      tdVal.textContent = this._formatValueWithUnit(row.value, row.unit);

      const tdMean = document.createElement('td');
      tdMean.className = 'meas-col-mean mono-val';
      tdMean.textContent = row.mean !== null ? this.formatValue(row.mean, row.unit) : '-';

      const tdSd = document.createElement('td');
      tdSd.className = 'meas-col-sd mono-val';
      tdSd.textContent = row.hasSd && row.sd !== null ? this.formatValue(row.sd, row.unit) : '-';

      const tdZ = document.createElement('td');
      tdZ.className = 'meas-col-z mono-val';
      tdZ.textContent = row.zScore !== null ? `${fmtSigned(row.zScore, 1)}σ` : '-';

      tr.append(tdName, tdVal, tdMean, tdSd, tdZ);
      tr.addEventListener('click', () => {
        window.appState.analysis.selectedStdId =
          window.appState.analysis.selectedStdId === row.std_id ? null : row.std_id;
        this.renderAnalysisTable(this.lastResults);
        this.canvasCtrl.requestRender();
      });

      tbody.appendChild(tr);
    }

    if (this.els.measCountBadge) {
      this.els.measCountBadge.textContent = `${validCount} / ${results.length}`;
      const isAll = results.length > 0 && validCount === results.length;
      this.els.measCountBadge.className =
        'status-badge ' + (isAll ? 'status-ok' : (validCount > 0 ? 'status-progress' : 'status-pending'));
    }

    if (this.els.normStatusBadge) {
      if (validCount === 0) {
        this.els.normStatusBadge.textContent = '-';
        this.els.normStatusBadge.className = 'status-badge status-pending';
      } else if (alertCount > 0) {
        this.els.normStatusBadge.textContent = `이탈 ${alertCount} · 주의 ${warnCount}`;
        this.els.normStatusBadge.className = 'status-badge status-alert';
      } else if (warnCount > 0) {
        this.els.normStatusBadge.textContent = `주의 ${warnCount}`;
        this.els.normStatusBadge.className = 'status-badge status-warn';
      } else {
        this.els.normStatusBadge.textContent = '정상 범위';
        this.els.normStatusBadge.className = 'status-badge status-ok';
      }
    }
  }

  _getLineKey(entry, index) {
    return entry?.id || entry?.name || `${entry?.p1 || ''}-${entry?.p2 || ''}_${index}`;
  }

  _ensureSetLineVisibility(setName, lines) {
    const a = window.appState.analysis;
    if (!a.lineVisibility || typeof a.lineVisibility !== 'object') {
      a.lineVisibility = {};
    }
    if (!a.lineVisibility[setName]) {
      a.lineVisibility[setName] = {};
    }
    const visMap = a.lineVisibility[setName];
    lines.forEach((entry, idx) => {
      const key = this._getLineKey(entry, idx);
      if (visMap[key] === undefined) {
        visMap[key] = entry?.visible !== false;
      }
    });
    return visMap;
  }

  setAllLinesVisibility(visible) {
    const setName = window.appState.analysis.activeSet;
    const lines = this.curriculum?.analysisLines?.[setName] || [];
    const visMap = this._ensureSetLineVisibility(setName, lines);
    lines.forEach((entry, idx) => {
      visMap[this._getLineKey(entry, idx)] = Boolean(visible);
    });
    this.renderAnalysisLinesList();
    this.canvasCtrl.requestRender();
  }

  renderAnalysisLinesList() {
    const listEl = this.els.analysisLinesList;
    if (!listEl) return;

    const setName = window.appState.analysis.activeSet;
    const lines = this.curriculum?.analysisLines?.[setName] || [];
    listEl.innerHTML = '';

    if (!Array.isArray(lines) || lines.length === 0) {
      listEl.innerHTML = '<div class="analysis-line-empty">현재 분석 모음에 정의된 기준선이 없습니다.</div>';
      return;
    }

    const visMap = this._ensureSetLineVisibility(setName, lines);

    lines.forEach((entry, idx) => {
      if (!entry) return;
      const key = this._getLineKey(entry, idx);
      const labelText = entry.name || entry.label || `${entry.p1} - ${entry.p2}`;
      const ptsText = `${entry.p1}-${entry.p2}`;

      const item = document.createElement('label');
      item.className = 'analysis-line-item';

      const left = document.createElement('span');
      left.className = 'analysis-line-left';

      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = Boolean(visMap[key]);
      chk.addEventListener('change', (e) => {
        visMap[key] = Boolean(e.target.checked);
        this.canvasCtrl.requestRender();
      });

      const nameSpan = document.createElement('span');
      nameSpan.className = 'analysis-line-name';
      nameSpan.textContent = labelText;
      nameSpan.title = labelText;

      const ptsSpan = document.createElement('span');
      ptsSpan.className = 'analysis-line-pts mono-val';
      ptsSpan.textContent = ptsText;

      left.append(chk, nameSpan);
      item.append(left, ptsSpan);
      listEl.appendChild(item);
    });
  }

  updateProfilogramNotice(coordsArg = null) {
    const noticeEl = this.els.profScaleNotice;
    if (!noticeEl) return;

    const a = window.appState.analysis;
    if (!window.appState.layers?.profilogram) {
      noticeEl.textContent = '상단 툴바의 [프로필로그람] 레이어가 꺼져 있습니다.';
      return;
    }
    if (!a.showStandardProfilogram && !a.showPatientProfilogram) {
      noticeEl.textContent = '정상치 및 환자 프로필로그람 표시가 모두 꺼져 있습니다.';
      return;
    }

    const coords = coordsArg || this.buildCoordMap();
    const stdMm = this.getStandardProfilogramCoords(a.sex, a.age);
    const patPts = this.getPatientProfilogramPoints(coords);
    const mmPerPx = window.appState.calibration?.mmPerPx ?? null;
    const originKey = normalizeProfilogramOrigin(a.profilogramOrigin);
    const aligned = this.alignProfilogramToPatient(
      stdMm,
      patPts,
      a.profilogramRefLine,
      originKey,
      mmPerPx
    );

    if (!a.showStandardProfilogram) {
      noticeEl.textContent = Object.keys(patPts).length >= 2
        ? '환자 프로필로그람만 X-ray 위에 표시 중입니다.'
        : '환자 프로필로그람을 그리려면 3단계에서 계측점을 지정해주세요.';
      return;
    }

    const planeLabel = aligned.refLine === 'FH' ? 'FH 기준' : 'S-N 기준';

    if (!aligned.ok) {
      if (aligned.reason === 'no_calibration') {
        noticeEl.textContent = '1단계 캘리브레이션(mm/px)이 완료되어야 정상치 프로필로그람을 중첩할 수 있습니다.';
      } else if (aligned.reason === 'missing_pts' && aligned.missingPts?.length > 0) {
        noticeEl.textContent =
          `${planeLabel} (at ${aligned.originPt}) 정합을 위해 3단계에서 ${aligned.missingPts.join(', ')} 계측점을 지정해주세요.`;
      } else {
        noticeEl.textContent = '표준 프로필로그람 데이터를 불러오지 못했습니다.';
      }
      return;
    }

    noticeEl.textContent =
      `중첩 완료: 한국인 ${a.sex === 'M' ? '남성' : '여성'} ${a.age}세 · ${planeLabel} (at ${aligned.originPt})`;
  }

  // =========================================================
  // 8. 캔버스 오버레이 렌더링 (기준선 + 프로필로그람 직접 중첩 + 선택 강조)
  // =========================================================
  drawOverlay(ctx) {
    if (!window.appState.image.element || !this.curriculum) return;
    if (window.appState.currentStep !== 4) return;

    const a = window.appState.analysis;
    const layers = window.appState.layers || {};
    const coords = this.buildCoordMap();

    if (layers.analysisLines !== false) {
      this._drawAnalysisLines(ctx, coords, a.activeSet, Boolean(a.selectedStdId));
    }

    if (layers.profilogram !== false) {
      this._drawProfilogramOverlay(ctx, coords, a);
    }

    if (a.selectedStdId) {
      this._drawHighlightedMeasurement(ctx, coords, a.selectedStdId);
    }
  }

  _drawAnalysisLines(ctx, coords, setName, dimmed) {
    const lines = this.curriculum.analysisLines?.[setName];
    if (!Array.isArray(lines) || lines.length === 0) return;

    const visMap = this._ensureSetLineVisibility(setName, lines);

    ctx.save();
    ctx.strokeStyle = dimmed ? 'rgba(56, 189, 248, 0.25)' : 'rgba(56, 189, 248, 0.78)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([]);

    lines.forEach((entry, idx) => {
      if (!entry) return;
      const key = this._getLineKey(entry, idx);
      if (!visMap[key]) return;

      const p1 = this._resolvePt(coords, entry.p1);
      const p2 = this._resolvePt(coords, entry.p2);
      if (!p1 || !p2) return;

      const s1 = this.canvasCtrl.imageToScreen(p1[0], p1[1]);
      const s2 = this.canvasCtrl.imageToScreen(p2[0], p2[1]);
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.stroke();
    });
    ctx.restore();
  }

  _drawHighlightedMeasurement(ctx, coords, stdId) {
    const result = this.lastResults.find((r) => r.std_id === stdId);
    const geom = result?.geom || this.getOverlayGeometry(stdId, coords);
    if (!geom || (!geom.lines.length && !geom.anchor)) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.setLineDash([]);

    for (const [p1, p2] of geom.lines) {
      const s1 = this.canvasCtrl.imageToScreen(p1[0], p1[1]);
      const s2 = this.canvasCtrl.imageToScreen(p2[0], p2[1]);

      // 밝은/반전 영상 시인성 확보용 어두운 외곽선(Casing)
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.78)';
      ctx.lineWidth = 4.4;
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.stroke();

      ctx.beginPath();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.4;
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.stroke();
    }

    if (geom.arc) {
      const sv = this.canvasCtrl.imageToScreen(geom.arc.vertex[0], geom.arc.vertex[1]);
      const sp1 = this.canvasCtrl.imageToScreen(geom.arc.p1[0], geom.arc.p1[1]);
      const sp2 = this.canvasCtrl.imageToScreen(geom.arc.p2[0], geom.arc.p2[1]);
      const a1 = Math.atan2(sp1.y - sv.y, sp1.x - sv.x);
      const a2 = Math.atan2(sp2.y - sv.y, sp2.x - sv.x);
      let diff = a2 - a1;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const radius = 26;
      ctx.beginPath();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
      ctx.moveTo(sv.x, sv.y);
      ctx.arc(sv.x, sv.y, radius, a1, a1 + diff, diff < 0);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.6;
      ctx.arc(sv.x, sv.y, radius, a1, a1 + diff, diff < 0);
      ctx.stroke();
    }

    if (geom.perp) {
      const sf = this.canvasCtrl.imageToScreen(geom.perp.foot[0], geom.perp.foot[1]);
      const sp = this.canvasCtrl.imageToScreen(geom.perp.pt[0], geom.perp.pt[1]);
      const sl1 = this.canvasCtrl.imageToScreen(geom.perp.l1[0], geom.perp.l1[1]);
      const sl2 = this.canvasCtrl.imageToScreen(geom.perp.l2[0], geom.perp.l2[1]);

      const ux = sp.x - sf.x;
      const uy = sp.y - sf.y;
      const uLen = Math.hypot(ux, uy);
      const lx = sl2.x - sl1.x;
      const ly = sl2.y - sl1.y;
      const lLen = Math.hypot(lx, ly);

      if (uLen > 4 && lLen > 4) {
        const sz = 9;
        const pvx = (ux / uLen) * sz;
        const pvy = (uy / uLen) * sz;
        const lvx = (lx / lLen) * sz;
        const lvy = (ly / lLen) * sz;

        ctx.beginPath();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
        ctx.lineWidth = 3.2;
        ctx.moveTo(sf.x + pvx, sf.y + pvy);
        ctx.lineTo(sf.x + pvx + lvx, sf.y + pvy + lvy);
        ctx.lineTo(sf.x + lvx, sf.y + lvy);
        ctx.stroke();

        ctx.beginPath();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 1.5;
        ctx.moveTo(sf.x + pvx, sf.y + pvy);
        ctx.lineTo(sf.x + pvx + lvx, sf.y + pvy + lvy);
        ctx.lineTo(sf.x + lvx, sf.y + lvy);
        ctx.stroke();
      }
    }

    if (geom.anchor) {
      const sa = this.canvasCtrl.imageToScreen(geom.anchor[0], geom.anchor[1]);
      const valText = result
        ? `${result.name}: ${this._formatValueWithUnit(result.value, result.unit)}`
        : stdId;
      this._drawBadge(ctx, sa.x + 8, sa.y - 10, valText, '#FEF08A', 'rgba(15, 18, 22, 0.92)', '#FDE047');
    }

    ctx.restore();
  }

  _drawProfilogramOverlay(ctx, coords, a) {
    const patPts = this.getPatientProfilogramPoints(coords);
    const originKey = normalizeProfilogramOrigin(a.profilogramOrigin);

    if (a.showStandardProfilogram) {
      const stdMm = this.getStandardProfilogramCoords(a.sex, a.age);
      const mmPerPx = window.appState.calibration?.mmPerPx ?? null;
      const aligned = this.alignProfilogramToPatient(
        stdMm,
        patPts,
        a.profilogramRefLine,
        originKey,
        mmPerPx
      );

      if (aligned.ok && aligned.points) {
        const opacity = clamp(Number(a.profilogramOpacity) || 0.75, 0.1, 1.0);
        this._drawProfilogramPolygon(
          ctx,
          aligned.points,
          '#38BDF8',
          1.8,
          [6, 4],
          aligned.refLine,
          opacity,
          aligned.originPt
        );
      }
    }

    if (a.showPatientProfilogram && Object.keys(patPts).length >= 2) {
      this._drawProfilogramPolygon(ctx, patPts, '#FBBF24', 2.0, [], '', 1.0, '');
    }
  }

  _drawProfilogramPolygon(ctx, pts, colorHex, lineWidth, dashPattern, refLine, baseAlpha = 1.0, originPt = '') {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.setLineDash(dashPattern);

    ctx.beginPath();
    let started = false;
    for (const lm of PROFILOGRAM_OUTLINE_CHAIN) {
      const pt = pts[lm];
      if (!pt) continue;
      const sp = this.canvasCtrl.imageToScreen(pt[0], pt[1]);
      if (!started) {
        ctx.moveTo(sp.x, sp.y);
        started = true;
      } else {
        ctx.lineTo(sp.x, sp.y);
      }
    }
    if (started) {
      // 어두운 외곽선(Casing) 우선 렌더링
      ctx.save();
      ctx.globalAlpha = baseAlpha * 0.85;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.lineWidth = lineWidth + 2;
      ctx.stroke();
      ctx.restore();

      ctx.globalAlpha = baseAlpha;
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }

    const drawSeg = (k1, k2, width, dash, relAlpha = 1.0) => {
      if (!pts[k1] || !pts[k2]) return;
      const s1 = this.canvasCtrl.imageToScreen(pts[k1][0], pts[k1][1]);
      const s2 = this.canvasCtrl.imageToScreen(pts[k2][0], pts[k2][1]);
      ctx.save();
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);

      ctx.globalAlpha = baseAlpha * relAlpha * 0.85;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.lineWidth = width + 2;
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * relAlpha;
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.restore();
    };

    drawSeg('PNS', 'ANS', Math.max(1.2, lineWidth * 0.9), dashPattern);
    drawSeg('UIA', 'UIE', Math.max(1.2, lineWidth * 0.9), dashPattern);
    drawSeg('LIA', 'LIE', Math.max(1.2, lineWidth * 0.9), dashPattern);
    drawSeg('PDP', 'ADP', Math.max(1.1, lineWidth * 0.75), [2, 3], 0.82);

    if (refLine === 'FH') {
      drawSeg('Po', 'Or', Math.max(1.1, lineWidth * 0.75), [5, 4], 0.65);
    } else if (refLine === 'SN') {
      drawSeg('S', 'N', Math.max(1.1, lineWidth * 0.75), [5, 4], 0.65);
    }

    ctx.globalAlpha = baseAlpha;
    ctx.setLineDash([]);
    for (const molar of ['UMMC', 'LMMC']) {
      if (!pts[molar]) continue;
      const sm = this.canvasCtrl.imageToScreen(pts[molar][0], pts[molar][1]);
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = colorHex;
      ctx.fill();
      ctx.strokeStyle = '#121212';
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }

    // 정합 원점(S / N / Or) 강조 마커 (링 + 십자)
    if (originPt && pts[originPt]) {
      const so = this.canvasCtrl.imageToScreen(pts[originPt][0], pts[originPt][1]);
      ctx.save();
      ctx.globalAlpha = Math.max(0.85, baseAlpha);
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(so.x, so.y, 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#121212';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(so.x, so.y, 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(so.x - 10, so.y);
      ctx.lineTo(so.x + 10, so.y);
      ctx.moveTo(so.x, so.y - 10);
      ctx.lineTo(so.x, so.y + 10);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.restore();
    }

    ctx.restore();
  }

  _drawBadge(ctx, x, y, text, textColor = '#FEF08A', bgColor = 'rgba(15, 18, 22, 0.92)', borderColor = '#FDE047') {
    ctx.save();
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans KR", sans-serif';
    const padX = 7;
    const h = 22;
    const w = ctx.measureText(text).width + padX * 2;

    const bx = clamp(x, 6, Math.max(6, this.canvasCtrl.cssWidth - w - 6));
    const by = clamp(y - h * 0.5, 6, Math.max(6, this.canvasCtrl.cssHeight - this.canvasCtrl.hudHeight - h - 6));

    ctx.fillStyle = bgColor;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(bx, by, w, h, 3);
    } else {
      ctx.rect(bx, by, w, h);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + padX, by + h * 0.5);
    ctx.restore();
  }

  // =========================================================
  // 9. 결과 화면(PNG) 저장
  // =========================================================
  exportResultPng() {
    if (!window.appState.image.element) {
      window.showAppToast?.('저장할 방사선 영상이 없습니다.', 'error');
      return;
    }

    this.canvasCtrl.render();

    const student = window.appState.student || {};
    const a = window.appState.analysis;
    const studentLabel = [student.id, student.name].filter(Boolean).join(' ') || '미입력';
    const sexLabel = a.sex === 'M' ? '남(M)' : '여(F)';
    const calMm = window.appState.calibration?.mmPerPx;
    const scaleText = calMm ? `${fmt(calMm, 4)} mm/px` : '미보정';
    const originKey = normalizeProfilogramOrigin(a.profilogramOrigin);
    const refLabel = a.profilogramRefLine === 'FH' ? `FH(at ${originKey})` : `S-N(at ${originKey})`;

    const safeId = sanitizeFilenamePart(student.id || 'result', 'result');
    const safeSet = sanitizeFilenamePart(a.activeSet || 'analysis', 'analysis');

    exportCanvasWithHeaderPng(this.canvasCtrl.canvas, {
      dpr: this.canvasCtrl.dpr || 1,
      headerHeight: 44,
      lines: [
        {
          text: `x-kori-100 | 학생: ${studentLabel} | 기준: ${sexLabel} ${a.age}세 | 모음: ${a.activeSet} | 정합: ${refLabel} | 축척: ${scaleText}`,
          color: '#E4E4E4',
          fontSize: 12.5,
          fontWeight: 600
        }
      ],
      filename: `ceph_${safeId}_${safeSet}.png`
    });

    window.showAppToast?.(`결과 화면(ceph_${safeId}_${safeSet}.png)이 저장되었습니다.`, 'success');
  }
}