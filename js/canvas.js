// js/canvas.js
import { clamp, isEditableElement } from './utils.js?v=5';

const HUD_BAR_HEIGHT_PX = 26;

export class CanvasController {
  constructor(canvas, container, callbacks = {}) {
    this.canvas = canvas;
    this.container = container;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;

    this.overlayRenderers = [];
    this.dpr = window.devicePixelRatio || 1;
    this.cssWidth = 0;
    this.cssHeight = 0;
    this.hudHeight = HUD_BAR_HEIGHT_PX;

    this.minScale = 0.1;
    this.maxScale = 20;

    this.isPanning = false;
    this.isSpaceDown = false;
    this.panStart = { x: 0, y: 0 };
    this.viewStart = { offsetX: 0, offsetY: 0 };

    // 중앙 집중식 커서 관리
    this.interactionCursor = 'crosshair';

    // rAF 렌더 배칭 상태
    this._rafId = null;

    // Safari 호환 오프스크린 픽셀 필터 버퍼 (ctx.filter 미사용)
    this.sourceImageElement = null;
    this.sourceImageData = null;
    this.offscreenCanvas = document.createElement('canvas');
    this.offscreenCtx = this.offscreenCanvas.getContext('2d');
    this.filteredImageData = null;
    this.lastFilterKey = '';

    this.bindEvents();
    this.resize();
  }

  registerOverlayRenderer(fn) {
    if (typeof fn === 'function') {
      this.overlayRenderers.push(fn);
    }
  }

  getCanvasMousePos(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  /**
   * 현재 뷰포트 변환 파라미터 반환
   */
  getViewTransform() {
    const { scale, offsetX, offsetY } = window.appState.view;
    return { scale, offsetX, offsetY };
  }

  /**
   * 원본 이미지 픽셀 좌표계 변환을 적용한 상태로 벡터 오버레이 렌더링
   */
  withImageTransform(ctx, drawFn) {
    if (typeof drawFn !== 'function') return;
    const { scale, offsetX, offsetY } = window.appState.view;
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    drawFn(ctx, scale);
    ctx.restore();
  }

  /**
   * 화면 좌표(CSS 픽셀) -> 원본 이미지 픽셀 좌표 변환
   */
  screenToImage(screenX, screenY) {
    const { scale, offsetX, offsetY } = window.appState.view;
    return {
      x: (screenX - offsetX) / scale,
      y: (screenY - offsetY) / scale
    };
  }

  /**
   * 원본 이미지 픽셀 좌표 -> 화면 좌표(CSS 픽셀) 변환
   */
  imageToScreen(imgX, imgY) {
    const { scale, offsetX, offsetY } = window.appState.view;
    return {
      x: offsetX + imgX * scale,
      y: offsetY + imgY * scale
    };
  }

  /**
   * 원본 이미지 로드 시 ImageData 추출 및 오프스크린 버퍼 초기화
   */
  setSourceImage(imgElement) {
    this.sourceImageElement = imgElement || null;
    this.sourceImageData = null;
    this.filteredImageData = null;
    this.lastFilterKey = '';

    if (!imgElement) {
      this.offscreenCanvas.width = 1;
      this.offscreenCanvas.height = 1;
      return;
    }

    const w = imgElement.naturalWidth || imgElement.width || 0;
    const h = imgElement.naturalHeight || imgElement.height || 0;
    if (w <= 0 || h <= 0) return;

    this.offscreenCanvas.width = w;
    this.offscreenCanvas.height = h;
    this.offscreenCtx.clearRect(0, 0, w, h);
    this.offscreenCtx.drawImage(imgElement, 0, 0, w, h);

    try {
      this.sourceImageData = this.offscreenCtx.getImageData(0, 0, w, h);
      this.filteredImageData = this.offscreenCtx.createImageData(w, h);
      this.updateFilterBuffer(true);
    } catch (err) {
      console.warn('[CanvasController] ImageData 추출 실패, 원본 이미지로 대체합니다:', err);
      this.sourceImageData = null;
      this.filteredImageData = null;
    }
  }

  /**
   * 밝기·대조·반전 변경 시 오프스크린 캔버스 픽셀 버퍼 갱신 (R, G, B 직접 LUT 연산)
   */
  updateFilterBuffer(force = false) {
    const imgElement = window.appState.image.element;
    if (!imgElement) return;

    if (imgElement !== this.sourceImageElement) {
      this.setSourceImage(imgElement);
      return;
    }

    if (!this.sourceImageData || !this.filteredImageData) return;

    const { brightness, contrast, invert } = window.appState.view;
    const filterKey = `${brightness}|${contrast}|${invert ? 1 : 0}`;
    if (!force && filterKey === this.lastFilterKey) return;
    this.lastFilterKey = filterKey;

    const src = this.sourceImageData.data;
    const dst = this.filteredImageData.data;

    if (brightness === 100 && contrast === 100 && !invert) {
      dst.set(src);
      this.offscreenCtx.putImageData(this.filteredImageData, 0, 0);
      return;
    }

    const bFactor = brightness / 100;
    const cFactor = contrast / 100;
    const lut = new Uint8ClampedArray(256);

    for (let i = 0; i < 256; i++) {
      let v = i * bFactor;
      v = (v - 128) * cFactor + 128;
      if (invert) {
        v = 255 - v;
      }
      lut[i] = v;
    }

    const len = src.length;
    for (let i = 0; i < len; i += 4) {
      dst[i] = lut[src[i]];
      dst[i + 1] = lut[src[i + 1]];
      dst[i + 2] = lut[src[i + 2]];
      dst[i + 3] = src[i + 3];
    }

    this.offscreenCtx.putImageData(this.filteredImageData, 0, 0);
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    this.cssWidth = Math.max(1, Math.floor(rect.width));
    this.cssHeight = Math.max(1, Math.floor(rect.height));
    this.dpr = window.devicePixelRatio || 1;

    this.canvas.width = Math.floor(this.cssWidth * this.dpr);
    this.canvas.height = Math.floor(this.cssHeight * this.dpr);
    this.canvas.style.width = `${this.cssWidth}px`;
    this.canvas.style.height = `${this.cssHeight}px`;

    this.render();
  }

  /**
   * 하단 26px HUD 바를 제외한 가시 영역 기준으로 화면 맞춤
   */
  fitToScreen() {
    const { element, width, height } = window.appState.image;
    if (!element || width === 0 || height === 0) return;

    const padding = 24;
    const usableH = Math.max(1, this.cssHeight - this.hudHeight);
    const availW = Math.max(1, this.cssWidth - padding * 2);
    const availH = Math.max(1, usableH - padding * 2);

    const scale = Math.min(availW / width, availH / height);
    const clampedScale = clamp(scale, this.minScale, this.maxScale);

    window.appState.view.scale = clampedScale;
    window.appState.view.offsetX = (this.cssWidth - width * clampedScale) / 2;
    window.appState.view.offsetY = (usableH - height * clampedScale) / 2;

    this.notifyZoomChange();
    this.requestRender();
  }

  resetFilters() {
    window.appState.view.brightness = 100;
    window.appState.view.contrast = 100;
    window.appState.view.invert = false;
    this.updateFilterBuffer();
    this.requestRender();
  }

  zoomAtPoint(newScale, screenX, screenY) {
    if (!window.appState.image.element) return;

    const view = window.appState.view;
    const clampedScale = clamp(newScale, this.minScale, this.maxScale);
    if (clampedScale === view.scale) return;

    const imgPoint = this.screenToImage(screenX, screenY);

    view.scale = clampedScale;
    view.offsetX = screenX - imgPoint.x * clampedScale;
    view.offsetY = screenY - imgPoint.y * clampedScale;

    this.notifyZoomChange();
    this.requestRender();
  }

  zoomByFactor(factor) {
    const centerX = this.cssWidth / 2;
    const centerY = Math.max(1, this.cssHeight - this.hudHeight) / 2;
    this.zoomAtPoint(window.appState.view.scale * factor, centerX, centerY);
  }

  notifyZoomChange() {
    if (typeof this.callbacks.onZoomChange === 'function') {
      this.callbacks.onZoomChange(window.appState.view.scale);
    }
  }

  /**
   * 각 단계 컨트롤러가 원하는 기본 인터랙션 커서 등록
   */
  setInteractionCursor(cursorName) {
    this.interactionCursor = cursorName || 'crosshair';
    this.updateCursor();
  }

  updateCursor() {
    if (this.isPanning) {
      this.canvas.style.cursor = 'grabbing';
    } else if (this.isSpaceDown) {
      this.canvas.style.cursor = 'grab';
    } else {
      this.canvas.style.cursor = this.interactionCursor || 'crosshair';
    }
  }

  /**
   * rAF 기반 렌더링 배칭
   */
  requestRender() {
    if (this._rafId !== null) return;
    this._rafId = window.requestAnimationFrame(() => {
      this._rafId = null;
      this.render();
    });
  }

  bindEvents() {
    const resizeObserver = new ResizeObserver(() => {
      this.resize();
    });
    resizeObserver.observe(this.container);

    // 캔버스 우클릭 기본 컨텍스트 메뉴 차단
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    // 마우스 휠 커서 중심 확대/축소
    this.canvas.addEventListener('wheel', (e) => {
      if (!window.appState.image.element) return;
      e.preventDefault();

      const pos = this.getCanvasMousePos(e);
      const zoomFactor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      this.zoomAtPoint(window.appState.view.scale * zoomFactor, pos.x, pos.y);
    }, { passive: false });

    // 화면 이동(Pan): 우클릭 드래그, Space + 좌클릭 드래그, 마우스 휠 버튼 드래그
    this.canvas.addEventListener('mousedown', (e) => {
      if (!window.appState.image.element) return;

      const isRightClick = e.button === 2;
      const isMiddleClick = e.button === 1;
      const isSpaceDrag = e.button === 0 && this.isSpaceDown;

      if (isRightClick || isMiddleClick || isSpaceDrag) {
        e.preventDefault();
        this.isPanning = true;
        this.panStart = { x: e.clientX, y: e.clientY };
        this.viewStart = {
          offsetX: window.appState.view.offsetX,
          offsetY: window.appState.view.offsetY
        };
        this.updateCursor();
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isPanning) return;

      const dx = e.clientX - this.panStart.x;
      const dy = e.clientY - this.panStart.y;
      window.appState.view.offsetX = this.viewStart.offsetX + dx;
      window.appState.view.offsetY = this.viewStart.offsetY + dy;
      this.requestRender();
    });

    window.addEventListener('mouseup', () => {
      if (!this.isPanning) return;
      this.isPanning = false;
      this.updateCursor();
    });

    // 스페이스바 상태 추적
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Space') return;
      if (isEditableElement()) return;

      e.preventDefault();
      if (!this.isSpaceDown) {
        this.isSpaceDown = true;
        this.updateCursor();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code !== 'Space') return;
      this.isSpaceDown = false;
      this.updateCursor();
    });
  }

  render() {
    if (this._rafId !== null) {
      window.cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 배경 클리어 (#121212)
    ctx.fillStyle = '#121212';
    ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);

    const { element, width, height } = window.appState.image;
    const { scale, offsetX, offsetY } = window.appState.view;

    if (element) {
      if (element !== this.sourceImageElement) {
        this.setSourceImage(element);
      }

      const drawSource = this.sourceImageData ? this.offscreenCanvas : element;
      ctx.save();
      ctx.imageSmoothingEnabled = scale < 4;
      ctx.drawImage(drawSource, offsetX, offsetY, width * scale, height * scale);
      ctx.restore();
    }

    // 필터가 적용되지 않은 상태로 벡터 오버레이 렌더링
    for (const renderOverlay of this.overlayRenderers) {
      ctx.save();
      renderOverlay(ctx, this);
      ctx.restore();
    }
  }
}