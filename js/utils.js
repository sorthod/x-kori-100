// js/utils.js
// x-kori-100 공용 유틸리티 모듈

/**
 * 값이 유한한 숫자인지 판별
 */
export function isNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

/**
 * 값을 유한한 숫자로 변환 (실패 시 fallback 반환)
 */
export function toNum(v, fallback = null) {
  if (v === null || v === undefined || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * 숫자를 지정 소수점 자리 문자열로 포맷
 */
export function fmt(v, digits = 1, fallback = '-') {
  const n = toNum(v, null);
  if (n === null) return fallback;
  return n.toFixed(digits);
}

/**
 * 부호(+/-)를 포함한 숫자 문자열 포맷
 */
export function fmtSigned(v, digits = 1, fallback = '-') {
  const n = toNum(v, null);
  if (n === null) return fallback;
  const sign = n >= 0 ? '+' : '';
  return `${sign}${n.toFixed(digits)}`;
}

/**
 * HTML 특수문자 이스케이프 (XSS 방지)
 */
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 숫자를 [min, max] 범위로 제한
 */
export function clamp(val, min, max) {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

/**
 * 파일명으로 안전하게 사용할 수 있도록 문자열 정제
 */
export function sanitizeFilenamePart(str, fallback = 'untitled') {
  const cleaned = String(str ?? '')
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

/**
 * 점 객체({x, y}) 또는 배열([x, y])을 {x, y} 형태로 정규화
 */
export function normalizePoint(pt) {
  if (!pt) return null;
  if (Array.isArray(pt) && pt.length >= 2) {
    const x = Number(pt[0]);
    const y = Number(pt[1]);
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  }
  if (typeof pt === 'object' && pt.x !== undefined && pt.y !== undefined) {
    const x = Number(pt.x);
    const y = Number(pt.y);
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  }
  return null;
}

/**
 * 2D 유클리드 거리 계산
 * - dist2D(p1, p2): {x,y} 또는 [x,y] 2개 전달
 * - dist2D(x1, y1, x2, y2): 좌표 4개 전달
 */
export function dist2D(a, b, c, d) {
  if (arguments.length >= 4) {
    return Math.hypot(Number(c) - Number(a), Number(d) - Number(b));
  }
  const p1 = normalizePoint(a);
  const p2 = normalizePoint(b);
  if (!p1 || !p2) return 0;
  return Math.hypot(p2.x - p1.x, p2.y - p1.y);
}

/**
 * 점 (px, py)와 선분 (x1, y1)-(x2, y2) 사이의 최단 거리 계산
 */
export function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) {
    return Math.hypot(px - x1, py - y1);
  }
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * 현재 포커스된 요소가 키보드 입력 필드인지 판별
 */
export function isEditableElement(el = document.activeElement) {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean(el.isContentEditable);
}

/**
 * Date 객체를 YYYYMMDD 문자열로 변환
 */
export function formatYYYYMMDD(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

/**
 * CSV 셀 이스케이프
 */
export function csvEscape(val) {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Blob 객체를 브라우저 다운로드로 저장
 */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * JSON 객체를 파일로 저장
 */
export function downloadJson(data, filename) {
  const jsonText = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, filename);
}

/**
 * HTMLCanvasElement를 PNG 파일로 저장
 */
export function downloadCanvasPng(canvas, filename) {
  if (!canvas) return;
  if (typeof canvas.toBlob === 'function') {
    canvas.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, filename);
      } else {
        const link = document.createElement('a');
        link.download = filename;
        link.href = canvas.toDataURL('image/png');
        link.click();
      }
    }, 'image/png');
  } else {
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }
}

/**
 * 캔버스 상단에 헤더 정보 바를 합성하여 PNG로 내보내기
 * @param {HTMLCanvasElement} srcCanvas 원본 캔버스
 * @param {Object} options
 * @param {number} [options.dpr=1] 기기 픽셀 배율
 * @param {number} [options.headerHeight=44] 헤더 CSS 픽셀 높이
 * @param {Array<string|{text:string, color?:string, fontSize?:number, fontWeight?:string|number}>} [options.lines=[]] 헤더 텍스트 라인 목록
 * @param {string} [options.bgColor='#121212'] 헤더 배경색
 * @param {string} [options.borderColor='#383838'] 헤더 하단 구분선 색
 * @param {string} [options.filename='export.png'] 저장 파일명
 */
export function exportCanvasWithHeaderPng(srcCanvas, options = {}) {
  if (!srcCanvas) return;

  const {
    dpr = 1,
    headerHeight = 44,
    lines = [],
    bgColor = '#121212',
    borderColor = '#383838',
    filename = 'export.png'
  } = options;

  const safeDpr = Math.max(1, Number(dpr) || 1);
  const headerPx = Math.round(headerHeight * safeDpr);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = srcCanvas.width;
  outCanvas.height = srcCanvas.height + headerPx;

  const ctx = outCanvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, outCanvas.width, headerPx);

  // 헤더 하단 구분선
  ctx.fillStyle = borderColor;
  ctx.fillRect(0, headerPx - Math.max(1, Math.round(safeDpr)), outCanvas.width, Math.max(1, Math.round(safeDpr)));

  const normalizedLines = lines
    .map((line) => (typeof line === 'string' ? { text: line } : line))
    .filter((line) => line && typeof line.text === 'string' && line.text.length > 0);

  const padX = Math.round(14 * safeDpr);
  const count = normalizedLines.length;

  ctx.textBaseline = 'middle';
  normalizedLines.forEach((line, idx) => {
    const fontWeight = line.fontWeight ?? (idx === 0 ? 600 : 400);
    const fontSize = Math.round((line.fontSize ?? (idx === 0 ? 13 : 11.5)) * safeDpr);
    const color = line.color || (idx === 0 ? '#E4E4E4' : '#A0A0A0');

    const y = count === 1
      ? headerPx * 0.5
      : ((idx + 1) / (count + 1)) * headerPx;

    ctx.fillStyle = color;
    ctx.font = `${fontWeight} ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans KR", sans-serif`;
    ctx.fillText(line.text, padX, y);
  });

  ctx.drawImage(srcCanvas, 0, headerPx);
  downloadCanvasPng(outCanvas, filename);
}