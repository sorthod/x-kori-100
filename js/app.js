// js/app.js
import { clamp, fmt } from './utils.js?v=6';
import { CanvasController } from './canvas.js?v=6';
import { CalibrationController } from './calibration.js?v=6';
import { TracingController, createInitialTracingsState } from './tracing.js?v=6';
import { LandmarkController } from './landmark.js?v=6';
import { MeasurementController, createInitialAnalysisState } from './measurement.js?v=6';
import { GradingController } from './grading.js?v=6';

function createInitialState() {
  return {
    currentStep: 1,
    student: {
      id: '',
      name: ''
    },
    image: {
      element: null,
      width: 0,
      height: 0,
      fileName: '',
      objectUrl: null,
      isSample: false
    },
    view: {
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      brightness: 100,
      contrast: 100,
      invert: false
    },
    layers: {
      tracing: true,
      averageLine: true,
      landmark: true,
      analysisLines: true,
      profilogram: true
    },
    samples: {
      baseUrl: 'https://sorthod.github.io/cases-kori-100/',
      autoAssign: false,
      allowUrlAutoLoad: true,
      cases: [],
      activeCaseId: '',
      activeCaseName: '',
      trayOpen: false,
      loadedUrl: ''
    },
    calibration: {
      p1: null,
      p2: null,
      selectedPoint: null,
      realLengthMm: 10,
      pixelDistance: 0,
      mmPerPx: null
    },
    tracings: createInitialTracingsState(),
    curriculum: null,
    landmarkDefs: [],
    landmarks: {},
    analysis: createInitialAnalysisState()
  };
}

window.appState = createInitialState();

// =========================================================
// 전역 토스트 유틸리티 (alert 대체)
// =========================================================
function showAppToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container || !message) return;

  const toast = document.createElement('div');
  toast.className = `toast-item toast-${type}`;
  toast.textContent = String(message);
  container.appendChild(toast);

  window.requestAnimationFrame(() => {
    toast.classList.add('visible');
  });

  window.setTimeout(() => {
    toast.classList.remove('visible');
    window.setTimeout(() => toast.remove(), 220);
  }, duration);
}

window.showAppToast = showAppToast;

document.addEventListener('DOMContentLoaded', () => {
  const canvasEl = document.getElementById('ceph-canvas');
  const containerEl = document.getElementById('canvas-container');
  const emptyStateEl = document.getElementById('canvas-empty-state');

  const hudModeBadge = document.getElementById('hud-mode-badge');
  const hudHint = document.getElementById('hud-hint');
  const hudScaleInfo = document.getElementById('hud-scale-info');

  const canvasCtrl = new CanvasController(canvasEl, containerEl, {
    onZoomChange: (scale) => {
      const zoomIndicator = document.getElementById('zoom-indicator');
      if (zoomIndicator) {
        zoomIndicator.textContent = `${Math.round(scale * 100)}%`;
      }
    }
  });

  const stepButtons = document.querySelectorAll('.step-btn');
  const stepPanels = document.querySelectorAll('.step-panel[data-step-panel]');

  let calibrationCtrl = null;
  let tracingCtrl = null;
  let landmarkCtrl = null;
  let measurementCtrl = null;
  let gradingCtrl = null;

  // =========================================================
  // 헤더 학생정보 · 성별 · 연령 동기화
  // =========================================================
  const studentIdInput = document.getElementById('student-id');
  const studentNameInput = document.getElementById('student-name');
  const headerSexButtons = document.querySelectorAll('#header-sex-toggle .seg-btn');
  const headerAgeInput = document.getElementById('header-age-input');

  function syncHeaderInputsFromState() {
    const state = window.appState;
    if (studentIdInput) studentIdInput.value = state.student.id || '';
    if (studentNameInput) studentNameInput.value = state.student.name || '';

    const sex = state.analysis.sex === 'M' ? 'M' : 'F';
    state.analysis.sex = sex;
    headerSexButtons.forEach((btn) => {
      const isSelected = btn.dataset.sex === sex;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    const age = Number.isFinite(Number(state.analysis.age)) ? Number(state.analysis.age) : 18.5;
    state.analysis.age = clamp(age, 8.5, 18.5);
    if (headerAgeInput) {
      headerAgeInput.value = String(state.analysis.age);
    }
  }

  // =========================================================
  // 전역 HUD 갱신 함수
  // =========================================================
  function updateAppHud() {
    const state = window.appState;
    const mmPerPx = state.calibration?.mmPerPx;

    if (hudScaleInfo) {
      hudScaleInfo.textContent = mmPerPx && mmPerPx > 0
        ? `축척: ${fmt(mmPerPx, 4)} mm/px`
        : '축척: 미보정';
    }

    if (gradingCtrl?.isInstructorMode) {
      if (hudModeBadge) hudModeBadge.textContent = '관리모드';
      const activeStu = gradingCtrl.getActiveStudent();
      if (hudHint) {
        if (!activeStu) {
          hudHint.textContent = '좌측 사이드바에서 학생 .soxs_edu 파일을 불러와 채점을 시작하세요.';
        } else {
          const track = gradingCtrl.getTrackForStudent(activeStu);
          hudHint.textContent = track === 'A'
            ? `${activeStu.student.id} ${activeStu.student.name} · 트랙 A(자동 비교) · ↑/↓ 키로 학생 전환`
            : `${activeStu.student.id} ${activeStu.student.name} · 트랙 B(직접 교정) · Alt+드래그로 랜드마크 교정`;
        }
      }
      return;
    }

    const casePrefix = state.samples?.activeCaseName ? `[${state.samples.activeCaseName}] ` : '';

    if (!state.image.element) {
      if (hudModeBadge) hudModeBadge.textContent = `${casePrefix}${state.currentStep}단계 대기`;
      if (hudHint) hudHint.textContent = 'JPG 또는 PNG 측모 두부방사선 영상을 불러오거나 캔버스에 드래그 앤 드롭하세요.';
      return;
    }

    if (state.currentStep === 1) {
      if (hudModeBadge) hudModeBadge.textContent = `${casePrefix}1. 캘리브레이션`;
      if (hudHint) {
        const cal = state.calibration;
        if (!cal.p1) {
          hudHint.textContent = '기준 자의 첫 번째 끝점(P1)을 클릭하세요.';
        } else if (!cal.p2) {
          hudHint.textContent = '기준 자의 두 번째 끝점(P2)을 클릭하세요.';
        } else {
          hudHint.textContent = '드래그 또는 방향키(1px, Shift 5px)로 미세 조정 · 기준선 더블클릭: 초기화';
        }
      }
    } else if (state.currentStep === 2) {
      if (hudModeBadge) hudModeBadge.textContent = `${casePrefix}2. 트레이싱`;
      if (hudHint) {
        const activeItem = tracingCtrl?.getActiveItem();
        if (!activeItem) {
          hudHint.textContent = '우측 목록에서 구조물을 선택해 곡선 작도 또는 치아 템플릿을 배치하세요.';
        } else if (activeItem.kind === 'template') {
          hudHint.textContent = activeItem.template?.placed
            ? `[${activeItem.toothCode}] 본체 드래그 이동 · 모서리 크기 조절 · 상단 핸들 회전 · 방향키 미세이동`
            : `[${activeItem.toothCode}] 캔버스에서 치아 위치를 클릭해 템플릿을 배치하세요.`;
        } else if (state.tracings.drawing?.isDrawing) {
          hudHint.textContent = `[${activeItem.name}] 좌클릭: 점 추가 · Backspace/Cmd+Z: 점 취소 · 더블클릭/Enter: 선 완료`;
        } else {
          hudHint.textContent = `[${activeItem.name}] 점 드래그·방향키(1px, Shift 5px) 수정 · 곡선 더블클릭: 점 삽입`;
        }
      }
    } else if (state.currentStep === 3) {
      if (hudModeBadge) hudModeBadge.textContent = `${casePrefix}3. 계측점 지정`;
      if (hudHint) {
        const selId = landmarkCtrl?.selectedId;
        const def = selId ? landmarkCtrl?.getLandmarkDef(selId) : null;
        if (def) {
          hudHint.textContent = `선택: ${landmarkCtrl.formatDisplayId(def)} (${def.name_ko || def.id}) · 클릭: 배치 · 방향키: 1px(Shift 5px) · Alt+클릭: 삭제`;
        } else {
          hudHint.textContent = '우측 목록에서 계측점을 선택하고 캔버스를 클릭하여 배치하세요.';
        }
      }
    } else if (state.currentStep === 4) {
      if (hudModeBadge) hudModeBadge.textContent = `${casePrefix}4. 계측·분석`;
      if (hudHint) {
        const a = state.analysis;
        const sexLabel = a.sex === 'M' ? '남(M)' : '여(F)';
        hudHint.textContent = `분석 모음: ${a.activeSet} · 평균 기준: ${sexLabel} ${a.age}세 · 표 행 클릭 시 캔버스 강조`;
      }
    }
  }

  window.updateAppHud = updateAppHud;

  function notifyAppDataChanged() {
    if (gradingCtrl && !gradingCtrl.isInstructorMode) {
      gradingCtrl.scheduleAutoSave();
    }
    updateAppHud();
  }

  window.notifyAppDataChanged = notifyAppDataChanged;

  // =========================================================
  // 1~4단계 탭 전환
  // =========================================================
  function setStep(stepNumber) {
    const normalizedStep = clamp(Number(stepNumber) || 1, 1, 4);
    window.appState.currentStep = normalizedStep;

    stepButtons.forEach((btn) => {
      const isCurrent = Number(btn.dataset.step) === normalizedStep;
      btn.classList.toggle('active', isCurrent);
    });

    stepPanels.forEach((panel) => {
      const isCurrent = Number(panel.dataset.stepPanel) === normalizedStep;
      panel.classList.toggle('active', isCurrent);
    });

    canvasCtrl.setInteractionCursor('crosshair');
    calibrationCtrl?.onStepChange(normalizedStep);
    tracingCtrl?.onStepChange(normalizedStep);
    landmarkCtrl?.onStepChange(normalizedStep);
    measurementCtrl?.onStepChange(normalizedStep);
    updateAppHud();
    canvasCtrl.requestRender();
  }

  // =========================================================
  // 컨트롤러 초기화
  // =========================================================
  calibrationCtrl = new CalibrationController(canvasCtrl, { goToStep: setStep });
  tracingCtrl = new TracingController(canvasCtrl, { goToStep: setStep });
  landmarkCtrl = new LandmarkController(canvasCtrl, { goToStep: setStep });
  measurementCtrl = new MeasurementController(canvasCtrl);

  gradingCtrl = new GradingController(canvasCtrl, measurementCtrl, {
    setStep,
    syncHeaderInputs: syncHeaderInputsFromState,
    onStateRestored: () => {
      syncHeaderInputsFromState();
      calibrationCtrl.updatePanelUI();
      tracingCtrl.syncFromState();
      landmarkCtrl.onStepChange(window.appState.currentStep);
      measurementCtrl.syncControlsFromState();
      measurementCtrl.refresh();
      updateAppHud();
    }
  });

  // 캔버스 오버레이 렌더러 등록
  canvasCtrl.registerOverlayRenderer((ctx) => {
    tracingCtrl.drawOverlay(ctx);
  });
  canvasCtrl.registerOverlayRenderer((ctx) => {
    calibrationCtrl.drawOverlay(ctx);
  });
  canvasCtrl.registerOverlayRenderer((ctx) => {
    landmarkCtrl.drawOverlay(ctx);
  });
  canvasCtrl.registerOverlayRenderer((ctx) => {
    measurementCtrl.drawOverlay(ctx);
  });
  canvasCtrl.registerOverlayRenderer((ctx) => {
    gradingCtrl.drawOverlay(ctx);
  });

  // =========================================================
  // curriculum_config.json 최초 1회 fetch 후 주입
  // =========================================================
  async function loadCurriculumOnce() {
    try {
      const response = await fetch('./data/curriculum_config.json?v=6');
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const config = await response.json();
      window.appState.curriculum = config;
      landmarkCtrl.setCurriculum(config);
      measurementCtrl.applyCurriculum(config);
      updateAppHud();
    } catch (err) {
      console.error('[App] curriculum_config.json 로드 실패:', err);
      landmarkCtrl.showLoadError('랜드마크 설정 파일(data/curriculum_config.json)을 불러오지 못했습니다.');
      measurementCtrl.renderEmptyState('계측 설정 파일(data/curriculum_config.json)을 불러오지 못했습니다.');
      showAppToast('교육 설정 파일(curriculum_config.json) 로드에 실패했습니다.', 'error', 5000);
    }
  }

  // =========================================================
  // 외부 저장소(cases-kori-100) 견본 케이스 로드 · 트레이 · 수동/자동 배치
  // =========================================================
  const sampleCaseSelect = document.getElementById('sample-case-select');
  const btnSampleTrayToggle = document.getElementById('btn-sample-tray-toggle');
  const btnSampleAutoAssign = document.getElementById('btn-sample-auto-assign');
  const sampleTrayEl = document.getElementById('sample-case-tray');
  const sampleTrayCaseName = document.getElementById('sample-tray-case-name');
  const sampleTrayItems = document.getElementById('sample-tray-items');
  const btnSampleTrayClose = document.getElementById('btn-sample-tray-close');
  const emptySampleBox = document.getElementById('empty-sample-box');
  const emptySampleSelect = document.getElementById('empty-sample-select');
  const btnEmptySampleLoad = document.getElementById('btn-empty-sample-load');

  function getSampleFullUrl(relPath) {
    const rawBase = window.appState.samples.baseUrl || 'https://sorthod.github.io/cases-kori-100/';
    const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
    const cleanRel = String(relPath || '').replace(/^\/+/, '');
    return `${base}${cleanRel}`;
  }

  function setSampleTrayOpen(open) {
    window.appState.samples.trayOpen = Boolean(open);
    sampleTrayEl?.classList.toggle('hidden', !window.appState.samples.trayOpen);
    btnSampleTrayToggle?.classList.toggle('active', window.appState.samples.trayOpen);
    if (typeof canvasCtrl.resize === 'function') {
      canvasCtrl.resize();
    }
    canvasCtrl.requestRender();
  }

  function loadImageFromUrl(url, caseObj) {
    if (!url || gradingCtrl?.isInstructorMode) return;

    const state = window.appState;
    if (state.image.element && gradingCtrl?.hasMeaningfulSavedData?.(state)) {
      const ok = window.confirm(
        '현재 작업 중인 캘리브레이션·트레이싱·계측점 데이터가 초기화됩니다. 새 견본 영상을 불러올까요?'
      );
      if (!ok) return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      if (state.image.objectUrl) {
        URL.revokeObjectURL(state.image.objectUrl);
      }

      const caseName = caseObj?.name || caseObj?.id || 'sample';
      state.image = {
        element: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        fileName: `${caseName}.jpg`,
        objectUrl: null,
        isSample: false
      };

      canvasCtrl.setSourceImage(img);
      emptyStateEl?.classList.add('hidden');
      calibrationCtrl.reset();
      tracingCtrl.resetAll();
      landmarkCtrl.reset();
      measurementCtrl.reset();
      canvasCtrl.resetFilters();
      syncFilterControls();
      canvasCtrl.fitToScreen();

      state.samples.loadedUrl = url;
      renderSampleTray();
      updateAppHud();
      showAppToast(`${caseName} 영상을 불러왔습니다.`, 'success', 2800);
    };

    img.onerror = () => {
      showAppToast('견본 영상을 불러오는 중 오류가 발생했습니다.', 'error');
    };

    img.src = url;
  }

  function renderSampleTray() {
    const state = window.appState;
    if (!sampleTrayItems) return;
    sampleTrayItems.innerHTML = '';

    const caseObj = state.samples.cases.find((c) => c.id === state.samples.activeCaseId);
    if (!caseObj || !caseObj.ceph) {
      if (sampleTrayCaseName) sampleTrayCaseName.textContent = '';
      return;
    }

    const caseName = caseObj.name || caseObj.id;
    if (sampleTrayCaseName) {
      sampleTrayCaseName.textContent = caseName;
    }

    const fullUrl = getSampleFullUrl(caseObj.ceph);
    const isPlaced = state.samples.loadedUrl === fullUrl;

    const card = document.createElement('div');
    card.className = 'sample-thumb-card';
    card.draggable = true;
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.title = isPlaced
      ? `${caseName} 배치 완료 (클릭 또는 드래그하여 다시 불러오기)`
      : `${caseName} 영상 (클릭 또는 캔버스로 드래그하여 불러오기)`;

    if (isPlaced) {
      card.classList.add('placed');
    }

    const thumbImg = document.createElement('img');
    thumbImg.className = 'sample-thumb-img';
    thumbImg.crossOrigin = 'anonymous';
    thumbImg.src = fullUrl;
    thumbImg.alt = `${caseName} 영상`;

    const labelEl = document.createElement('span');
    labelEl.className = 'sample-thumb-label';
    labelEl.textContent = isPlaced ? '배치 완료' : `${caseName} 영상`;

    card.appendChild(thumbImg);
    card.appendChild(labelEl);

    card.addEventListener('dragstart', (e) => {
      if (!e.dataTransfer) return;
      e.dataTransfer.setData(
        'application/x-xkori-sample',
        JSON.stringify({
          caseId: caseObj.id,
          url: fullUrl
        })
      );
      e.dataTransfer.effectAllowed = 'copy';
    });

    card.addEventListener('click', () => {
      loadImageFromUrl(fullUrl, caseObj);
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        loadImageFromUrl(fullUrl, caseObj);
      }
    });

    sampleTrayItems.appendChild(card);
  }

  function selectSampleCase(caseId, options = {}) {
    const state = window.appState;
    const caseObj = state.samples.cases.find((c) => c.id === caseId) || null;

    state.samples.activeCaseId = caseObj ? caseObj.id : '';
    state.samples.activeCaseName = caseObj ? (caseObj.name || caseObj.id) : '';

    if (sampleCaseSelect) sampleCaseSelect.value = state.samples.activeCaseId;
    if (emptySampleSelect) emptySampleSelect.value = state.samples.activeCaseId;
    if (btnEmptySampleLoad) btnEmptySampleLoad.disabled = !state.samples.activeCaseId;

    if (!caseObj) {
      btnSampleTrayToggle?.classList.add('hidden');
      btnSampleAutoAssign?.classList.add('hidden');
      renderSampleTray();
      setSampleTrayOpen(false);
      updateAppHud();
      return;
    }

    btnSampleTrayToggle?.classList.remove('hidden');
    btnSampleAutoAssign?.classList.toggle('hidden', !state.samples.autoAssign);

    const fullUrl = getSampleFullUrl(caseObj.ceph);
    renderSampleTray();
    updateAppHud();

    if (state.samples.autoAssign && options.runAutoAssign !== false) {
      loadImageFromUrl(fullUrl, caseObj);
      setSampleTrayOpen(false);
    } else {
      setSampleTrayOpen(true);
    }
  }

  async function loadSampleCasesManifest() {
    const state = window.appState;
    const rawBaseUrl = state.curriculum?.assignment?.casesBaseUrl || state.samples.baseUrl;
    const baseUrl = rawBaseUrl.endsWith('/') ? rawBaseUrl : `${rawBaseUrl}/`;
    state.samples.baseUrl = baseUrl;

    try {
      const res = await fetch(`${baseUrl}cases.json`, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();

      state.samples.autoAssign = Boolean(data.autoAssign);
      state.samples.allowUrlAutoLoad = data.allowUrlAutoLoad !== false;

      const rawCases = Array.isArray(data.cases) ? data.cases : [];
      const filtered = rawCases.filter(
        (c) => c && Array.isArray(c.apps) && c.apps.includes('x-kori') && c.ceph
      );
      state.samples.cases = filtered;

      const populateSelect = (selectEl, placeholderText) => {
        if (!selectEl) return;
        selectEl.innerHTML = '';
        const defOpt = document.createElement('option');
        defOpt.value = '';
        defOpt.textContent = placeholderText;
        selectEl.appendChild(defOpt);

        filtered.forEach((c) => {
          const opt = document.createElement('option');
          opt.value = c.id;
          opt.textContent = c.name || c.id;
          selectEl.appendChild(opt);
        });
      };

      populateSelect(sampleCaseSelect, '견본 케이스...');
      populateSelect(emptySampleSelect, '견본 케이스 선택...');

      if (filtered.length > 0) {
        if (sampleCaseSelect) sampleCaseSelect.disabled = false;
        emptySampleBox?.classList.remove('hidden');
        if (btnEmptySampleLoad) btnEmptySampleLoad.disabled = true;
      } else {
        if (sampleCaseSelect) sampleCaseSelect.disabled = true;
        emptySampleBox?.classList.add('hidden');
      }
    } catch (err) {
      console.warn('[App] 외부 견본 케이스 목록(cases.json) 로드 실패:', err);
      if (sampleCaseSelect) sampleCaseSelect.disabled = true;
      emptySampleBox?.classList.add('hidden');
    }
  }

  // 견본 케이스 UI 이벤트 바인딩
  sampleCaseSelect?.addEventListener('change', (e) => {
    selectSampleCase(e.target.value);
  });

  emptySampleSelect?.addEventListener('change', (e) => {
    if (btnEmptySampleLoad) {
      btnEmptySampleLoad.disabled = !e.target.value;
    }
  });

  btnEmptySampleLoad?.addEventListener('click', () => {
    if (emptySampleSelect && emptySampleSelect.value) {
      selectSampleCase(emptySampleSelect.value);
    }
  });

  btnSampleTrayToggle?.addEventListener('click', () => {
    setSampleTrayOpen(!window.appState.samples.trayOpen);
  });

  btnSampleTrayClose?.addEventListener('click', () => {
    setSampleTrayOpen(false);
  });

  btnSampleAutoAssign?.addEventListener('click', () => {
    const state = window.appState;
    const caseObj = state.samples.cases.find((c) => c.id === state.samples.activeCaseId);
    if (caseObj && caseObj.ceph) {
      loadImageFromUrl(getSampleFullUrl(caseObj.ceph), caseObj);
    }
  });

  // =========================================================
  // 상단 단계 버튼 & 헤더 입력 바인딩
  // =========================================================
  stepButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (gradingCtrl.isInstructorMode) return;
      setStep(Number(btn.dataset.step));
    });
  });

  studentIdInput?.addEventListener('input', (e) => {
    window.appState.student.id = e.target.value.trim();
    notifyAppDataChanged();
  });

  studentNameInput?.addEventListener('input', (e) => {
    window.appState.student.name = e.target.value.trim();
    notifyAppDataChanged();
  });

  headerSexButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextSex = btn.dataset.sex === 'M' ? 'M' : 'F';
      window.appState.analysis.sex = nextSex;
      syncHeaderInputsFromState();
      measurementCtrl.refresh();
      notifyAppDataChanged();
    });
  });

  headerAgeInput?.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    if (Number.isFinite(val) && val > 0) {
      window.appState.analysis.age = clamp(val, 8.5, 18.5);
      measurementCtrl.refresh();
      notifyAppDataChanged();
    }
  });

  headerAgeInput?.addEventListener('blur', (e) => {
    let val = parseFloat(e.target.value);
    if (!Number.isFinite(val)) val = 18.5;
    val = clamp(val, 8.5, 18.5);
    window.appState.analysis.age = val;
    e.target.value = String(val);
    measurementCtrl.refresh();
    notifyAppDataChanged();
  });

  // =========================================================
  // 이미지 불러오기 (버튼 + 빈 상태 버튼 + 캔버스 드래그 앤 드롭)
  // =========================================================
  const fileInput = document.getElementById('file-input');
  const btnLoadImage = document.getElementById('btn-load-image');
  const btnEmptyLoad = document.getElementById('btn-empty-load');

  function loadImageFile(file) {
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/png'];
    const lowerName = (file.name || '').toLowerCase();
    const hasValidExt = lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || lowerName.endsWith('.png');

    if (!validTypes.includes(file.type) && !hasValidExt) {
      showAppToast('JPG 또는 PNG 형식의 영상 파일만 불러올 수 있습니다.', 'error');
      return;
    }

    if (window.appState.image.objectUrl) {
      URL.revokeObjectURL(window.appState.image.objectUrl);
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      window.appState.image = {
        element: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        fileName: file.name,
        objectUrl,
        isSample: false
      };

      canvasCtrl.setSourceImage(img);
      emptyStateEl?.classList.add('hidden');
      if (!gradingCtrl.isInstructorMode) {
        calibrationCtrl.reset();
        tracingCtrl.resetAll();
        landmarkCtrl.reset();
        measurementCtrl.reset();
      }
      canvasCtrl.resetFilters();
      syncFilterControls();
      canvasCtrl.fitToScreen();
      updateAppHud();
      showAppToast(`영상을 불러왔습니다: ${file.name}`, 'success', 2800);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      showAppToast('이미지를 불러오는 중 오류가 발생했습니다.', 'error');
    };

    img.src = objectUrl;
  }

  btnLoadImage?.addEventListener('click', () => {
    fileInput?.click();
  });

  btnEmptyLoad?.addEventListener('click', () => {
    fileInput?.click();
  });

  fileInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) loadImageFile(file);
    fileInput.value = '';
  });

  // 캔버스 영역 드래그 앤 드롭 이미지 로드 (견본 트레이 드롭 + 로컬 파일)
  let dragEnterCount = 0;

  containerEl?.addEventListener('dragenter', (e) => {
    if (gradingCtrl.isInstructorMode) return;
    e.preventDefault();
    dragEnterCount++;
    containerEl.classList.add('dragover');
  });

  containerEl?.addEventListener('dragover', (e) => {
    if (gradingCtrl.isInstructorMode) return;
    e.preventDefault();
  });

  containerEl?.addEventListener('dragleave', (e) => {
    if (gradingCtrl.isInstructorMode) return;
    e.preventDefault();
    dragEnterCount = Math.max(0, dragEnterCount - 1);
    if (dragEnterCount === 0) {
      containerEl.classList.remove('dragover');
    }
  });

  containerEl?.addEventListener('drop', (e) => {
    if (gradingCtrl.isInstructorMode) return;
    e.preventDefault();
    dragEnterCount = 0;
    containerEl.classList.remove('dragover');

    const samplePayload = e.dataTransfer?.getData('application/x-xkori-sample');
    if (samplePayload) {
      try {
        const data = JSON.parse(samplePayload);
        if (data && data.url) {
          const caseObj = window.appState.samples.cases.find((c) => c.id === data.caseId) || {
            id: data.caseId || 'sample',
            name: window.appState.samples.activeCaseName || 'sample'
          };
          loadImageFromUrl(data.url, caseObj);
        }
      } catch (err) {
        console.error('[App] 견본 드롭 데이터 파싱 실패:', err);
      }
      return;
    }

    const file = e.dataTransfer?.files?.[0];
    if (!file) return;

    const lower = (file.name || '').toLowerCase();
    if (lower.endsWith('.soxs_edu') || lower.endsWith('.json')) {
      gradingCtrl.importStudentWorkFile(file);
    } else {
      loadImageFile(file);
    }
  });

  // =========================================================
  // 영상 필터(밝기/대조/반전) 제어 (Safari LUT 버퍼 + rAF 배칭)
  // =========================================================
  const sliderBrightness = document.getElementById('slider-brightness');
  const valBrightness = document.getElementById('val-brightness');
  const sliderContrast = document.getElementById('slider-contrast');
  const valContrast = document.getElementById('val-contrast');
  const btnInvert = document.getElementById('btn-invert');

  function syncFilterControls() {
    const { brightness, contrast, invert } = window.appState.view;
    if (sliderBrightness) sliderBrightness.value = String(brightness);
    if (valBrightness) valBrightness.textContent = `${brightness}%`;
    if (sliderContrast) sliderContrast.value = String(contrast);
    if (valContrast) valContrast.textContent = `${contrast}%`;
    if (btnInvert) {
      btnInvert.classList.toggle('active', invert);
      btnInvert.setAttribute('aria-pressed', String(invert));
    }
  }

  sliderBrightness?.addEventListener('input', (e) => {
    const val = Number(e.target.value);
    window.appState.view.brightness = val;
    if (valBrightness) valBrightness.textContent = `${val}%`;
    canvasCtrl.updateFilterBuffer();
    canvasCtrl.requestRender();
  });

  sliderContrast?.addEventListener('input', (e) => {
    const val = Number(e.target.value);
    window.appState.view.contrast = val;
    if (valContrast) valContrast.textContent = `${val}%`;
    canvasCtrl.updateFilterBuffer();
    canvasCtrl.requestRender();
  });

  btnInvert?.addEventListener('click', () => {
    window.appState.view.invert = !window.appState.view.invert;
    syncFilterControls();
    canvasCtrl.updateFilterBuffer();
    canvasCtrl.requestRender();
  });

  // 확대/축소/화면 맞춤/영상 초기화
  document.getElementById('btn-zoom-in')?.addEventListener('click', () => {
    canvasCtrl.zoomByFactor(1.2);
  });

  document.getElementById('btn-zoom-out')?.addEventListener('click', () => {
    canvasCtrl.zoomByFactor(1 / 1.2);
  });

  document.getElementById('btn-zoom-fit')?.addEventListener('click', () => {
    canvasCtrl.fitToScreen();
  });

  document.getElementById('btn-reset-view')?.addEventListener('click', () => {
    canvasCtrl.resetFilters();
    syncFilterControls();
    canvasCtrl.fitToScreen();
  });

  // =========================================================
  // 상단 툴바 레이어 토글 (5종: 트레이싱, 평균선, 랜드마크, 기준선, 프로필로그람)
  // =========================================================
  const layerBindings = [
    { id: 'btn-layer-tracing', key: 'tracing' },
    { id: 'btn-layer-average', key: 'averageLine' },
    { id: 'btn-layer-landmark', key: 'landmark' },
    { id: 'btn-layer-analysis-lines', key: 'analysisLines' },
    { id: 'btn-layer-profilogram', key: 'profilogram' }
  ];

  function syncLayerButtons() {
    for (const { id, key } of layerBindings) {
      const btn = document.getElementById(id);
      if (!btn) continue;
      const isOn = Boolean(window.appState.layers[key]);
      btn.classList.toggle('active', isOn);
      btn.setAttribute('aria-pressed', String(isOn));
    }
  }

  for (const { id, key } of layerBindings) {
    const btn = document.getElementById(id);
    if (!btn) continue;
    btn.addEventListener('click', () => {
      window.appState.layers[key] = !window.appState.layers[key];
      syncLayerButtons();
      if (key === 'profilogram' || key === 'analysisLines') {
        measurementCtrl.updateProfilogramNotice();
      }
      canvasCtrl.requestRender();
    });
  }

  syncLayerButtons();
  syncHeaderInputsFromState();

  // =========================================================
  // 우측 상단 액션: 불러오기 / 임시 저장 / 저장 및 제출
  // =========================================================
  const btnLoadWork = document.getElementById('btn-load-work');
  const inputLoadWork = document.getElementById('input-load-soxs-edu');

  btnLoadWork?.addEventListener('click', () => {
    if (gradingCtrl.isInstructorMode) return;
    inputLoadWork?.click();
  });

  inputLoadWork?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) {
      gradingCtrl.importStudentWorkFile(file);
    }
    inputLoadWork.value = '';
  });

  document.getElementById('btn-temp-save')?.addEventListener('click', () => {
    gradingCtrl.saveToLocalStorage(false);
  });

  document.getElementById('btn-submit')?.addEventListener('click', () => {
    gradingCtrl.submitStudentWork();
  });

  // 초기 설정 로드, 외부 견본 케이스 로드 및 자동 저장/복구 시작
  loadCurriculumOnce().then(async () => {
    await loadSampleCasesManifest();
    if (window.appState.samples.allowUrlAutoLoad) {
      const paramCaseId = new URLSearchParams(window.location.search).get('case');
      if (paramCaseId && window.appState.samples.cases.some((c) => c.id === paramCaseId)) {
        selectSampleCase(paramCaseId);
      }
    }

    gradingCtrl.startAutoSave();
    window.setTimeout(() => {
      gradingCtrl.checkAndPromptRestore();
    }, 250);
  });

  updateAppHud();
});