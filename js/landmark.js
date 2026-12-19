// js/landmark.js
import { clamp, fmt, isEditableElement } from './utils.js?v=6';

const LANDMARK_GROUPS = [
  {
    key: 'set_1_cranial',
    badge: '필수',
    title: 'Set 1 · 두개저·안와·외이도',
    isOptional: false,
    defaultExpanded: true
  },
  {
    key: 'set_2_maxilla',
    badge: '필수',
    title: 'Set 2 · 상악골',
    isOptional: false,
    defaultExpanded: false
  },
  {
    key: 'set_3_mandible',
    badge: '필수',
    title: 'Set 3 · 하악골',
    isOptional: false,
    defaultExpanded: false
  },
  {
    key: 'set_4_dental',
    badge: '필수',
    title: 'Set 4 · 치아',
    isOptional: false,
    defaultExpanded: false
  },
  {
    key: 'set_5_soft',
    badge: '선택',
    title: 'Set 5 · 연조직',
    isOptional: true,
    defaultExpanded: false
  }
];

const VALID_GROUP_KEYS = new Set(LANDMARK_GROUPS.map((g) => g.key));

function createDefaultExpandedGroups() {
  return {
    set_1_cranial: true,
    set_2_maxilla: false,
    set_3_mandible: false,
    set_4_dental: false,
    set_5_soft: false
  };
}

export class LandmarkController {
  constructor(canvasCtrl, options = {}) {
    this.canvasCtrl = canvasCtrl;
    this.goToStep = typeof options.goToStep === 'function' ? options.goToStep : null;

    this.landmarkDefs = [];
    this.selectedId = null;
    this.hoveredId = null;
    this.draggingId = null;
    this.hitRadiusPx = 10;
    this.requiredCompletedNotified = false;

    this.expandedGroups = createDefaultExpandedGroups();

    this.dom = {
      statusBadge: document.getElementById('landmark-status-badge'),
      optionalBadge: document.getElementById('landmark-optional-badge'),
      completeBanner: document.getElementById('landmark-complete-banner'),
      listContainer: document.getElementById('landmark-checklist'),
      defId: document.getElementById('landmark-def-id'),
      defNameKo: document.getElementById('landmark-def-name-ko'),
      defNameEn: document.getElementById('landmark-def-name-en'),
      defTextEn: document.getElementById('landmark-def-text-en'),
      defText: document.getElementById('landmark-def-text'),
      defTip: document.getElementById('landmark-def-tip'),
      defCoord: document.getElementById('landmark-def-coord'),
      btnDelete: document.getElementById('btn-landmark-delete'),
      btnGoStep4: document.getElementById('btn-go-step-4')
    };

    this.bindUIEvents();
    this.bindCanvasEvents();
  }

  setCurriculum(config) {
    this.landmarkDefs = Array.isArray(config?.landmarks) ? config.landmarks : [];
    window.appState.landmarkDefs = this.landmarkDefs;

    if (!window.appState.landmarks || typeof window.appState.landmarks !== 'object') {
      window.appState.landmarks = {};
    }

    const requiredDefs = this.getRequiredDefs();
    if (requiredDefs.length > 0) {
      this.selectedId = requiredDefs[0].id;
    } else if (this.landmarkDefs.length > 0) {
      this.selectedId = this.landmarkDefs[0].id;
    } else {
      this.selectedId = null;
    }

    this.renderChecklist();
    this.updateStatusBadge();
    this.updateDefinitionCard();
    this.syncCompletionBanner(false);
    this.canvasCtrl.requestRender();
  }

  showLoadError(message) {
    if (this.dom.listContainer) {
      this.dom.listContainer.innerHTML = `<div class="landmark-empty-msg">${message}</div>`;
    }
  }

  notifyChanged() {
    if (typeof window.notifyAppDataChanged === 'function') {
      window.notifyAppDataChanged();
    } else if (typeof window.updateAppHud === 'function') {
      window.updateAppHud();
    }
  }

  reset() {
    window.appState.landmarks = {};
    this.hoveredId = null;
    this.draggingId = null;
    this.requiredCompletedNotified = false;
    this.expandedGroups = createDefaultExpandedGroups();

    const requiredDefs = this.getRequiredDefs();
    if (requiredDefs.length > 0) {
      this.selectedId = requiredDefs[0].id;
    } else if (this.landmarkDefs.length > 0) {
      this.selectedId = this.landmarkDefs[0].id;
    }

    this.hideCompletionBanner();
    this.renderChecklist();
    this.updateStatusBadge();
    this.updateDefinitionCard();
    this.canvasCtrl.requestRender();
  }

  onStepChange(stepNumber) {
    if (stepNumber !== 3) {
      this.draggingId = null;
      this.hoveredId = null;
      return;
    }

    this.renderChecklist();
    this.updateStatusBadge();
    this.updateDefinitionCard();
    this.syncCompletionBanner(false);
  }

  getDefGroupKey(def) {
    if (!def) return 'set_1_cranial';

    if (typeof def.group === 'string' && VALID_GROUP_KEYS.has(def.group)) {
      return def.group;
    }

    // 구버전 그룹명 폴백
    if (def.group === 'optional_soft') return 'set_5_soft';
    if (def.group === 'optional_hard') return 'set_3_mandible';
    if (def.group === 'required_pdf') return 'set_1_cranial';

    return def.optional === true ? 'set_5_soft' : 'set_1_cranial';
  }

  isDefOptional(def) {
    if (!def) return false;
    if (def.optional === true) return true;
    return this.getDefGroupKey(def) === 'set_5_soft';
  }

  getDefsByGroup(groupKey) {
    return this.landmarkDefs.filter((item) => this.getDefGroupKey(item) === groupKey);
  }

  getRequiredDefs() {
    const ordered = [];
    for (const group of LANDMARK_GROUPS) {
      if (group.isOptional) continue;
      ordered.push(...this.getDefsByGroup(group.key));
    }
    return ordered;
  }

  getOptionalDefs() {
    return this.landmarkDefs.filter((item) => this.isDefOptional(item));
  }

  getLandmarkDef(id) {
    return this.landmarkDefs.find((item) => item.id === id) || null;
  }

  formatDisplayId(def) {
    if (!def) return '-';
    const pdfId = typeof def.pdf_id === 'string' ? def.pdf_id.trim() : '';
    if (pdfId && pdfId !== def.id) {
      return `${pdfId} (${def.id})`;
    }
    return def.id;
  }

  clampToImage(imgX, imgY) {
    const { width, height } = window.appState.image;
    return {
      x: clamp(imgX, 0, width),
      y: clamp(imgY, 0, height)
    };
  }

  hitTestLandmark(screenX, screenY) {
    const landmarks = window.appState.landmarks || {};
    let closestId = null;
    let closestDist = this.hitRadiusPx;

    for (const [id, pt] of Object.entries(landmarks)) {
      if (!pt) continue;
      const screenPt = this.canvasCtrl.imageToScreen(pt.x, pt.y);
      const dist = Math.hypot(screenX - screenPt.x, screenY - screenPt.y);
      if (dist <= closestDist) {
        closestDist = dist;
        closestId = id;
      }
    }
    return closestId;
  }

  selectLandmark(id, options = {}) {
    if (!id) return;
    this.selectedId = id;

    const def = this.getLandmarkDef(id);
    if (def && options.expandGroup !== false) {
      const groupKey = this.getDefGroupKey(def);
      this.expandedGroups[groupKey] = true;
    }

    this.renderChecklist();
    this.updateDefinitionCard();
    window.updateAppHud?.();
    this.canvasCtrl.requestRender();

    if (options.scrollIntoView && this.dom.listContainer) {
      const activeBtn = this.dom.listContainer.querySelector(
        `.landmark-item-btn[data-landmark-id="${CSS.escape(id)}"]`
      );
      if (activeBtn) {
        activeBtn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }

  findNextIncompleteId(currentId) {
    const currentDef = this.getLandmarkDef(currentId);
    if (!currentDef) return null;

    const isOptional = this.isDefOptional(currentDef);
    const targetList = isOptional
      ? this.getDefsByGroup(this.getDefGroupKey(currentDef))
      : this.getRequiredDefs();

    if (targetList.length === 0) return null;

    const landmarks = window.appState.landmarks || {};
    const currentIdx = targetList.findIndex((item) => item.id === currentId);
    const startIdx = currentIdx >= 0 ? currentIdx + 1 : 0;

    for (let i = startIdx; i < targetList.length; i++) {
      if (!landmarks[targetList[i].id]) {
        return targetList[i].id;
      }
    }
    for (let i = 0; i < Math.min(startIdx, targetList.length); i++) {
      if (!landmarks[targetList[i].id]) {
        return targetList[i].id;
      }
    }
    return null;
  }

  showCompletionBanner(message) {
    if (!this.dom.completeBanner) return;
    this.dom.completeBanner.textContent = message;
    this.dom.completeBanner.classList.remove('hidden');
  }

  hideCompletionBanner() {
    if (!this.dom.completeBanner) return;
    this.dom.completeBanner.classList.add('hidden');
  }

  syncCompletionBanner(triggerNotice = false) {
    const requiredDefs = this.getRequiredDefs();
    const landmarks = window.appState.landmarks || {};
    const total = requiredDefs.length;
    const completed = requiredDefs.filter((item) => Boolean(landmarks[item.id])).length;

    if (total > 0 && completed === total) {
      if (triggerNotice || this.requiredCompletedNotified) {
        this.requiredCompletedNotified = true;
        this.showCompletionBanner(
          `필수 경조직 ${total}개 완료! 연조직은 필요 시 Set 5를 열어 지정하세요.`
        );
      }
    } else {
      this.requiredCompletedNotified = false;
      this.hideCompletionBanner();
    }
  }

  deleteLandmarkById(id) {
    if (!id) return;
    const landmarks = window.appState.landmarks;
    if (!landmarks || !landmarks[id]) return;

    delete landmarks[id];
    this.selectedId = id;
    const def = this.getLandmarkDef(id);
    if (def) {
      this.expandedGroups[this.getDefGroupKey(def)] = true;
    }

    this.renderChecklist();
    this.updateStatusBadge();
    this.updateDefinitionCard();
    this.syncCompletionBanner(false);
    this.notifyChanged();
    this.canvasCtrl.requestRender();
  }

  deleteSelectedLandmark() {
    if (!this.selectedId) return;
    this.deleteLandmarkById(this.selectedId);
  }

  bindUIEvents() {
    this.dom.btnDelete?.addEventListener('click', () => {
      this.deleteSelectedLandmark();
    });

    this.dom.completeBanner?.addEventListener('click', () => {
      this.hideCompletionBanner();
    });

    this.dom.btnGoStep4?.addEventListener('click', () => {
      if (this.goToStep) this.goToStep(4);
    });
  }

  bindCanvasEvents() {
    const canvas = this.canvasCtrl.canvas;

    canvas.addEventListener('mousedown', (e) => {
      if (window.appState.currentStep !== 3) return;
      if (!window.appState.image.element) return;
      if (e.button !== 0 || this.canvasCtrl.isSpaceDown || this.canvasCtrl.isPanning) {
        return;
      }

      const pos = this.canvasCtrl.getCanvasMousePos(e);
      const hitId = this.hitTestLandmark(pos.x, pos.y);

      // Option(Alt) + 좌클릭: 해당 랜드마크 즉시 삭제
      if (e.altKey) {
        if (hitId) {
          e.preventDefault();
          this.deleteLandmarkById(hitId);
        }
        return;
      }

      if (hitId) {
        this.draggingId = hitId;
        this.canvasCtrl.setInteractionCursor('grabbing');
        this.selectLandmark(hitId, { scrollIntoView: true, expandGroup: true });
        return;
      }

      if (!this.selectedId) return;

      const placedId = this.selectedId;
      const placedDef = this.getLandmarkDef(placedId);
      const rawImgPos = this.canvasCtrl.screenToImage(pos.x, pos.y);
      const imgPos = this.clampToImage(rawImgPos.x, rawImgPos.y);

      window.appState.landmarks[placedId] = {
        x: imgPos.x,
        y: imgPos.y
      };

      const nextId = this.findNextIncompleteId(placedId);
      if (nextId) {
        this.selectedId = nextId;
        const nextDef = this.getLandmarkDef(nextId);
        if (nextDef) {
          const nextGroup = this.getDefGroupKey(nextDef);
          this.expandedGroups[nextGroup] = true;
        }
      }

      this.renderChecklist();
      this.updateStatusBadge();
      this.updateDefinitionCard();

      if (!nextId && placedDef && !this.isDefOptional(placedDef)) {
        this.syncCompletionBanner(true);
      } else {
        this.syncCompletionBanner(false);
      }

      this.notifyChanged();
      this.canvasCtrl.requestRender();

      if (nextId && this.dom.listContainer) {
        const nextBtn = this.dom.listContainer.querySelector(
          `.landmark-item-btn[data-landmark-id="${CSS.escape(nextId)}"]`
        );
        if (nextBtn) {
          nextBtn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (window.appState.currentStep !== 3) return;
      if (!window.appState.image.element) return;

      const pos = this.canvasCtrl.getCanvasMousePos(e);

      if (this.draggingId) {
        const rawImgPos = this.canvasCtrl.screenToImage(pos.x, pos.y);
        const imgPos = this.clampToImage(rawImgPos.x, rawImgPos.y);
        window.appState.landmarks[this.draggingId] = {
          x: imgPos.x,
          y: imgPos.y
        };
        this.updateDefinitionCard();
        this.notifyChanged();
        this.canvasCtrl.requestRender();
        return;
      }

      if (this.canvasCtrl.isPanning || this.canvasCtrl.isSpaceDown) return;

      const hitId = this.hitTestLandmark(pos.x, pos.y);
      if (hitId !== this.hoveredId) {
        this.hoveredId = hitId;
        this.canvasCtrl.requestRender();
      }
      this.canvasCtrl.setInteractionCursor(hitId ? (e.altKey ? 'pointer' : 'move') : 'crosshair');
    });

    window.addEventListener('mouseup', () => {
      if (!this.draggingId) return;
      this.draggingId = null;
      this.canvasCtrl.setInteractionCursor(this.hoveredId ? 'move' : 'crosshair');
      this.updateDefinitionCard();
      this.canvasCtrl.requestRender();
    });

    window.addEventListener('keydown', (e) => {
      if (window.appState.currentStep !== 3) return;
      if (!window.appState.image.element) return;
      if (isEditableElement()) return;

      if (!this.selectedId) return;
      const pt = window.appState.landmarks?.[this.selectedId];
      if (!pt) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        this.deleteSelectedLandmark();
        return;
      }

      const step = e.shiftKey ? 5 : 1;
      let dx = 0;
      let dy = 0;

      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      else return;

      e.preventDefault();
      window.appState.landmarks[this.selectedId] = this.clampToImage(pt.x + dx, pt.y + dy);
      this.updateDefinitionCard();
      this.notifyChanged();
      this.canvasCtrl.requestRender();
    });
  }

  updateStatusBadge() {
    const landmarks = window.appState.landmarks || {};

    const requiredDefs = this.getRequiredDefs();
    const reqTotal = requiredDefs.length;
    const reqCompleted = requiredDefs.filter((item) => Boolean(landmarks[item.id])).length;

    if (this.dom.statusBadge) {
      this.dom.statusBadge.textContent = `필수 ${reqCompleted} / ${reqTotal}`;
      const isReqDone = reqTotal > 0 && reqCompleted === reqTotal;
      this.dom.statusBadge.classList.toggle('status-ok', isReqDone);
      this.dom.statusBadge.classList.toggle('status-progress', reqCompleted > 0 && !isReqDone);
      this.dom.statusBadge.classList.toggle('status-pending', reqCompleted === 0);
    }

    const optionalDefs = this.getOptionalDefs();
    const optTotal = optionalDefs.length;
    const optCompleted = optionalDefs.filter((item) => Boolean(landmarks[item.id])).length;

    if (this.dom.optionalBadge) {
      this.dom.optionalBadge.textContent = `선택 ${optCompleted} / ${optTotal}`;
      const isOptDone = optTotal > 0 && optCompleted === optTotal;
      this.dom.optionalBadge.classList.toggle('status-ok', isOptDone);
      this.dom.optionalBadge.classList.toggle('status-progress', optCompleted > 0 && !isOptDone);
      this.dom.optionalBadge.classList.toggle('status-pending', optCompleted === 0);
    }
  }

  renderChecklist() {
    const container = this.dom.listContainer;
    if (!container) return;

    const landmarks = window.appState.landmarks || {};
    container.innerHTML = '';

    for (const group of LANDMARK_GROUPS) {
      const defs = this.getDefsByGroup(group.key);
      const total = defs.length;
      const doneCount = defs.filter((item) => Boolean(landmarks[item.id])).length;
      const isExpanded = Boolean(this.expandedGroups[group.key]);

      const section = document.createElement('div');
      section.className = 'landmark-accordion-section';
      section.dataset.groupKey = group.key;

      const headerBtn = document.createElement('button');
      headerBtn.type = 'button';
      headerBtn.className = 'landmark-accordion-header';
      headerBtn.setAttribute('aria-expanded', String(isExpanded));

      const leftWrap = document.createElement('span');
      leftWrap.className = 'landmark-acc-left';

      const chevron = document.createElement('span');
      chevron.className = 'landmark-acc-chevron';
      chevron.textContent = isExpanded ? '▾' : '▸';

      const tag = document.createElement('span');
      tag.className = `landmark-acc-tag ${group.isOptional ? 'optional' : 'required'}`;
      tag.textContent = group.badge;

      const title = document.createElement('span');
      title.className = 'landmark-acc-title';
      title.textContent = `${group.title} (${total}개)`;

      leftWrap.append(chevron, tag, title);

      const countSpan = document.createElement('span');
      countSpan.className = `landmark-acc-count${total > 0 && doneCount === total ? ' done' : ''}`;
      countSpan.textContent = `${doneCount}/${total}`;

      headerBtn.append(leftWrap, countSpan);
      headerBtn.addEventListener('click', () => {
        this.expandedGroups[group.key] = !this.expandedGroups[group.key];
        this.renderChecklist();
      });

      section.appendChild(headerBtn);

      if (isExpanded) {
        const body = document.createElement('div');
        body.className = 'landmark-accordion-body';

        defs.forEach((def, idx) => {
          const isDone = Boolean(landmarks[def.id]);
          const isActive = def.id === this.selectedId;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'landmark-item-btn';
          btn.dataset.landmarkId = def.id;
          if (isActive) btn.classList.add('active');
          if (isDone) btn.classList.add('done');

          const itemLeft = document.createElement('span');
          itemLeft.className = 'landmark-item-left';

          const check = document.createElement('span');
          check.className = `landmark-check ${isDone ? 'checked' : ''}`;
          check.textContent = isDone ? '✓' : '';

          const idTag = document.createElement('span');
          idTag.className = 'landmark-id-tag mono-val';
          idTag.textContent = this.formatDisplayId(def);

          const nameSpan = document.createElement('span');
          nameSpan.className = 'landmark-item-name';
          nameSpan.textContent = def.name_ko || def.name_en || def.id;

          itemLeft.append(check, idTag, nameSpan);

          const orderSpan = document.createElement('span');
          orderSpan.className = 'landmark-order mono-val';
          orderSpan.textContent = `#${def.order ?? idx + 1}`;

          btn.append(itemLeft, orderSpan);
          btn.addEventListener('click', () => {
            this.selectLandmark(def.id, { expandGroup: true });
          });

          body.appendChild(btn);
        });

        section.appendChild(body);
      }

      container.appendChild(section);
    }
  }

  updateDefinitionCard() {
    const def = this.getLandmarkDef(this.selectedId);
    const pt = this.selectedId ? window.appState.landmarks?.[this.selectedId] : null;

    if (!def) {
      if (this.dom.defId) this.dom.defId.textContent = '-';
      if (this.dom.defNameKo) this.dom.defNameKo.textContent = '랜드마크를 선택하세요';
      if (this.dom.defNameEn) this.dom.defNameEn.textContent = '';
      if (this.dom.defTextEn) {
        this.dom.defTextEn.textContent = '';
        this.dom.defTextEn.classList.add('hidden');
      }
      if (this.dom.defText) {
        this.dom.defText.textContent = '목록에서 계측점을 선택하면 해부학적 정의가 표시됩니다.';
      }
      if (this.dom.defTip) this.dom.defTip.textContent = '-';
      if (this.dom.defCoord) this.dom.defCoord.textContent = '미지정';
      if (this.dom.btnDelete) this.dom.btnDelete.disabled = true;
      return;
    }

    if (this.dom.defId) this.dom.defId.textContent = this.formatDisplayId(def);
    if (this.dom.defNameKo) this.dom.defNameKo.textContent = def.name_ko || def.id;
    if (this.dom.defNameEn) this.dom.defNameEn.textContent = def.name_en || '';

    if (this.dom.defTextEn) {
      const enText = typeof def.definition_en === 'string' ? def.definition_en.trim() : '';
      if (enText) {
        this.dom.defTextEn.textContent = enText;
        this.dom.defTextEn.classList.remove('hidden');
      } else {
        this.dom.defTextEn.textContent = '';
        this.dom.defTextEn.classList.add('hidden');
      }
    }

    if (this.dom.defText) {
      this.dom.defText.textContent = def.definition || '해부학적 정의가 등록되지 않았습니다.';
    }
    if (this.dom.defTip) {
      this.dom.defTip.textContent = def.tip || '영상 밝기/대조를 조절하여 피질골 경계를 확인하세요.';
    }
    if (this.dom.defCoord) {
      this.dom.defCoord.textContent = pt
        ? `(${fmt(pt.x, 1)}, ${fmt(pt.y, 1)})`
        : '미지정';
    }
    if (this.dom.btnDelete) {
      this.dom.btnDelete.disabled = !pt;
    }
  }

  drawOverlay(ctx) {
    if (!window.appState.layers?.landmark) return;
    if (!window.appState.image.element) return;

    const landmarks = window.appState.landmarks || {};
    const entries = Object.entries(landmarks);
    if (entries.length === 0) return;

    const isStep3 = window.appState.currentStep === 3;

    for (const [id, pt] of entries) {
      if (!pt) continue;
      const def = this.getLandmarkDef(id);
      const labelText = def ? this.formatDisplayId(def) : id;
      const screenPt = this.canvasCtrl.imageToScreen(pt.x, pt.y);
      const isSelected = isStep3 && id === this.selectedId;
      const isHovered = isStep3 && id === this.hoveredId;

      const color = isSelected
        ? '#FDE047'
        : isHovered
          ? '#38BDF8'
          : '#F43F5E';

      const crossSize = isSelected ? 8 : 6;
      const dotRadius = isSelected ? 3.5 : 2.5;

      if (isSelected) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(screenPt.x, screenPt.y, 11, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.88)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(screenPt.x - crossSize, screenPt.y);
      ctx.lineTo(screenPt.x + crossSize, screenPt.y);
      ctx.moveTo(screenPt.x, screenPt.y - crossSize);
      ctx.lineTo(screenPt.x, screenPt.y + crossSize);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(screenPt.x, screenPt.y, dotRadius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#121212';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      const textWidth = ctx.measureText(labelText).width;
      const padX = 5;
      const boxH = 18;
      const boxX = screenPt.x + 9;
      const boxY = screenPt.y - boxH - 4;

      ctx.fillStyle = isSelected ? 'rgba(15, 18, 22, 0.94)' : 'rgba(15, 18, 22, 0.90)';
      ctx.strokeStyle = isSelected
        ? '#FDE047'
        : isHovered
          ? '#38BDF8'
          : 'rgba(244, 63, 94, 0.75)';
      ctx.lineWidth = 1;

      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(boxX, boxY, textWidth + padX * 2, boxH, 3);
      } else {
        ctx.rect(boxX, boxY, textWidth + padX * 2, boxH);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isSelected ? '#FEF08A' : '#F8FAFC';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, boxX + padX, boxY + boxH / 2 + 0.5);
      ctx.restore();
    }
  }
}