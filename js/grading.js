// js/grading.js
import {
  clamp,
  csvEscape,
  downloadBlob,
  downloadJson,
  escapeHtml,
  exportCanvasWithHeaderPng,
  fmt,
  fmtSigned,
  formatYYYYMMDD,
  isEditableElement,
  normalizePoint,
  sanitizeFilenamePart
} from './utils.js?v=6';

const AUTOSAVE_KEY = 'soxs_edu_autosave_v1';
const AUTOSAVE_DEBOUNCE_MS = 800;
const CSV_KEY_MEASUREMENTS = ['SNA', 'SNB', 'ANB', 'FMA', 'IMPA', 'U1_FH', 'INTERINCISAL_ANGLE'];
const DEFAULT_TOLERANCE_MM = 2.0;
const DEFAULT_TOLERANCE_DEG = 2.0;

export class GradingController {
  constructor(canvasCtrl, measurementCtrl, hooks = {}) {
    this.canvasCtrl = canvasCtrl;
    this.measurementCtrl = measurementCtrl;
    this.hooks = hooks;

    this.isInstructorMode = false;
    this.savedStudentWorkspace = null;

    // 디바운스 자동 저장 타이머
    this._autoSaveTimer = null;

    // 관리모드 상태
    this.students = [];
    this.activeStudentIdx = -1;
    this.answerKey = null;
    this.ghostOpacity = 0.65;
    this.showErrorVectors = true;
    this.correctionMode = false;

    // 트랙 B 드래그 교정 상태
    this.isDraggingCorrection = false;
    this.dragTargetLmId = null;

    // 이미지 객체 캐시 (studentUid -> HTMLImageElement)
    this.imageCache = new Map();
    this.answerKeyImage = null;

    this.els = {
      btnInstructor: document.getElementById('btn-instructor'),
      workspace: document.querySelector('.workspace'),
      stepNav: document.querySelector('.step-nav'),
      btnLoadWork: document.getElementById('btn-load-work'),
      btnTempSave: document.getElementById('btn-temp-save'),
      btnSubmit: document.getElementById('btn-submit'),
      studentInfoWrap: document.querySelector('.student-info'),
      emptyStateEl: document.getElementById('canvas-empty-state'),

      sidebar: document.getElementById('instructor-sidebar'),
      dropzone: document.getElementById('grading-dropzone'),
      fileInputStudents: document.getElementById('grading-student-files'),
      btnLoadAnswerKey: document.getElementById('btn-load-answer-key'),
      fileInputAnswerKey: document.getElementById('grading-answer-key-file'),
      btnSaveAnswerKey: document.getElementById('btn-save-answer-key'),
      answerKeyStatus: document.getElementById('grading-answer-key-status'),
      studentCountBadge: document.getElementById('grading-student-count'),
      studentListEl: document.getElementById('grading-student-list'),

      gradingPanel: document.getElementById('instructor-grading-panel'),
      trackBadge: document.getElementById('grading-track-badge'),
      activeStudentHeader: document.getElementById('grading-active-student'),
      trackSwitchWrap: document.getElementById('grading-track-switch'),
      trackSwitchBtns: document.querySelectorAll('#grading-track-switch .track-switch-btn'),
      trackAControls: document.getElementById('grading-track-a-controls'),
      trackBControls: document.getElementById('grading-track-b-controls'),

      sliderGhostOpacity: document.getElementById('slider-ghost-opacity'),
      valGhostOpacity: document.getElementById('val-ghost-opacity'),
      chkErrorVectors: document.getElementById('chk-error-vectors'),
      calErrorBox: document.getElementById('grading-cal-error-box'),
      calErrorValue: document.getElementById('grading-cal-error-value'),
      lmMeanErrorValue: document.getElementById('grading-lm-mean-error'),

      btnCorrectionMode: document.getElementById('btn-correction-mode'),
      btnClearCorrections: document.getElementById('btn-clear-corrections'),
      correctionCountText: document.getElementById('grading-correction-count'),

      tabButtons: document.querySelectorAll('.grading-tab-btn'),
      tabPanes: document.querySelectorAll('.grading-tab-pane'),
      lmErrorTableBody: document.getElementById('grading-lm-table-body'),
      measErrorTableBody: document.getElementById('grading-meas-table-body'),

      inputScore: document.getElementById('grading-score-input'),
      inputComment: document.getElementById('grading-comment-input'),
      btnExportCsv: document.getElementById('btn-export-grading-csv'),
      btnExportFeedbackPng: document.getElementById('btn-export-feedback-png'),

      // 제출 완료 모달
      submissionModal: document.getElementById('submission-modal'),
      submissionFilename: document.getElementById('submission-modal-filename'),
      submissionClassroomLink: document.getElementById('submission-classroom-link'),
      btnCloseSubmissionModal: document.getElementById('btn-close-submission-modal'),
      btnCloseSubmissionModalX: document.getElementById('btn-close-submission-modal-x')
    };

    this.bindEvents();
    this.bindCanvasCorrectionEvents();
  }

  // =========================================================
  // 0. 토스트 유틸리티
  // =========================================================
  showToast(message, type = 'info', duration = 3500) {
    if (typeof window.showAppToast === 'function') {
      window.showAppToast(message, type, duration);
    }
  }

  // =========================================================
  // 1. 학생 모드: 디바운스 자동 저장 / 임시 저장 / 복구 / 파일 불러오기
  // =========================================================
  scheduleAutoSave() {
    if (this.isInstructorMode) return;
    if (this._autoSaveTimer !== null) {
      window.clearTimeout(this._autoSaveTimer);
    }
    this._autoSaveTimer = window.setTimeout(() => {
      this._autoSaveTimer = null;
      if (!this.isInstructorMode && this.hasMeaningfulSavedData(window.appState)) {
        this.saveToLocalStorage(true);
      }
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  startAutoSave() {
    window.addEventListener('beforeunload', () => {
      if (this._autoSaveTimer !== null) {
        window.clearTimeout(this._autoSaveTimer);
        this._autoSaveTimer = null;
      }
      if (!this.isInstructorMode && this.hasMeaningfulSavedData(window.appState)) {
        this.saveToLocalStorage(true);
      }
    });
  }

  saveToLocalStorage(silent = false) {
    if (this.isInstructorMode) return false;
    try {
      const state = window.appState;
      const payload = {
        version: '1.0',
        savedAt: new Date().toISOString(),
        student: { ...state.student },
        imageMeta: {
          fileName: state.image.fileName || '',
          width: state.image.width || 0,
          height: state.image.height || 0,
          isSample: Boolean(state.image.isSample)
        },
        calibration: {
          p1: state.calibration.p1 ? { ...state.calibration.p1 } : null,
          p2: state.calibration.p2 ? { ...state.calibration.p2 } : null,
          realLengthMm: state.calibration.realLengthMm ?? 10,
          pixelDistance: state.calibration.pixelDistance ?? 0,
          mmPerPx: state.calibration.mmPerPx ?? null
        },
        tracings: JSON.parse(JSON.stringify(state.tracings || {})),
        landmarks: JSON.parse(JSON.stringify(state.landmarks || {})),
        analysis: JSON.parse(JSON.stringify(state.analysis || {}))
      };

      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
      if (!silent) {
        this.showToast('작업 내용이 브라우저에 임시 저장되었습니다.', 'success');
      }
      return true;
    } catch (err) {
      console.error('[GradingController] localStorage 저장 실패:', err);
      if (!silent) {
        this.showToast('임시 저장 중 오류가 발생했습니다.', 'error');
      }
      return false;
    }
  }

  hasMeaningfulSavedData(data) {
    if (!data || typeof data !== 'object') return false;
    const hasStudent = Boolean(data.student?.id || data.student?.name);
    const hasCal = Boolean(data.calibration?.p1 || data.calibration?.p2);
    const hasLm = data.landmarks && Object.keys(data.landmarks).length > 0;
    const hasTrace = this._extractPolylinesFromTracings(data.tracings).length > 0;
    return hasStudent || hasCal || hasLm || hasTrace;
  }

  checkAndPromptRestore() {
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!this.hasMeaningfulSavedData(saved)) return;

      const dateStr = saved.savedAt
        ? new Date(saved.savedAt).toLocaleString('ko-KR')
        : '이전 세션';
      const who = [saved.student?.id, saved.student?.name].filter(Boolean).join(' ') || '미입력';
      const lmCount = saved.landmarks ? Object.keys(saved.landmarks).length : 0;

      const ok = window.confirm(
        `이전 임시 저장 작업이 있습니다.\n` +
        `- 저장 시각: ${dateStr}\n` +
        `- 번호/이름: ${who}\n` +
        `- 지정된 계측점: ${lmCount}개\n\n` +
        `이어서 작업하시겠습니까? (영상 파일은 다시 불러와 주세요.)`
      );

      if (ok) {
        this.restoreFromSavedPayload(saved);
        this.showToast('임시 저장된 작업을 복구했습니다. 동일 영상을 불러와 이어서 작업하세요.', 'info', 4500);
      }
    } catch (err) {
      console.warn('[GradingController] 임시 저장 복구 확인 실패:', err);
    }
  }

  async importStudentWorkFile(file) {
    if (!file || this.isInstructorMode) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || typeof data !== 'object' || (!data.landmarks && !data.tracings && !data.calibration)) {
        this.showToast('유효한 .soxs_edu 작업 파일이 아닙니다.', 'error');
        return;
      }

      // 파일에 이미지가 포함되어 있으면 영상도 함께 복원
      let restoredImage = false;
      if (data.customImage?.base64) {
        try {
          const imgEl = await this._loadBase64Image(data.customImage.base64);
          if (window.appState.image.objectUrl) {
            URL.revokeObjectURL(window.appState.image.objectUrl);
          }
          window.appState.image = {
            element: imgEl,
            width: data.customImage.originalWidth || imgEl.naturalWidth,
            height: data.customImage.originalHeight || imgEl.naturalHeight,
            fileName: data.customImage.fileName || data.caseName || file.name,
            objectUrl: null,
            isSample: data.caseType === 'common'
          };
          this.canvasCtrl.setSourceImage(imgEl);
          this.els.emptyStateEl?.classList.add('hidden');
          restoredImage = true;
        } catch (imgErr) {
          console.warn('[GradingController] 작업 파일 내 이미지 디코딩 실패:', imgErr);
        }
      }

      this.restoreFromSavedPayload(data);

      if (restoredImage) {
        this.canvasCtrl.fitToScreen();
        this.showToast(`작업 파일(${file.name})과 영상을 불러왔습니다.`, 'success', 3800);
      } else {
        this.showToast(`작업 파일(${file.name})을 불러왔습니다. 동일 방사선 영상을 열어 이어서 작업하세요.`, 'info', 4500);
      }
    } catch (err) {
      console.error('[GradingController] 작업 파일 불러오기 실패:', err);
      this.showToast('작업 파일을 읽는 중 오류가 발생했습니다.', 'error');
    }
  }

  restoreFromSavedPayload(saved) {
    const state = window.appState;

    if (saved.student) {
      state.student.id = String(saved.student.id || '');
      state.student.name = String(saved.student.name || '');
    }

    if (saved.calibration) {
      state.calibration = {
        ...state.calibration,
        p1: saved.calibration.p1 ? { ...saved.calibration.p1 } : null,
        p2: saved.calibration.p2 ? { ...saved.calibration.p2 } : null,
        selectedPoint: null,
        realLengthMm: Number(saved.calibration.realLengthMm) || 10,
        pixelDistance: Number(saved.calibration.pixelDistance) || 0,
        mmPerPx: saved.calibration.mmPerPx ?? null
      };
    }

    if (saved.tracings) {
      state.tracings = JSON.parse(JSON.stringify(saved.tracings));
    }

    if (saved.landmarks) {
      state.landmarks = JSON.parse(JSON.stringify(saved.landmarks));
    }

    if (saved.analysis) {
      state.analysis = { ...state.analysis, ...saved.analysis };
    }

    if (typeof this.hooks.onStateRestored === 'function') {
      this.hooks.onStateRestored();
    }

    this.canvasCtrl.requestRender();
  }

  // =========================================================
  // 2. 학생 모드: .soxs_edu 생성·다운로드 및 제출 모달 표시
  // =========================================================
  compressImageToBase64(imgElement, maxSide = 2000, quality = 0.85) {
    const origW = imgElement.naturalWidth || imgElement.width;
    const origH = imgElement.naturalHeight || imgElement.height;
    let targetW = origW;
    let targetH = origH;

    if (Math.max(origW, origH) > maxSide) {
      if (origW >= origH) {
        targetW = maxSide;
        targetH = Math.round((origH * maxSide) / origW);
      } else {
        targetH = maxSide;
        targetW = Math.round((origW * maxSide) / origH);
      }
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = targetW;
    offscreen.height = targetH;
    const ctx = offscreen.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(imgElement, 0, 0, targetW, targetH);

    const base64 = offscreen.toDataURL('image/jpeg', quality);
    return {
      originalWidth: origW,
      originalHeight: origH,
      width: targetW,
      height: targetH,
      mimeType: 'image/jpeg',
      base64
    };
  }

  buildSoxsEduPayload() {
    const state = window.appState;
    const isCommonSample = Boolean(state.image.isSample);
    const rawFileName = state.image.fileName || '';
    const baseCaseName = rawFileName
      ? rawFileName.replace(/\.[^.]+$/, '')
      : (state.curriculum?.assignment?.title || 'ceph_case');

    let customImage = {
      fileName: rawFileName,
      originalWidth: state.image.width || 0,
      originalHeight: state.image.height || 0,
      width: state.image.width || 0,
      height: state.image.height || 0,
      mimeType: null,
      base64: null
    };

    if (!isCommonSample && state.image.element) {
      const compressed = this.compressImageToBase64(state.image.element, 2000, 0.85);
      customImage = {
        fileName: rawFileName,
        ...compressed
      };
    }

    return {
      format: 'soxs_edu',
      version: '1.0',
      submittedAt: new Date().toISOString(),
      caseType: isCommonSample ? 'common' : 'custom',
      caseName: baseCaseName,
      student: {
        id: state.student.id.trim(),
        name: state.student.name.trim()
      },
      customImage,
      calibration: {
        p1: state.calibration.p1 ? { ...state.calibration.p1 } : null,
        p2: state.calibration.p2 ? { ...state.calibration.p2 } : null,
        realLengthMm: state.calibration.realLengthMm ?? 10,
        pixelDistance: state.calibration.pixelDistance ?? 0,
        mmPerPx: state.calibration.mmPerPx ?? null
      },
      tracings: JSON.parse(JSON.stringify(state.tracings || {})),
      landmarks: JSON.parse(JSON.stringify(state.landmarks || {})),
      analysis: {
        activeSet: state.analysis.activeSet,
        sex: state.analysis.sex,
        age: state.analysis.age
      },
      grading: {
        score: null,
        comment: '',
        correctedLandmarks: {}
      }
    };
  }

  openSubmissionModal(fileName, classroomUrl) {
    if (!this.els.submissionModal) return;

    if (this.els.submissionFilename) {
      this.els.submissionFilename.textContent = fileName;
    }

    if (this.els.submissionClassroomLink) {
      if (classroomUrl) {
        this.els.submissionClassroomLink.href = classroomUrl;
        this.els.submissionClassroomLink.classList.remove('hidden');
      } else {
        this.els.submissionClassroomLink.href = '#';
        this.els.submissionClassroomLink.classList.add('hidden');
      }
    }

    this.els.submissionModal.classList.remove('hidden');
  }

  closeSubmissionModal() {
    this.els.submissionModal?.classList.add('hidden');
  }

  submitStudentWork() {
    if (this.isInstructorMode) return;

    const studentId = (window.appState.student.id || '').trim();
    const studentName = (window.appState.student.name || '').trim();

    if (!studentId) {
      this.showToast('제출 전 상단 입력란에 번호를 입력해주세요.', 'warn');
      document.getElementById('student-id')?.focus();
      return;
    }
    if (!studentName) {
      this.showToast('제출 전 상단 입력란에 이름을 입력해주세요.', 'warn');
      document.getElementById('student-name')?.focus();
      return;
    }

    this.saveToLocalStorage(true);

    const payload = this.buildSoxsEduPayload();
    const datePrefix = formatYYYYMMDD(new Date());
    const safeId = sanitizeFilenamePart(studentId, 'id');
    const safeName = sanitizeFilenamePart(studentName, 'name');
    const safeCase = sanitizeFilenamePart(payload.caseName || 'case', 'case');
    const fileName = `${datePrefix}_${safeId}_${safeName}_${safeCase}.soxs_edu`;

    downloadJson(payload, fileName);

    const classroomUrl = (window.appState.curriculum?.assignment?.classroomUrl || '').trim();
    this.openSubmissionModal(fileName, classroomUrl);
    this.showToast(`제출 파일(${fileName})이 저장되었습니다.`, 'success', 4000);
  }

  // =========================================================
  // 3. 관리모드 진입 / 복귀
  // =========================================================
  toggleInstructorMode() {
    if (this.isInstructorMode) {
      this.exitInstructorMode();
    } else {
      this.enterInstructorMode();
    }
  }

  enterInstructorMode() {
    const state = window.appState;
    this.savedStudentWorkspace = {
      currentStep: state.currentStep,
      student: { ...state.student },
      image: { ...state.image },
      calibration: JSON.parse(JSON.stringify(state.calibration)),
      tracings: JSON.parse(JSON.stringify(state.tracings || {})),
      landmarks: JSON.parse(JSON.stringify(state.landmarks || {})),
      analysis: JSON.parse(JSON.stringify(state.analysis || {}))
    };

    this.isInstructorMode = true;
    state.currentStep = 0;

    this.els.workspace?.classList.add('instructor-mode');
    this.els.sidebar?.classList.remove('hidden');
    this.els.gradingPanel?.classList.add('active');

    document.querySelectorAll('.step-panel[data-step-panel]').forEach((p) => {
      p.classList.remove('active');
    });
    this.els.stepNav?.classList.add('instructor-hidden');
    this.els.studentInfoWrap?.classList.add('instructor-hidden');
    this.els.btnLoadWork?.classList.add('instructor-hidden');
    this.els.btnTempSave?.classList.add('instructor-hidden');
    this.els.btnSubmit?.classList.add('instructor-hidden');

    if (this.els.btnInstructor) {
      this.els.btnInstructor.textContent = '학생 모드 복귀';
      this.els.btnInstructor.classList.add('active');
    }

    this.canvasCtrl.setInteractionCursor('default');
    this.renderStudentList();
    if (this.activeStudentIdx >= 0 && this.students[this.activeStudentIdx]) {
      this.selectStudent(this.activeStudentIdx);
    } else {
      this.renderGradingPanel();
      this.canvasCtrl.resize();
    }

    window.updateAppHud?.();
    this.showToast('관리모드로 전환되었습니다.', 'info', 2400);
  }

  exitInstructorMode() {
    this.isInstructorMode = false;
    this.correctionMode = false;
    this.isDraggingCorrection = false;
    this.dragTargetLmId = null;

    this.els.workspace?.classList.remove('instructor-mode');
    this.els.sidebar?.classList.add('hidden');
    this.els.gradingPanel?.classList.remove('active');

    this.els.stepNav?.classList.remove('instructor-hidden');
    this.els.studentInfoWrap?.classList.remove('instructor-hidden');
    this.els.btnLoadWork?.classList.remove('instructor-hidden');
    this.els.btnTempSave?.classList.remove('instructor-hidden');
    this.els.btnSubmit?.classList.remove('instructor-hidden');

    if (this.els.btnInstructor) {
      this.els.btnInstructor.textContent = '관리모드';
      this.els.btnInstructor.classList.remove('active');
    }

    if (this.savedStudentWorkspace) {
      const snap = this.savedStudentWorkspace;
      const state = window.appState;
      state.student = { ...snap.student };
      state.image = { ...snap.image };
      state.calibration = JSON.parse(JSON.stringify(snap.calibration));
      state.tracings = JSON.parse(JSON.stringify(snap.tracings));
      state.landmarks = JSON.parse(JSON.stringify(snap.landmarks));
      state.analysis = JSON.parse(JSON.stringify(snap.analysis));

      this.canvasCtrl.setSourceImage(state.image.element || null);

      if (this.els.emptyStateEl) {
        this.els.emptyStateEl.classList.toggle('hidden', Boolean(state.image.element));
      }

      if (typeof this.hooks.setStep === 'function') {
        this.hooks.setStep(snap.currentStep || 1);
      } else {
        state.currentStep = snap.currentStep || 1;
      }

      if (typeof this.hooks.onStateRestored === 'function') {
        this.hooks.onStateRestored();
      }
    }

    this.canvasCtrl.resize();
    if (window.appState.image.element) {
      this.canvasCtrl.fitToScreen();
    }
    window.updateAppHud?.();
    this.showToast('학생 모드로 복귀했습니다.', 'info', 2200);
  }

  // =========================================================
  // 4. 관리모드 및 제출 모달 이벤트 바인딩
  // =========================================================
  bindEvents() {
    this.els.btnInstructor?.addEventListener('click', () => {
      this.toggleInstructorMode();
    });

    // 제출 완료 모달 닫기
    this.els.btnCloseSubmissionModal?.addEventListener('click', () => {
      this.closeSubmissionModal();
    });
    this.els.btnCloseSubmissionModalX?.addEventListener('click', () => {
      this.closeSubmissionModal();
    });
    this.els.submissionModal?.addEventListener('click', (e) => {
      if (e.target === this.els.submissionModal) {
        this.closeSubmissionModal();
      }
    });

    // 학생 파일 일괄 선택
    this.els.dropzone?.addEventListener('click', () => {
      this.els.fileInputStudents?.click();
    });

    this.els.fileInputStudents?.addEventListener('change', (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length) this.handleStudentFiles(files);
      e.target.value = '';
    });

    // 드래그 앤 드롭
    this.els.dropzone?.addEventListener('dragover', (e) => {
      e.preventDefault();
      this.els.dropzone.classList.add('dragover');
    });

    this.els.dropzone?.addEventListener('dragleave', () => {
      this.els.dropzone.classList.remove('dragover');
    });

    this.els.dropzone?.addEventListener('drop', (e) => {
      e.preventDefault();
      this.els.dropzone.classList.remove('dragover');
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length) this.handleStudentFiles(files);
    });

    // 정답 파일 불러오기
    this.els.btnLoadAnswerKey?.addEventListener('click', () => {
      this.els.fileInputAnswerKey?.click();
    });

    this.els.fileInputAnswerKey?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) this.loadAnswerKeyFile(file);
      e.target.value = '';
    });

    // 현재 작업을 정답 파일로 저장
    this.els.btnSaveAnswerKey?.addEventListener('click', () => {
      this.exportCurrentWorkAsAnswerKey();
    });

    // 트랙 A / B 수동 전환 토글
    this.els.trackSwitchBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const student = this.getActiveStudent();
        if (!student || !this.answerKey) return;
        const targetTrack = btn.dataset.trackOverride === 'B' ? 'B' : 'A';
        student.trackOverride = targetTrack;
        this.renderStudentList();
        this.renderGradingPanel();
        window.updateAppHud?.();
        this.canvasCtrl.requestRender();
      });
    });

    // 트랙 A: 고스트 투명도 & 오차 벡터선
    this.els.sliderGhostOpacity?.addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      this.ghostOpacity = clamp(pct / 100, 0, 1);
      if (this.els.valGhostOpacity) this.els.valGhostOpacity.textContent = `${pct}%`;
      this.canvasCtrl.requestRender();
    });

    this.els.chkErrorVectors?.addEventListener('change', (e) => {
      this.showErrorVectors = e.target.checked;
      this.canvasCtrl.requestRender();
    });

    // 트랙 B: 교정 모드 토글 & 교정 초기화
    this.els.btnCorrectionMode?.addEventListener('click', () => {
      this.correctionMode = !this.correctionMode;
      this.els.btnCorrectionMode.classList.toggle('active', this.correctionMode);
      this.els.btnCorrectionMode.setAttribute('aria-pressed', String(this.correctionMode));
      this.els.btnCorrectionMode.textContent = this.correctionMode
        ? '교정 모드 ON (드래그)'
        : '교정 모드 OFF (Alt+드래그)';
    });

    this.els.btnClearCorrections?.addEventListener('click', () => {
      const student = this.getActiveStudent();
      if (!student) return;
      if (!window.confirm('현재 학생의 교정 고스트 점을 모두 초기화하시겠습니까?')) return;
      student.grading.correctedLandmarks = {};
      this.renderGradingPanel();
      this.canvasCtrl.requestRender();
    });

    // 우측 채점표 탭 전환
    this.els.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.gradingTab;
        this.els.tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
        this.els.tabPanes.forEach((p) => p.classList.toggle('active', p.dataset.gradingPane === target));
      });
    });

    // 점수 및 코멘트 즉시 반영
    this.els.inputScore?.addEventListener('input', (e) => {
      const student = this.getActiveStudent();
      if (!student) return;
      const raw = e.target.value.trim();
      student.grading.score = raw === '' ? null : Number(raw);
      this.renderStudentList();
    });

    this.els.inputComment?.addEventListener('input', (e) => {
      const student = this.getActiveStudent();
      if (!student) return;
      student.grading.comment = e.target.value;
      this.renderStudentList();
    });

    // 결과 내보내기
    this.els.btnExportCsv?.addEventListener('click', () => {
      this.exportGradingCsv();
    });

    this.els.btnExportFeedbackPng?.addEventListener('click', () => {
      this.exportFeedbackPng();
    });

    // 키보드: Escape 모달 닫기, 관리모드 ↑ / ↓ 학생 전환
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.els.submissionModal && !this.els.submissionModal.classList.contains('hidden')) {
        e.preventDefault();
        this.closeSubmissionModal();
        return;
      }

      if (!this.isInstructorMode) return;
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      if (isEditableElement()) return;
      if (this.students.length === 0) return;

      e.preventDefault();
      if (e.key === 'ArrowUp') {
        const nextIdx = Math.max(0, this.activeStudentIdx - 1);
        this.selectStudent(nextIdx);
      } else if (e.key === 'ArrowDown') {
        const nextIdx = Math.min(this.students.length - 1, this.activeStudentIdx + 1);
        this.selectStudent(nextIdx);
      }
    });
  }

  // =========================================================
  // 5. 파일 로드 (학생 일괄 .soxs_edu / 정답 answer_key.json)
  // =========================================================
  async handleStudentFiles(files) {
    let addedCount = 0;
    let errorCount = 0;

    for (const file of files) {
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!data || typeof data !== 'object' || (!data.landmarks && !data.student)) {
          errorCount++;
          continue;
        }

        const record = {
          uid: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          fileName: file.name,
          submittedAt: data.submittedAt || '',
          caseType: data.caseType || (data.customImage?.base64 ? 'custom' : 'common'),
          caseName: data.caseName || file.name.replace(/\.soxs_edu$/i, ''),
          trackOverride: null,
          student: {
            id: String(data.student?.id || '미입력'),
            name: String(data.student?.name || file.name)
          },
          customImage: data.customImage || null,
          calibration: data.calibration || { p1: null, p2: null, realLengthMm: 10, pixelDistance: 0, mmPerPx: null },
          tracings: data.tracings || {},
          landmarks: data.landmarks || {},
          analysis: data.analysis || { activeSet: '기본 종합', sex: 'F', age: 18.5 },
          grading: {
            score: data.grading?.score ?? null,
            comment: data.grading?.comment || '',
            correctedLandmarks: data.grading?.correctedLandmarks ? { ...data.grading.correctedLandmarks } : {}
          }
        };

        this.students.push(record);
        addedCount++;
      } catch (err) {
        console.error(`[GradingController] 파일 파싱 실패 (${file.name}):`, err);
        errorCount++;
      }
    }

    this.students.sort((a, b) => a.student.id.localeCompare(b.student.id, 'ko'));

    this.renderStudentList();
    if (addedCount > 0) {
      if (this.activeStudentIdx < 0) {
        this.selectStudent(0);
      } else {
        this.selectStudent(this.activeStudentIdx);
      }
      this.showToast(`학생 제출 파일 ${addedCount}건을 불러왔습니다.${errorCount ? ` (실패 ${errorCount}건)` : ''}`, 'success');
    } else if (errorCount > 0) {
      this.showToast('유효한 .soxs_edu 파일이 아닙니다.', 'error');
    }
  }

  async loadAnswerKeyFile(file) {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || typeof data !== 'object' || !data.landmarks) {
        this.showToast('유효한 answer_key.json 형식이 아닙니다.', 'error');
        return;
      }

      this.answerKey = {
        fileName: file.name,
        caseName: data.caseName || file.name.replace(/\.json$/i, ''),
        calibration: data.calibration || null,
        tracings: data.tracings || {},
        landmarks: data.landmarks || {},
        customImage: data.customImage || null
      };

      this.answerKeyImage = null;
      if (data.customImage?.base64) {
        this.answerKeyImage = await this._loadBase64Image(data.customImage.base64);
      }

      if (this.els.answerKeyStatus) {
        const lmCnt = Object.keys(this.answerKey.landmarks).length;
        this.els.answerKeyStatus.textContent = `정답 로드됨: ${file.name} (${lmCnt}점)`;
        this.els.answerKeyStatus.classList.add('loaded');
      }

      this.renderStudentList();
      if (this.activeStudentIdx >= 0) {
        await this.selectStudent(this.activeStudentIdx);
      } else {
        this.renderGradingPanel();
        this.canvasCtrl.requestRender();
      }
      this.showToast(`정답 파일(${file.name})을 불러왔습니다.`, 'success');
    } catch (err) {
      console.error('[GradingController] 정답 파일 로드 실패:', err);
      this.showToast('정답 파일을 읽는 중 오류가 발생했습니다.', 'error');
    }
  }

  exportCurrentWorkAsAnswerKey() {
    const src = this.savedStudentWorkspace || window.appState;
    const lmCount = src.landmarks ? Object.keys(src.landmarks).length : 0;

    if (lmCount === 0 && !src.calibration?.mmPerPx) {
      this.showToast('저장할 기준 좌표가 없습니다. 학생 모드에서 먼저 계측점을 지정한 뒤 저장해주세요.', 'warn', 4000);
      return;
    }

    let imagePayload = null;
    if (src.image?.element) {
      const compressed = this.compressImageToBase64(src.image.element, 2000, 0.85);
      imagePayload = {
        fileName: src.image.fileName || '',
        ...compressed
      };
    }

    const answerKeyData = {
      format: 'soxs_edu_answer_key',
      version: '1.0',
      createdAt: new Date().toISOString(),
      caseName: (src.image?.fileName || 'common_case').replace(/\.[^.]+$/, ''),
      calibration: JSON.parse(JSON.stringify(src.calibration || {})),
      tracings: JSON.parse(JSON.stringify(src.tracings || {})),
      landmarks: JSON.parse(JSON.stringify(src.landmarks || {})),
      customImage: imagePayload
    };

    downloadJson(answerKeyData, 'answer_key.json');
    this.showToast('현재 작업이 answer_key.json으로 저장되었습니다.', 'success');
  }

  // =========================================================
  // 6. 학생 전환 및 트랙 A/B 판별 (해상도 일치 + 수동 오버라이드 지원)
  // =========================================================
  getActiveStudent() {
    if (this.activeStudentIdx < 0 || this.activeStudentIdx >= this.students.length) return null;
    return this.students[this.activeStudentIdx];
  }

  getTrackForStudent(student) {
    if (!student) return 'NONE';
    if (!this.answerKey) return 'B';

    // 교수가 수동으로 트랙을 전환한 경우 우선 적용
    if (student.trackOverride === 'A' || student.trackOverride === 'B') {
      return student.trackOverride;
    }

    // 1) 공통 과제 표시
    if (student.caseType === 'common') {
      return 'A';
    }

    // 2) 정답 키에 이미지가 미포함이거나, 학생 이미지와 정답 키 이미지의 원본 해상도가 일치하면 트랙 A
    const keyW = Number(this.answerKey.customImage?.originalWidth || this.answerKey.customImage?.width || 0);
    const keyH = Number(this.answerKey.customImage?.originalHeight || this.answerKey.customImage?.height || 0);
    if (keyW <= 0 || keyH <= 0) {
      return 'A';
    }

    const stuW = Number(student.customImage?.originalWidth || student.customImage?.width || 0);
    const stuH = Number(student.customImage?.originalHeight || student.customImage?.height || 0);
    if (stuW > 0 && stuH > 0 && stuW === keyW && stuH === keyH) {
      return 'A';
    }

    return 'B';
  }

  async selectStudent(index) {
    if (index < 0 || index >= this.students.length) return;
    this.activeStudentIdx = index;
    const student = this.students[index];
    const track = this.getTrackForStudent(student);

    window.appState.calibration = JSON.parse(JSON.stringify(student.calibration));
    window.appState.tracings = JSON.parse(JSON.stringify(student.tracings));
    window.appState.landmarks = JSON.parse(JSON.stringify(student.landmarks));

    if (student.customImage?.base64) {
      let imgEl = this.imageCache.get(student.uid);
      if (!imgEl) {
        try {
          imgEl = await this._loadBase64Image(student.customImage.base64);
          this.imageCache.set(student.uid, imgEl);
        } catch (err) {
          console.error('[GradingController] 학생 이미지 디코딩 실패:', err);
        }
      }
      if (imgEl) {
        window.appState.image = {
          element: imgEl,
          width: student.customImage.originalWidth || imgEl.naturalWidth,
          height: student.customImage.originalHeight || imgEl.naturalHeight,
          fileName: student.customImage.fileName || student.caseName,
          objectUrl: null,
          isSample: false
        };
      }
    } else if (track === 'A' && this.answerKeyImage) {
      window.appState.image = {
        element: this.answerKeyImage,
        width: this.answerKey.customImage?.originalWidth || this.answerKeyImage.naturalWidth,
        height: this.answerKey.customImage?.originalHeight || this.answerKeyImage.naturalHeight,
        fileName: this.answerKey.customImage?.fileName || this.answerKey.caseName,
        objectUrl: null,
        isSample: true
      };
    } else if (this.savedStudentWorkspace?.image?.element) {
      window.appState.image = { ...this.savedStudentWorkspace.image };
    }

    this.canvasCtrl.setSourceImage(window.appState.image.element || null);

    if (this.els.emptyStateEl) {
      this.els.emptyStateEl.classList.toggle('hidden', Boolean(window.appState.image.element));
    }

    this.renderStudentList();
    this.renderGradingPanel();
    window.updateAppHud?.();
    if (window.appState.image.element) {
      this.canvasCtrl.fitToScreen();
    } else {
      this.canvasCtrl.requestRender();
    }

    const activeRow = this.els.studentListEl?.querySelector('.grading-student-item.active');
    activeRow?.scrollIntoView({ block: 'nearest' });
  }

  // =========================================================
  // 7. 오차 계산 엔진 (measurementCtrl 공용 좌표맵·파생 랜드마크 사용)
  // =========================================================
  _buildNormalizedCoordMap(rawLandmarks) {
    return this.measurementCtrl.buildCoordMapFromRaw(rawLandmarks);
  }

  computeStudentErrors(student) {
    const track = this.getTrackForStudent(student);
    const stuCoords = this._buildNormalizedCoordMap(student.landmarks);
    const stuMmPerPx = student.calibration?.mmPerPx ?? null;

    if (track !== 'A' || !this.answerKey) {
      const measRows = this._computeMeasurementComparison(stuCoords, stuMmPerPx, null, null, student.analysis);
      return {
        track,
        calErrorPct: null,
        lmErrors: [],
        meanLmErrorMm: null,
        unitLabel: 'mm',
        measRows
      };
    }

    const keyCoords = this._buildNormalizedCoordMap(this.answerKey.landmarks);
    const keyMmPerPx = this.answerKey.calibration?.mmPerPx ?? null;
    const refMmPerPx = keyMmPerPx || stuMmPerPx;

    let calErrorPct = null;
    if (keyMmPerPx && keyMmPerPx > 0 && stuMmPerPx && stuMmPerPx > 0) {
      calErrorPct = ((stuMmPerPx - keyMmPerPx) / keyMmPerPx) * 100.0;
    }

    const defs = window.appState.curriculum?.landmarks || [];
    const defMap = new Map(defs.map((d) => [d.id, d]));
    const lmIds = Array.from(new Set([...Object.keys(keyCoords), ...Object.keys(stuCoords)])).filter(
      (id) => !['St', 'ADP', 'PDP', 'CC'].includes(id)
    );

    const lmErrors = [];
    let sumMm = 0;
    let validMmCount = 0;

    for (const id of lmIds) {
      const kPt = keyCoords[id] || null;
      const sPt = stuCoords[id] || null;
      let distPx = null;
      let distMm = null;
      let status = 'missing';

      if (kPt && sPt) {
        distPx = Math.hypot(sPt[0] - kPt[0], sPt[1] - kPt[1]);
        if (refMmPerPx && refMmPerPx > 0) {
          distMm = distPx * refMmPerPx;
          sumMm += distMm;
          validMmCount++;
          status = this._classifyError(distMm, DEFAULT_TOLERANCE_MM);
        } else {
          status = 'unknown';
        }
      }

      lmErrors.push({
        id,
        name: defMap.get(id)?.name_ko || id,
        stuPt: sPt,
        keyPt: kPt,
        distPx,
        distMm,
        status
      });
    }

    lmErrors.sort((a, b) => {
      if (a.distMm === null && b.distMm === null) return a.id.localeCompare(b.id);
      if (a.distMm === null) return 1;
      if (b.distMm === null) return -1;
      return b.distMm - a.distMm;
    });

    const meanLmErrorMm = validMmCount > 0 ? sumMm / validMmCount : null;
    const measRows = this._computeMeasurementComparison(stuCoords, stuMmPerPx, keyCoords, keyMmPerPx, student.analysis);

    return {
      track: 'A',
      calErrorPct,
      lmErrors,
      meanLmErrorMm,
      unitLabel: refMmPerPx ? 'mm' : 'px',
      measRows
    };
  }

  _computeMeasurementComparison(stuCoords, stuMmPerPx, keyCoords, keyMmPerPx, analysisInfo) {
    const sets = window.appState.curriculum?.measurementSets || {};
    const stdIds = sets['기본 종합'] || CSV_KEY_MEASUREMENTS;
    const sex = analysisInfo?.sex || 'F';
    const age = analysisInfo?.age || 18.5;

    const rows = [];
    for (const stdId of stdIds) {
      const norm = this.measurementCtrl.getNorm(stdId, sex, age);
      const stuVal = this.measurementCtrl.calculate(stdId, stuCoords, stuMmPerPx, age, norm.scale);
      const keyVal = keyCoords
        ? this.measurementCtrl.calculate(stdId, keyCoords, keyMmPerPx, age, norm.scale)
        : null;

      let diff = null;
      let status = 'none';
      if (stuVal !== null && keyVal !== null) {
        diff = stuVal - keyVal;
        const tol = norm.unit === 'mm' ? DEFAULT_TOLERANCE_MM : (norm.unit === '°' ? DEFAULT_TOLERANCE_DEG : 2.0);
        status = this._classifyError(Math.abs(diff), tol);
      }

      rows.push({
        std_id: stdId,
        name: norm.display_name,
        unit: norm.unit,
        stuVal,
        keyVal,
        diff,
        status
      });
    }
    return rows;
  }

  _classifyError(absErr, tolerance) {
    if (absErr === null || !Number.isFinite(absErr)) return 'missing';
    if (absErr <= tolerance) return 'pass';
    if (absErr <= tolerance * 2.0) return 'warn';
    return 'fail';
  }

  // =========================================================
  // 8. 좌측 학생 명단 & 우측 채점 패널 렌더링
  // =========================================================
  renderStudentList() {
    const listEl = this.els.studentListEl;
    if (!listEl) return;

    if (this.els.studentCountBadge) {
      this.els.studentCountBadge.textContent = `${this.students.length}명`;
    }

    listEl.innerHTML = '';
    if (this.students.length === 0) {
      listEl.innerHTML = '<div class="grading-empty-hint">학생 .soxs_edu 파일을 드래그하거나 위 버튼을 눌러 불러오세요.</div>';
      return;
    }

    this.students.forEach((stu, idx) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'grading-student-item' + (idx === this.activeStudentIdx ? ' active' : '');

      const track = this.getTrackForStudent(stu);
      const scoreText = stu.grading.score !== null && stu.grading.score !== ''
        ? `${stu.grading.score}점`
        : '미채점';
      const hasScore = stu.grading.score !== null && stu.grading.score !== '';

      item.innerHTML = `
        <div class="grading-stu-top">
          <span class="grading-stu-name">${escapeHtml(stu.student.id)} ${escapeHtml(stu.student.name)}</span>
          <span class="grading-score-pill ${hasScore ? 'scored' : ''}">${escapeHtml(scoreText)}</span>
        </div>
        <div class="grading-stu-sub">
          <span class="grading-track-tag track-${track.toLowerCase()}">${track === 'A' ? '트랙 A · 자동' : '트랙 B · 교정'}</span>
          <span class="grading-stu-case">${escapeHtml(stu.caseName)}</span>
        </div>
      `;

      item.addEventListener('click', () => {
        this.selectStudent(idx);
      });

      listEl.appendChild(item);
    });
  }

  renderGradingPanel() {
    const student = this.getActiveStudent();
    if (!student) {
      if (this.els.activeStudentHeader) this.els.activeStudentHeader.textContent = '학생을 선택하세요';
      if (this.els.trackBadge) {
        this.els.trackBadge.textContent = '대기';
        this.els.trackBadge.className = 'status-badge status-pending';
      }
      this.els.trackSwitchWrap?.classList.add('hidden');
      this.els.trackAControls?.classList.add('hidden');
      this.els.trackBControls?.classList.add('hidden');
      if (this.els.lmErrorTableBody) {
        this.els.lmErrorTableBody.innerHTML = '<tr><td colspan="3" class="meas-empty-cell">학생 파일을 불러와 선택하세요.</td></tr>';
      }
      if (this.els.measErrorTableBody) {
        this.els.measErrorTableBody.innerHTML = '<tr><td colspan="4" class="meas-empty-cell">학생 파일을 불러와 선택하세요.</td></tr>';
      }
      if (this.els.inputScore) {
        this.els.inputScore.value = '';
        this.els.inputScore.disabled = true;
      }
      if (this.els.inputComment) {
        this.els.inputComment.value = '';
        this.els.inputComment.disabled = true;
      }
      return;
    }

    const evalRes = this.computeStudentErrors(student);
    const isTrackA = evalRes.track === 'A';

    if (this.els.activeStudentHeader) {
      this.els.activeStudentHeader.textContent = `${student.student.id} ${student.student.name} (${student.caseName})`;
    }
    if (this.els.trackBadge) {
      this.els.trackBadge.textContent = isTrackA ? '트랙 A · 자동 비교' : '트랙 B · 직접 교정';
      this.els.trackBadge.className = `status-badge ${isTrackA ? 'status-ok' : 'status-warn'}`;
    }

    // 정답 키가 로드된 경우 트랙 A/B 수동 전환 토글 노출
    if (this.els.trackSwitchWrap) {
      this.els.trackSwitchWrap.classList.toggle('hidden', !this.answerKey);
      this.els.trackSwitchBtns.forEach((btn) => {
        const isSelected = btn.dataset.trackOverride === evalRes.track;
        btn.classList.toggle('active', isSelected);
        btn.setAttribute('aria-pressed', String(isSelected));
      });
    }

    this.els.trackAControls?.classList.toggle('hidden', !isTrackA);
    this.els.trackBControls?.classList.toggle('hidden', isTrackA);

    if (isTrackA) {
      if (this.els.calErrorValue) {
        if (evalRes.calErrorPct === null) {
          this.els.calErrorValue.textContent = '미완료';
          this.els.calErrorValue.className = 'mono-val err-missing';
        } else {
          const absP = Math.abs(evalRes.calErrorPct);
          const sev = absP <= 2.0 ? 'err-pass' : (absP <= 5.0 ? 'err-warn' : 'err-fail');
          this.els.calErrorValue.textContent = `${fmtSigned(evalRes.calErrorPct, 2)}%`;
          this.els.calErrorValue.className = `mono-val ${sev}`;
        }
      }
      if (this.els.lmMeanErrorValue) {
        if (evalRes.meanLmErrorMm === null) {
          this.els.lmMeanErrorValue.textContent = '-';
          this.els.lmMeanErrorValue.className = 'mono-val';
        } else {
          const sev = `err-${this._classifyError(evalRes.meanLmErrorMm, DEFAULT_TOLERANCE_MM)}`;
          this.els.lmMeanErrorValue.textContent = `${fmt(evalRes.meanLmErrorMm, 2)} mm`;
          this.els.lmMeanErrorValue.className = `mono-val ${sev}`;
        }
      }
    } else {
      const corrCount = Object.keys(student.grading.correctedLandmarks || {}).length;
      if (this.els.correctionCountText) {
        this.els.correctionCountText.textContent = `교정된 점: ${corrCount}개`;
      }
    }

    this.renderLandmarkTable(student, evalRes);
    this.renderMeasurementTable(evalRes);

    if (this.els.inputScore) {
      this.els.inputScore.disabled = false;
      this.els.inputScore.value = student.grading.score ?? '';
    }
    if (this.els.inputComment) {
      this.els.inputComment.disabled = false;
      this.els.inputComment.value = student.grading.comment || '';
    }
  }

  renderLandmarkTable(student, evalRes) {
    const tbody = this.els.lmErrorTableBody;
    if (!tbody) return;
    tbody.innerHTML = '';

    if (evalRes.track === 'A') {
      if (evalRes.lmErrors.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" class="meas-empty-cell">비교할 랜드마크가 없습니다.</td></tr>';
        return;
      }
      for (const row of evalRes.lmErrors) {
        const tr = document.createElement('tr');
        tr.className = `grading-err-row err-${row.status}`;
        const errStr = row.distMm !== null
          ? `${fmt(row.distMm, 2)} mm`
          : (row.distPx !== null ? `${fmt(row.distPx, 1)} px` : '미지정');
        const badgeLabel = row.status === 'pass' ? '통과' : (row.status === 'warn' ? '주의' : (row.status === 'fail' ? '초과' : '-'));

        tr.innerHTML = `
          <td class="meas-col-name" title="${escapeHtml(row.name)}">${escapeHtml(row.id)}</td>
          <td class="meas-col-val mono-val">${errStr}</td>
          <td class="meas-col-unit"><span class="err-pill err-${row.status}">${badgeLabel}</span></td>
        `;
        tbody.appendChild(tr);
      }
    } else {
      const corrected = student.grading.correctedLandmarks || {};
      const keys = Object.keys(corrected);
      if (keys.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" class="meas-empty-cell">Alt+드래그 또는 교정 모드로 학생 랜드마크를 끌어 교정하세요.</td></tr>';
        return;
      }
      const stuCoords = this._buildNormalizedCoordMap(student.landmarks);
      const mmPerPx = student.calibration?.mmPerPx ?? null;

      for (const lmId of keys) {
        const cPt = corrected[lmId];
        const oPt = stuCoords[lmId];
        let deltaStr = '-';
        if (oPt && cPt) {
          const dPx = Math.hypot(cPt.x - oPt[0], cPt.y - oPt[1]);
          deltaStr = mmPerPx ? `${fmt(dPx * mmPerPx, 2)} mm` : `${fmt(dPx, 1)} px`;
        }
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="meas-col-name">${escapeHtml(lmId)}</td>
          <td class="meas-col-val mono-val err-fail">${deltaStr}</td>
          <td class="meas-col-unit"><button type="button" class="btn-del-corr" data-lm-id="${escapeHtml(lmId)}">취소</button></td>
        `;
        tr.querySelector('.btn-del-corr')?.addEventListener('click', () => {
          delete student.grading.correctedLandmarks[lmId];
          this.renderGradingPanel();
          this.canvasCtrl.requestRender();
        });
        tbody.appendChild(tr);
      }
    }
  }

  renderMeasurementTable(evalRes) {
    const tbody = this.els.measErrorTableBody;
    if (!tbody) return;
    tbody.innerHTML = '';

    for (const row of evalRes.measRows) {
      const tr = document.createElement('tr');
      tr.className = `grading-err-row err-${row.status}`;
      const stuStr = this.measurementCtrl.formatValue(row.stuVal, row.unit);
      const keyStr = evalRes.track === 'A' ? this.measurementCtrl.formatValue(row.keyVal, row.unit) : '-';
      const diffStr = row.diff !== null
        ? fmtSigned(row.diff, row.unit === 'ratio' ? 2 : 1)
        : '-';

      tr.innerHTML = `
        <td class="meas-col-name" title="${escapeHtml(row.name)}">${escapeHtml(row.name)}</td>
        <td class="meas-col-val mono-val">${stuStr}</td>
        <td class="meas-col-norm mono-val">${keyStr}</td>
        <td class="meas-col-z mono-val">${diffStr}</td>
      `;
      tbody.appendChild(tr);
    }
  }

  // =========================================================
  // 9. 트랙 B: 캔버스 Alt+드래그 / 교정 모드 드래그 인터랙션
  // =========================================================
  bindCanvasCorrectionEvents() {
    const canvas = this.canvasCtrl.canvas;

    canvas.addEventListener('mousedown', (e) => {
      if (!this.isInstructorMode) return;
      if (e.button !== 0 || this.canvasCtrl.isSpaceDown) return;

      const student = this.getActiveStudent();
      if (!student) return;
      if (this.getTrackForStudent(student) !== 'B') return;
      if (!e.altKey && !this.correctionMode) return;

      const pos = this.canvasCtrl.getCanvasMousePos(e);
      const hitId = this._hitTestStudentLandmark(student, pos.x, pos.y, 14);
      if (!hitId) return;

      e.preventDefault();
      e.stopPropagation();
      this.isDraggingCorrection = true;
      this.dragTargetLmId = hitId;

      const imgPt = this.canvasCtrl.screenToImage(pos.x, pos.y);
      student.grading.correctedLandmarks[hitId] = { x: imgPt.x, y: imgPt.y };
      this.canvasCtrl.requestRender();
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isDraggingCorrection || !this.dragTargetLmId) return;
      const student = this.getActiveStudent();
      if (!student) return;

      const pos = this.canvasCtrl.getCanvasMousePos(e);
      const imgPt = this.canvasCtrl.screenToImage(pos.x, pos.y);
      student.grading.correctedLandmarks[this.dragTargetLmId] = { x: imgPt.x, y: imgPt.y };
      this.canvasCtrl.requestRender();
    });

    window.addEventListener('mouseup', () => {
      if (!this.isDraggingCorrection) return;
      this.isDraggingCorrection = false;
      this.dragTargetLmId = null;
      this.renderGradingPanel();
      this.canvasCtrl.requestRender();
    });
  }

  _hitTestStudentLandmark(student, screenX, screenY, radiusPx = 14) {
    const corrected = student.grading.correctedLandmarks || {};
    let bestId = null;
    let bestDist = radiusPx;

    for (const [lmId, pt] of Object.entries(corrected)) {
      const sp = this.canvasCtrl.imageToScreen(pt.x, pt.y);
      const d = Math.hypot(sp.x - screenX, sp.y - screenY);
      if (d <= bestDist) {
        bestDist = d;
        bestId = lmId;
      }
    }
    if (bestId) return bestId;

    const stuCoords = this._buildNormalizedCoordMap(student.landmarks);
    for (const [lmId, pt] of Object.entries(stuCoords)) {
      if (['St', 'ADP', 'PDP', 'CC'].includes(lmId)) continue;
      const sp = this.canvasCtrl.imageToScreen(pt[0], pt[1]);
      const d = Math.hypot(sp.x - screenX, sp.y - screenY);
      if (d <= bestDist) {
        bestDist = d;
        bestId = lmId;
      }
    }
    return bestId;
  }

  // =========================================================
  // 10. 캔버스 오버레이 렌더링 (고스팅 / 오차 벡터 / 교정 화살표)
  // =========================================================
  drawOverlay(ctx) {
    if (!this.isInstructorMode) return;
    const student = this.getActiveStudent();
    if (!student) return;

    const track = this.getTrackForStudent(student);
    const stuCoords = this._buildNormalizedCoordMap(student.landmarks);

    if (track === 'A' && this.answerKey) {
      this._drawTrackAGhost(ctx, student, stuCoords);
    } else {
      this._drawTrackBCorrections(ctx, student, stuCoords);
    }
  }

  _drawGhostLabelPill(ctx, x, y, text, borderColor, textColor) {
    if (!text) return;
    ctx.save();
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const padX = 5;
    const boxH = 18;
    const boxW = ctx.measureText(text).width + padX * 2;
    const bx = x;
    const by = y - boxH / 2;

    ctx.fillStyle = 'rgba(15, 18, 22, 0.90)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;

    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1, 3);
    } else {
      ctx.rect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + padX, by + boxH / 2 + 0.5);
    ctx.restore();
  }

  _drawTrackAGhost(ctx, student, stuCoords) {
    const keyCoords = this._buildNormalizedCoordMap(this.answerKey.landmarks);
    const refMmPerPx = this.answerKey.calibration?.mmPerPx || student.calibration?.mmPerPx || null;

    ctx.save();
    ctx.globalAlpha = this.ghostOpacity;

    const ghostLines = this._extractPolylinesFromTracings(this.answerKey.tracings);
    if (ghostLines.length > 0) {
      ctx.setLineDash([6, 4]);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      for (const poly of ghostLines) {
        ctx.beginPath();
        poly.forEach((pt, i) => {
          const sp = this.canvasCtrl.imageToScreen(pt.x, pt.y);
          if (i === 0) ctx.moveTo(sp.x, sp.y);
          else ctx.lineTo(sp.x, sp.y);
        });

        // 밝은/반전 영상 시인성 확보용 어두운 외곽선(Casing)
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
        ctx.lineWidth = 4.0;
        ctx.stroke();

        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    for (const [lmId, pt] of Object.entries(keyCoords)) {
      if (['St', 'ADP', 'PDP', 'CC'].includes(lmId)) continue;
      const sp = this.canvasCtrl.imageToScreen(pt[0], pt[1]);

      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#10B981';
      ctx.fill();
      ctx.strokeStyle = '#ECFDF5';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      this._drawGhostLabelPill(ctx, sp.x + 7, sp.y - 11, lmId, '#10B981', '#6EE7B7');
    }

    ctx.restore();

    if (this.showErrorVectors) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const [lmId, kPt] of Object.entries(keyCoords)) {
        if (['St', 'ADP', 'PDP', 'CC'].includes(lmId)) continue;
        const sPt = stuCoords[lmId];
        if (!sPt) continue;

        const dPx = Math.hypot(sPt[0] - kPt[0], sPt[1] - kPt[1]);
        const dMm = refMmPerPx ? dPx * refMmPerPx : null;
        const status = dMm !== null ? this._classifyError(dMm, DEFAULT_TOLERANCE_MM) : 'warn';

        const color = status === 'pass' ? '#10B981' : (status === 'warn' ? '#F59E0B' : '#EF4444');
        const ss = this.canvasCtrl.imageToScreen(sPt[0], sPt[1]);
        const sk = this.canvasCtrl.imageToScreen(kPt[0], kPt[1]);

        ctx.beginPath();
        ctx.moveTo(ss.x, ss.y);
        ctx.lineTo(sk.x, sk.y);

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
        ctx.lineWidth = 3.6;
        ctx.stroke();

        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawTrackBCorrections(ctx, student, stuCoords) {
    const corrected = student.grading.correctedLandmarks || {};
    const keys = Object.keys(corrected);
    if (keys.length === 0) return;

    ctx.save();
    for (const lmId of keys) {
      const cPt = corrected[lmId];
      const oPt = stuCoords[lmId];
      const sc = this.canvasCtrl.imageToScreen(cPt.x, cPt.y);

      if (oPt) {
        const so = this.canvasCtrl.imageToScreen(oPt[0], oPt[1]);
        this._drawArrow(ctx, so.x, so.y, sc.x, sc.y, '#EF4444', 2.0);
      }

      ctx.beginPath();
      ctx.arc(sc.x, sc.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#EF4444';
      ctx.fill();
      ctx.strokeStyle = '#E4E4E4';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      this._drawGhostLabelPill(ctx, sc.x + 8, sc.y - 12, `${lmId}'`, '#EF4444', '#FCA5A5');
    }
    ctx.restore();
  }

  _drawArrow(ctx, x1, y1, x2, y2, color, width = 2) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 2) return;

    const headLen = Math.min(10, len * 0.45);
    ctx.save();
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.lineWidth = width + 2;
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // =========================================================
  // 11. 결과 일괄 내보내기 (CSV / 피드백 PNG)
  // =========================================================
  exportGradingCsv() {
    if (this.students.length === 0) {
      this.showToast('내보낼 학생 데이터가 없습니다.', 'warn');
      return;
    }

    const measHeaders = CSV_KEY_MEASUREMENTS.map((id) => {
      const meta = this.measurementCtrl.measurementMap.get(id);
      return meta ? `${meta.display_name}(${meta.unit})` : id;
    });

    const headers = [
      '번호',
      '이름',
      '제출시각',
      '케이스유형',
      '캘리브레이션오차(%)',
      '평균랜드마크오차(mm)',
      ...measHeaders,
      '점수',
      '관리자코멘트'
    ];

    const lines = [headers.map((h) => csvEscape(h)).join(',')];

    for (const stu of this.students) {
      const evalRes = this.computeStudentErrors(stu);
      const stuCoords = this._buildNormalizedCoordMap(stu.landmarks);
      const stuMmPerPx = stu.calibration?.mmPerPx ?? null;
      const age = stu.analysis?.age || 18.5;
      const sex = stu.analysis?.sex || 'F';

      const measVals = CSV_KEY_MEASUREMENTS.map((stdId) => {
        const norm = this.measurementCtrl.getNorm(stdId, sex, age);
        const val = this.measurementCtrl.calculate(stdId, stuCoords, stuMmPerPx, age, norm.scale);
        return val !== null && Number.isFinite(val) ? val.toFixed(1) : '';
      });

      const calErrStr = evalRes.calErrorPct !== null ? evalRes.calErrorPct.toFixed(2) : '';
      const meanLmStr = evalRes.meanLmErrorMm !== null ? evalRes.meanLmErrorMm.toFixed(2) : '';
      const caseLabel = evalRes.track === 'A' ? '공통과제(트랙A)' : '자체업로드(트랙B)';

      const row = [
        stu.student.id,
        stu.student.name,
        stu.submittedAt ? new Date(stu.submittedAt).toLocaleString('ko-KR') : '',
        caseLabel,
        calErrStr,
        meanLmStr,
        ...measVals,
        stu.grading.score ?? '',
        stu.grading.comment || ''
      ];

      lines.push(row.map((v) => csvEscape(v)).join(','));
    }

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const dateStr = formatYYYYMMDD(new Date());
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `soxs_edu_grading_${dateStr}.csv`);
    this.showToast(`전체 채점표(${this.students.length}명) CSV가 저장되었습니다.`, 'success');
  }

  exportFeedbackPng() {
    const student = this.getActiveStudent();
    if (!student || !window.appState.image.element) {
      this.showToast('저장할 학생 영상이 없습니다.', 'error');
      return;
    }

    this.canvasCtrl.render();

    const evalRes = this.computeStudentErrors(student);
    const scoreStr = student.grading.score !== null ? `${student.grading.score}점` : '미채점';
    const errSummary = evalRes.track === 'A'
      ? `캘리브레이션 오차: ${evalRes.calErrorPct !== null ? `${fmt(evalRes.calErrorPct, 1)}%` : '-'} | 평균 오차: ${evalRes.meanLmErrorMm !== null ? `${fmt(evalRes.meanLmErrorMm, 2)}mm` : '-'}`
      : `교정된 점: ${Object.keys(student.grading.correctedLandmarks || {}).length}개`;

    const commentLine = (student.grading.comment || '').replace(/\s+/g, ' ').slice(0, 90);
    const safeId = sanitizeFilenamePart(student.student.id || 'student', 'student');
    const safeName = sanitizeFilenamePart(student.student.name || 'noname', 'noname');
    const fileName = `${safeId}_${safeName}_피드백.png`;

    exportCanvasWithHeaderPng(this.canvasCtrl.canvas, {
      dpr: this.canvasCtrl.dpr || 1,
      headerHeight: 54,
      lines: [
        {
          text: `[피드백] ${student.student.id} ${student.student.name} | 점수: ${scoreStr} | ${errSummary}`,
          color: '#E4E4E4',
          fontSize: 12.5,
          fontWeight: 600
        },
        {
          text: commentLine ? `코멘트: ${commentLine}` : '코멘트: -',
          color: '#A0A0A0',
          fontSize: 11.5,
          fontWeight: 400
        }
      ],
      filename: fileName
    });

    this.showToast(`교정 화면(${fileName})이 저장되었습니다.`, 'success');
  }

  // =========================================================
  // 12. 내부 헬퍼
  // =========================================================
  _extractPolylinesFromTracings(tracingsObj) {
    const result = [];
    const skipKeys = new Set(['selectedPoint', 'activeId', 'activeStructureId', 'hoverPoint', 'mode', 'history']);

    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        if (node.length >= 2) {
          const pts = node.map((item) => normalizePoint(item));
          if (pts.every(Boolean)) {
            result.push(pts);
            return;
          }
        }
        for (const item of node) walk(item);
        return;
      }
      for (const [k, v] of Object.entries(node)) {
        if (skipKeys.has(k)) continue;
        walk(v);
      }
    };

    walk(tracingsObj);
    return result;
  }

  _loadBase64Image(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = dataUrl;
    });
  }
}