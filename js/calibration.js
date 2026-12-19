// js/calibration.js
import { clamp, dist2D, fmt, isEditableElement, pointToSegmentDist } from './utils.js?v=6';

export class CalibrationController {
  constructor(canvasController, options = {}) {
    this.canvasCtrl = canvasController;
    this.canvas = canvasController.canvas;
    this.goToStep = typeof options.goToStep === 'function' ? options.goToStep : null;

    this.draggingPoint = null;
    this.hoveredPoint = null;
    this.cursorImgPos = null;
    this.hitRadiusPx = 10;
    this.lineHitRadiusPx = 8;

    // 우측 패널 DOM 참조
    this.elP1Coord = document.getElementById('cal-p1-coord');
    this.elP2Coord = document.getElementById('cal-p2-coord');
    this.elPxDist = document.getElementById('cal-px-dist');
    this.elRealLength = document.getElementById('cal-real-length');
    this.elMmPerPx = document.getElementById('cal-mm-per-px');
    this.elStatusBadge = document.getElementById('cal-status-badge');
    this.btnReset = document.getElementById('btn-cal-reset');
    this.btnGoStep2 = document.getElementById('btn-go-step-2');

    this.bindEvents();
    this.updatePanelUI();
  }

  isActive() {
    return (
      window.appState.currentStep === 1 &&
      Boolean(window.appState.image.element)
    );
  }

  onStepChange(stepNumber) {
    if (stepNumber !== 1) {
      this.draggingPoint = null;
      this.hoveredPoint = null;
      this.cursorImgPos = null;
    } else {
      this.updatePanelUI();
    }
  }

  clampToImage(imgX, imgY) {
    const { width, height } = window.appState.image;
    return {
      x: clamp(imgX, 0, width),
      y: clamp(imgY, 0, height)
    };
  }

  hitTestPoint(screenX, screenY) {
    const { p1, p2 } = window.appState.calibration;
    const targets = [
      { key: 'p1', point: p1 },
      { key: 'p2', point: p2 }
    ];

    for (const { key, point } of targets) {
      if (!point) continue;
      const screenPt = this.canvasCtrl.imageToScreen(point.x, point.y);
      const dist = Math.hypot(screenX - screenPt.x, screenY - screenPt.y);
      if (dist <= this.hitRadiusPx) {
        return key;
      }
    }
    return null;
  }

  hitTestLine(screenX, screenY) {
    const { p1, p2 } = window.appState.calibration;
    if (!p1 || !p2) return false;
    const s1 = this.canvasCtrl.imageToScreen(p1.x, p1.y);
    const s2 = this.canvasCtrl.imageToScreen(p2.x, p2.y);
    return pointToSegmentDist(screenX, screenY, s1.x, s1.y, s2.x, s2.y) <= this.lineHitRadiusPx;
  }

  recalculate(notify = true) {
    const cal = window.appState.calibration;
    if (cal.p1 && cal.p2) {
      cal.pixelDistance = dist2D(cal.p1, cal.p2);

      if (cal.pixelDistance > 0 && cal.realLengthMm > 0) {
        cal.mmPerPx = cal.realLengthMm / cal.pixelDistance;
      } else {
        cal.mmPerPx = null;
      }
    } else {
      cal.pixelDistance = 0;
      cal.mmPerPx = null;
    }

    this.updatePanelUI();
    if (notify && typeof window.notifyAppDataChanged === 'function') {
      window.notifyAppDataChanged();
    } else if (typeof window.updateAppHud === 'function') {
      window.updateAppHud();
    }
  }

  deletePoint(key) {
    if (key !== 'p1' && key !== 'p2') return;
    const cal = window.appState.calibration;
    if (!cal[key]) return;

    cal[key] = null;
    if (cal.selectedPoint === key) {
      cal.selectedPoint = cal.p1 ? 'p1' : (cal.p2 ? 'p2' : null);
    }
    this.draggingPoint = null;
    this.recalculate(true);
    this.canvasCtrl.requestRender();
  }

  reset(notify = true) {
    const cal = window.appState.calibration;
    cal.p1 = null;
    cal.p2 = null;
    cal.selectedPoint = null;
    cal.pixelDistance = 0;
    cal.mmPerPx = null;
    this.draggingPoint = null;
    this.hoveredPoint = null;

    this.updatePanelUI();
    if (notify && typeof window.notifyAppDataChanged === 'function') {
      window.notifyAppDataChanged();
    } else if (typeof window.updateAppHud === 'function') {
      window.updateAppHud();
    }
    this.canvasCtrl.requestRender();
  }

  updatePanelUI() {
    const cal = window.appState.calibration;

    if (this.elP1Coord) {
      this.elP1Coord.textContent = cal.p1
        ? `${fmt(cal.p1.x, 1)}, ${fmt(cal.p1.y, 1)}`
        : '미지정';
    }

    if (this.elP2Coord) {
      this.elP2Coord.textContent = cal.p2
        ? `${fmt(cal.p2.x, 1)}, ${fmt(cal.p2.y, 1)}`
        : '미지정';
    }

    if (this.elPxDist) {
      this.elPxDist.textContent = cal.pixelDistance > 0
        ? `${fmt(cal.pixelDistance, 2)} px`
        : '- px';
    }

    if (this.elRealLength && document.activeElement !== this.elRealLength) {
      this.elRealLength.value = String(cal.realLengthMm || 10);
    }

    if (this.elMmPerPx) {
      this.elMmPerPx.textContent = cal.mmPerPx !== null
        ? `${fmt(cal.mmPerPx, 5)} mm/px`
        : '-';
    }

    if (this.elStatusBadge) {
      const isComplete = cal.mmPerPx !== null;
      this.elStatusBadge.textContent = isComplete ? '완료' : '미완료';
      this.elStatusBadge.classList.toggle('status-ok', isComplete);
      this.elStatusBadge.classList.toggle('status-pending', !isComplete);
    }
  }

  bindEvents() {
    // 캔버스 클릭/드래그로 기준점 지정, 이동, Alt+클릭 삭제
    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.isActive()) return;
      if (e.button !== 0 || this.canvasCtrl.isSpaceDown || this.canvasCtrl.isPanning) return;

      const screenPos = this.canvasCtrl.getCanvasMousePos(e);
      const hitKey = this.hitTestPoint(screenPos.x, screenPos.y);
      const cal = window.appState.calibration;

      // Alt + 좌클릭: 해당 기준점 삭제
      if (e.altKey) {
        if (hitKey) {
          e.preventDefault();
          this.deletePoint(hitKey);
        }
        return;
      }

      if (hitKey) {
        cal.selectedPoint = hitKey;
        this.draggingPoint = hitKey;
        this.canvasCtrl.setInteractionCursor('grabbing');
        this.canvasCtrl.requestRender();
        return;
      }

      const imgPos = this.canvasCtrl.screenToImage(screenPos.x, screenPos.y);
      const { width, height } = window.appState.image;
      const isInsideImage =
        imgPos.x >= 0 && imgPos.x <= width &&
        imgPos.y >= 0 && imgPos.y <= height;

      if (!isInsideImage) return;

      if (!cal.p1) {
        cal.p1 = this.clampToImage(imgPos.x, imgPos.y);
        cal.selectedPoint = 'p1';
        this.draggingPoint = 'p1';
      } else if (!cal.p2) {
        cal.p2 = this.clampToImage(imgPos.x, imgPos.y);
        cal.selectedPoint = 'p2';
        this.draggingPoint = 'p2';
      } else {
        cal.selectedPoint = null;
      }

      this.recalculate(true);
      this.canvasCtrl.requestRender();
    });

    // P1/P2 또는 기준선 더블클릭 시 캘리브레이션 초기화
    this.canvas.addEventListener('dblclick', (e) => {
      if (!this.isActive()) return;
      if (this.canvasCtrl.isSpaceDown || this.canvasCtrl.isPanning) return;

      const screenPos = this.canvasCtrl.getCanvasMousePos(e);
      const hitPt = this.hitTestPoint(screenPos.x, screenPos.y);
      const hitLn = this.hitTestLine(screenPos.x, screenPos.y);

      if (hitPt || hitLn) {
        e.preventDefault();
        this.reset(true);
        window.showAppToast?.('캘리브레이션 기준점이 초기화되었습니다.', 'info', 2200);
      }
    });

    this.canvas.addEventListener('mousemove', (e) => {
      if (!this.isActive()) return;
      if (this.canvasCtrl.isPanning || this.canvasCtrl.isSpaceDown) return;

      const screenPos = this.canvasCtrl.getCanvasMousePos(e);
      const rawImgPos = this.canvasCtrl.screenToImage(screenPos.x, screenPos.y);
      this.cursorImgPos = this.clampToImage(rawImgPos.x, rawImgPos.y);

      if (this.draggingPoint) return;

      const hitKey = this.hitTestPoint(screenPos.x, screenPos.y);
      if (hitKey !== this.hoveredPoint) {
        this.hoveredPoint = hitKey;
      }
      this.canvasCtrl.setInteractionCursor(hitKey ? (e.altKey ? 'pointer' : 'grab') : 'crosshair');

      // P1만 지정된 상태에서 고무줄 미리보기선 갱신
      const cal = window.appState.calibration;
      if (cal.p1 && !cal.p2) {
        this.canvasCtrl.requestRender();
      }
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.cursorImgPos = null;
      this.hoveredPoint = null;
      if (this.isActive()) {
        const cal = window.appState.calibration;
        if (cal.p1 && !cal.p2) {
          this.canvasCtrl.requestRender();
        }
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.draggingPoint || !this.isActive()) return;

      const screenPos = this.canvasCtrl.getCanvasMousePos(e);
      const imgPos = this.canvasCtrl.screenToImage(screenPos.x, screenPos.y);
      window.appState.calibration[this.draggingPoint] = this.clampToImage(imgPos.x, imgPos.y);

      this.recalculate(true);
      this.canvasCtrl.requestRender();
    });

    window.addEventListener('mouseup', () => {
      if (!this.draggingPoint) return;
      this.draggingPoint = null;
      this.canvasCtrl.setInteractionCursor(this.hoveredPoint ? 'grab' : 'crosshair');
    });

    // 선택된 점 키보드 미세 이동 (1px, Shift 5px) 및 Delete/Backspace 삭제
    window.addEventListener('keydown', (e) => {
      if (!this.isActive()) return;
      if (isEditableElement()) return;

      const selectedKey = window.appState.calibration.selectedPoint;
      if (!selectedKey) return;

      const point = window.appState.calibration[selectedKey];
      if (!point) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        this.deletePoint(selectedKey);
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
      window.appState.calibration[selectedKey] = this.clampToImage(point.x + dx, point.y + dy);
      this.recalculate(true);
      this.canvasCtrl.requestRender();
    });

    // 실제 길이(mm) 입력 시 자동 계산
    this.elRealLength?.addEventListener('input', (e) => {
      const value = parseFloat(e.target.value);
      window.appState.calibration.realLengthMm = Number.isFinite(value) && value > 0 ? value : 0;
      this.recalculate(true);
      this.canvasCtrl.requestRender();
    });

    // 재지정 버튼
    this.btnReset?.addEventListener('click', () => {
      this.reset(true);
    });

    // 2단계 트레이싱으로 이동
    this.btnGoStep2?.addEventListener('click', () => {
      if (this.goToStep) this.goToStep(2);
    });
  }

  drawOverlay(ctx) {
    if (!window.appState.image.element) return;

    const cal = window.appState.calibration;
    const isStep1 = window.appState.currentStep === 1;

    const lineColor = isStep1 ? '#38BDF8' : 'rgba(56, 189, 248, 0.45)';
    const pointColor = isStep1 ? '#FACC15' : 'rgba(250, 204, 21, 0.5)';

    const s1 = cal.p1 ? this.canvasCtrl.imageToScreen(cal.p1.x, cal.p1.y) : null;
    const s2 = cal.p2 ? this.canvasCtrl.imageToScreen(cal.p2.x, cal.p2.y) : null;

    // P1 지정 후 P2 미지정 상태: 마우스 커서까지 점선 고무줄 미리보기선
    if (isStep1 && s1 && !s2 && this.cursorImgPos) {
      const sc = this.canvasCtrl.imageToScreen(this.cursorImgPos.x, this.cursorImgPos.y);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(sc.x, sc.y);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      const previewPx = dist2D(cal.p1, this.cursorImgPos);
      if (previewPx > 2) {
        const midX = (s1.x + sc.x) / 2;
        const midY = (s1.y + sc.y) / 2;
        const label = `${fmt(previewPx, 1)} px`;
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
        const textWidth = ctx.measureText(label).width;
        const padX = 5;
        const boxH = 17;
        ctx.fillStyle = 'rgba(18, 18, 18, 0.85)';
        ctx.fillRect(midX + 8, midY - boxH / 2, textWidth + padX * 2, boxH);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.lineWidth = 1;
        ctx.strokeRect(midX + 8, midY - boxH / 2, textWidth + padX * 2, boxH);
        ctx.fillStyle = '#E4E4E4';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, midX + 8 + padX, midY);
      }
      ctx.restore();
    }

    // 두 점을 잇는 기준선
    if (s1 && s2) {
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 중앙 길이 라벨
      if (isStep1 && cal.realLengthMm > 0) {
        const midX = (s1.x + s2.x) / 2;
        const midY = (s1.y + s2.y) / 2;
        const label = `${cal.realLengthMm} mm (${fmt(cal.pixelDistance, 1)} px)`;

        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
        const textWidth = ctx.measureText(label).width;
        const padX = 6;
        const boxH = 18;

        ctx.fillStyle = 'rgba(18, 18, 18, 0.88)';
        ctx.fillRect(midX + 8, midY - boxH / 2, textWidth + padX * 2, boxH);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1;
        ctx.strokeRect(midX + 8, midY - boxH / 2, textWidth + padX * 2, boxH);

        ctx.fillStyle = '#E4E4E4';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, midX + 8 + padX, midY);
      }
    }

    // 기준점 마커 렌더링
    const points = [
      { key: 'p1', label: 'P1', screen: s1 },
      { key: 'p2', label: 'P2', screen: s2 }
    ];

    for (const item of points) {
      if (!item.screen) continue;
      const { x, y } = item.screen;
      const isSelected = isStep1 && cal.selectedPoint === item.key;

      // 십자선
      ctx.beginPath();
      ctx.moveTo(x - 8, y);
      ctx.lineTo(x + 8, y);
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x, y + 8);
      ctx.strokeStyle = isSelected ? '#FFFFFF' : pointColor;
      ctx.lineWidth = 1;
      ctx.stroke();

      // 중심 원
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#EF4444' : pointColor;
      ctx.fill();
      ctx.strokeStyle = '#121212';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 선택 강조 외곽 링
      if (isSelected) {
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      // 점 라벨
      if (isStep1) {
        ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#FFFFFF';
        ctx.textBaseline = 'bottom';
        ctx.fillText(item.label, x + 9, y - 6);
      }
    }
  }
}