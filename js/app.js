// js/app.js
import { clamp, fmt } from './utils.js?v=5';
import { CanvasController } from './canvas.js?v=5';
import { CalibrationController } from './calibration.js?v=5';
import { TracingController, createInitialTracingsState } from './tracing.js?v=5';
import { LandmarkController } from './landmark.js?v=5';
import { MeasurementController, createInitialAnalysisState } from './measurement.js?v=5';
import { GradingController } from './grading.js?v=5';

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

    if (!state.image.element) {
      if (hudModeBadge) hudModeBadge.textContent = `${state.currentStep}단계 대기`;
      if (hudHint) hudHint.textContent = 'JPG 또는 PNG 측모 두부방사선 영상을 불러오거나 캔버스에 드래그 앤 드롭하세요.';
      return;
    }

    if (state.currentStep === 1) {
      if (hudModeBadge) hudModeBadge.textContent = '1. 캘리브레이션';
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
      if (hudModeBadge) hudModeBadge.textContent = '2. 트레이싱';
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
      if (hudModeBadge) hudModeBadge.textContent = '3. 계측점 지정';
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
      if (hudModeBadge) hudModeBadge.textContent = '4. 계측·분석';
      if (hudHint) {
        const a = state.analysis;
        const sexLabel = a.sex === 'M' ? '남(M)' : '여(F)';
        hudHint.textContent = `분석 모음: ${a.activeSet} · 정상치 기준: ${sexLabel} ${a.age}세 · 표 행 클릭 시 캔버스 강조`;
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
      const response = await fetch('./data/curriculum_config.json?v=5');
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

  // 캔버스 영역 드래그 앤 드롭 이미지 로드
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

  // 초기 설정 로드 및 자동 저장/복구 시작
  loadCurriculumOnce().then(() => {
    gradingCtrl.startAutoSave();
    window.setTimeout(() => {
      gradingCtrl.checkAndPromptRestore();
    }, 250);
  });

  updateAppHud();
});