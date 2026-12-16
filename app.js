const requestSheet = document.getElementById('request-sheet');
const requestForm = document.getElementById('request-form');
const requestStatus = document.getElementById('request-status');
const requestError = document.getElementById('request-error');
let requestSending = false;
const phoneLayout = matchMedia('(max-width: 740px)');
const compactLayout = matchMedia('(max-width: 1200px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('[data-request]').forEach(button => {
  button.addEventListener('click', event => {
    event.preventDefault();
    requestForm.hidden = false;
    requestStatus.hidden = true;
    if (!requestSending) requestError.hidden = true;
    requestSheet.showModal();
    requestSheet.style.removeProperty('--request-scroll-room');
    requestSheet.scrollTop = 0;
    requestSheet.querySelector('.request-content').scrollTop = 0;
    if (!phoneLayout.matches) requestForm.elements.name.focus();
    else document.getElementById('request-title').focus({ preventScroll: true });
  });
});
async function closeRequestSheet() {
  if (!requestSheet.open || requestSheet.classList.contains('is-closing')) return;
  requestSheet.classList.add('is-closing');
  const exit = requestSheet.getAnimations().find(animation => animation.animationName === 'request-sheet-out');
  if (exit) await exit.finished.catch(() => {});
  requestSheet.close();
  requestSheet.classList.remove('is-closing');
}
requestSheet.querySelector('.request-close').addEventListener('submit', event => {
  event.preventDefault();
  void closeRequestSheet();
});
requestSheet.addEventListener('cancel', event => {
  event.preventDefault();
  void closeRequestSheet();
});
requestSheet.addEventListener('click', event => {
  if (event.target !== requestSheet) return;
  const rect = requestSheet.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) {
    void closeRequestSheet();
  }
});
let requestFocusFrame;
function keepRequestFieldVisible() {
  cancelAnimationFrame(requestFocusFrame);
  requestFocusFrame = requestAnimationFrame(() => {
    if (!requestSheet.open || !phoneLayout.matches) {
      requestSheet.style.removeProperty('--request-scroll-room');
      return;
    }
    const viewport = window.visualViewport;
    // Add room to scroll above the keyboard, without moving or resizing the sheet.
    requestSheet.style.setProperty('--request-scroll-room', Math.max(0, innerHeight - (viewport?.height || innerHeight)) + 'px');
    const field = document.activeElement;
    if (!requestForm.contains(field) || !field.matches('input, textarea')) return;
    const visibleTop = viewport?.offsetTop || 0;
    const visibleBottom = visibleTop + (viewport?.height || innerHeight);
    const top = Math.max(visibleTop, requestSheet.querySelector('.request-heading').getBoundingClientRect().bottom) + 8;
    const bottom = Math.min(visibleBottom, requestSheet.querySelector('.request-sheet-actions').getBoundingClientRect().top) - 8;
    const rect = field.getBoundingClientRect();
    if (bottom - top < rect.height) return;
    if (rect.bottom > bottom) requestSheet.scrollTop += rect.bottom - bottom;
    else if (rect.top < top) requestSheet.scrollTop -= top - rect.top;
  });
}
requestForm.addEventListener('focusin', keepRequestFieldVisible);
window.visualViewport?.addEventListener('resize', keepRequestFieldVisible);
window.addEventListener('resize', keepRequestFieldVisible);
requestSheet.addEventListener('close', keepRequestFieldVisible);

for (const name of ['name', 'message']) {
  const field = requestForm.elements[name];
  const validate = () => field.setCustomValidity(field.value && !field.value.trim() ? 'Заполните это поле.' : '');
  field.addEventListener('input', validate);
  field.addEventListener('change', validate);
}
requestForm.elements.phone.addEventListener('input', event => event.target.setCustomValidity(''));
requestForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (requestSending || !requestForm.reportValidity()) return;
  const phone = requestForm.elements.phone;
  const digits = phone.value.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15 || !/^[+\d\s().-]+$/.test(phone.value)) {
    phone.setCustomValidity('Проверьте номер телефона.');
    phone.reportValidity();
    return;
  }
  if (requestForm.elements._honey.value) return;

  const data = new FormData(requestForm);
  data.set('Страница', location.href);
  const fields = requestForm.querySelector('fieldset');
  const submit = requestSheet.querySelector('.request-submit');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  requestSending = true;
  fields.disabled = true;
  submit.disabled = true;
  submit.textContent = 'Отправляем…';
  requestForm.setAttribute('aria-busy', 'true');
  requestError.hidden = true;

  try {
    const endpoint = requestForm.action.replace('formsubmit.co/', 'formsubmit.co/ajax/');
    const response = await fetch(endpoint, {
      method: 'POST',
      body: data,
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const result = await response.json();
    if (!response.ok || (result.success !== true && result.success !== 'true')) {
      throw new Error('Submission was not confirmed');
    }
    requestForm.reset();
    requestForm.hidden = true;
    requestStatus.hidden = false;
    if (requestSheet.open) requestStatus.focus();
  } catch {
    requestError.textContent = 'Не удалось подтвердить отправку. Попробуйте ещё раз или позвоните в салон по номеру +7 495 780-63-64.';
    requestError.hidden = false;
    if (requestSheet.open) requestError.focus();
  } finally {
    clearTimeout(timeout);
    requestSending = false;
    fields.disabled = false;
    submit.disabled = false;
    submit.textContent = 'Оставить заявку';
    requestForm.removeAttribute('aria-busy');
  }
});

const navigation = document.getElementById('navigation');
const menu = document.querySelector('.menu-toggle');
let menuAnimation;
function menuIsOpen() {
  return menu.getAttribute('aria-expanded') === 'true';
}
function setMenuOpen(open, animate = true) {
  if (animate && open === menuIsOpen()) return;
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  navigation.inert = !open;

  const away = { opacity: 0, transform: reducedMotion.matches ? 'none' : 'translateY(-14px)' };
  const shown = { opacity: 1, transform: 'none' };
  const style = getComputedStyle(navigation);
  const from = navigation.hidden ? away : { opacity: style.opacity, transform: style.transform };
  menuAnimation?.cancel();
  menuAnimation = undefined;
  if (!animate || !navigation.animate) {
    navigation.hidden = !open;
    return;
  }
  navigation.hidden = false;
  const animation = navigation.animate([from, open ? shown : away], {
    duration: reducedMotion.matches ? 130 : open ? 240 : 200,
    easing: open ? 'cubic-bezier(.2,.75,.25,1)' : 'ease-in',
    fill: 'both',
  });
  menuAnimation = animation;
  animation.onfinish = () => {
    if (menuAnimation !== animation) return;
    navigation.hidden = !open;
    animation.cancel();
    menuAnimation = undefined;
  };
}
function syncMenu() {
  menu.hidden = !compactLayout.matches;
  setMenuOpen(!compactLayout.matches, false);
}
menu.addEventListener('click', () => {
  const opening = !menuIsOpen();
  setMenuOpen(opening);
  if (opening) navigation.querySelector('a').focus({ preventScroll: true });
});
navigation.addEventListener('click', event => {
  if (compactLayout.matches && event.target.closest('a')) {
    menu.focus({ preventScroll: true });
    setMenuOpen(false);
  }
});
document.addEventListener('click', event => {
  if (compactLayout.matches && menuIsOpen() && !navigation.contains(event.target) && !menu.contains(event.target)) {
    setMenuOpen(false);
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && compactLayout.matches && menuIsOpen()) {
    setMenuOpen(false);
    menu.focus({ preventScroll: true });
  }
});
compactLayout.addEventListener('change', syncMenu);
syncMenu();

const track = document.querySelector('.review-track');
const originals = [...track.children];
function appendCycle() {
  for (const card of originals) {
    const copy = card.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelectorAll('a').forEach(link => { link.tabIndex = -1; });
    track.append(copy);
  }
}
appendCycle();

let cycleWidth = 0;
let position = 0;
let renderedPosition = track.scrollLeft;
let previousTime = 0;
let touching = false;
let mouseOver = false;
const reviewsHover = matchMedia('(hover: hover) and (pointer: fine)');
let visible = false;
let resumeReviewsAt = 0;

function measure() {
  cycleWidth = track.children[originals.length].getBoundingClientRect().left - originals[0].getBoundingClientRect().left;
  if (cycleWidth <= 0) return;
  while (track.scrollWidth - track.clientWidth < cycleWidth) appendCycle();
  position = renderedPosition = track.scrollLeft;
}
function animate(time) {
  const elapsed = Math.min(time - previousTime, 50);
  previousTime = time;
  if (track.scrollLeft !== renderedPosition) {
    position = renderedPosition = track.scrollLeft;
    resumeReviewsAt = reviewsHover.matches ? time + 1800 : 0;
  }
  if (cycleWidth > 0 && visible && !document.hidden &&
      (!reviewsHover.matches || (!touching && !mouseOver && time >= resumeReviewsAt && !track.matches(':focus-within')))) {
    const speed = reducedMotion.matches ? 0.018 : 0.04;
    position = ((position + elapsed * speed) % cycleWidth + cycleWidth) % cycleWidth;
    track.scrollLeft = position;
    renderedPosition = track.scrollLeft;
  }
  requestAnimationFrame(animate);
}
function updateTouch(event) {
  if (!reviewsHover.matches) return;
  touching = event.targetTouches.length > 0;
  resumeReviewsAt = performance.now() + 1800;
}
for (const type of ['touchstart', 'touchend', 'touchcancel']) {
  track.addEventListener(type, updateTouch, { passive: true });
}
track.addEventListener('pointerenter', event => { mouseOver = reviewsHover.matches && event.pointerType === 'mouse'; });
track.addEventListener('pointerleave', () => { mouseOver = false; });
reviewsHover.addEventListener('change', () => { mouseOver = touching = false; resumeReviewsAt = 0; });
new ResizeObserver(measure).observe(track);
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(track);
measure();
requestAnimationFrame(animate);

let certificates = [];
const viewer = document.querySelector('.certificate-viewer');
const viewerImage = viewer.querySelector('.viewer-image');
const viewerDocument = viewer.querySelector('.viewer-document');
const viewerStage = viewer.querySelector('.viewer-stage');
const viewerLoading = viewer.querySelector('.viewer-loading');
const viewerError = viewer.querySelector('.viewer-error');
const viewerReset = viewer.querySelector('.viewer-reset');
let certificateIndex = 0;
let viewerScale = 1;
let viewerX = 0;
let viewerY = 0;
let viewerWidth = 0;
let viewerHeight = 0;
let viewerNaturalWidth = 0;
let viewerNaturalHeight = 0;
let viewerCorrection;
let viewerLoadId = 0;
let viewerOpener;
let viewerScroll;
let viewerGesture;
let viewerLastTap;
const viewerPointers = new Map();
const viewerZoomButtons = [...viewer.querySelectorAll('[data-zoom]')];

function renderViewer() {
  const limitX = Math.max(0, (viewerWidth * viewerScale - viewerStage.clientWidth) / 2);
  const limitY = Math.max(0, (viewerHeight * viewerScale - viewerStage.clientHeight) / 2);
  viewerX = Math.max(-limitX, Math.min(limitX, viewerX));
  viewerY = Math.max(-limitY, Math.min(limitY, viewerY));
  viewerDocument.style.transform = `translate(-50%, -50%) translate(${viewerX}px, ${viewerY}px) scale(${viewerScale})`;
  viewerStage.classList.toggle('is-zoomed', viewerScale > 1);
  viewerReset.textContent = Math.round(viewerScale * 100) + '%';
  viewerZoomButtons.forEach(button => {
    button.disabled = !viewerNaturalWidth ||
      (button.dataset.zoom === 'out' && viewerScale <= 1) ||
      (button.dataset.zoom === 'in' && viewerScale >= 4);
  });
}
function fitViewer() {
  if (!viewer.open || !viewerNaturalWidth) return;
  const room = 24;
  const fit = Math.min((viewerStage.clientWidth - room) / viewerNaturalWidth,
    (viewerStage.clientHeight - room) / viewerNaturalHeight, 1);
  viewerWidth = Math.max(1, viewerNaturalWidth * fit);
  viewerHeight = Math.max(1, viewerNaturalHeight * fit);
  viewerDocument.style.width = viewerWidth + 'px';
  viewerDocument.style.height = viewerHeight + 'px';
  if (viewerCorrection) {
    const { width, height, left, top, rotation } = viewerCorrection;
    viewerImage.style.width = width * fit + 'px';
    viewerImage.style.height = height * fit + 'px';
    viewerImage.style.left = -left * fit + 'px';
    viewerImage.style.top = -top * fit + 'px';
    viewerImage.style.transformOrigin = `${(left + viewerNaturalWidth / 2) * fit}px ${(top + viewerNaturalHeight / 2) * fit}px`;
    viewerImage.style.transform = `rotate(${rotation}deg)`;
  }
  renderViewer();
}
function zoomViewer(scale, anchor = { x: 0, y: 0 }) {
  if (!viewerNaturalWidth) return;
  const next = Math.max(1, Math.min(4, scale));
  viewerX = anchor.x - (anchor.x - viewerX) * next / viewerScale;
  viewerY = anchor.y - (anchor.y - viewerY) * next / viewerScale;
  viewerScale = next;
  renderViewer();
}
function resetViewerGesture() {
  viewerPointers.clear();
  viewerGesture = undefined;
  viewerLastTap = undefined;
  viewerStage.classList.remove('is-dragging');
}
function showCertificate(index) {
  if (!certificates.length) return;
  resetViewerGesture();
  certificateIndex = (index + certificates.length) % certificates.length;
  const link = certificates[certificateIndex];
  const name = link.dataset.title || link.textContent.trim();
  viewerScale = 1;
  viewerX = viewerY = 0;
  viewerNaturalWidth = viewerNaturalHeight = 0;
  viewerCorrection = undefined;
  viewerDocument.classList.remove('is-corrected');
  for (const property of ['width', 'height', 'left', 'top', 'transform-origin', 'transform']) viewerImage.style.removeProperty(property);
  viewerDocument.hidden = true;
  viewerLoading.hidden = false;
  viewerError.hidden = true;
  viewerStage.setAttribute('aria-busy', 'true');
  viewerImage.alt = name;
  viewer.querySelector('#viewer-title').textContent = name;
  viewer.querySelector('#viewer-title').title = name;
  viewer.querySelector('.viewer-owner').textContent = link.closest('li').querySelector('h3').textContent;
  viewer.querySelector('.viewer-nav span').textContent = (certificateIndex + 1) + ' из ' + certificates.length;
  viewer.querySelector('.viewer-nav').hidden = certificates.length < 2;
  renderViewer();
  const loadId = ++viewerLoadId;
  const image = new Image();
  image.onload = async () => {
    if (loadId !== viewerLoadId || !viewer.open) return;
    viewerImage.src = image.src;
    try {
      await viewerImage.decode();
    } catch {
      if (loadId !== viewerLoadId || !viewer.open) return;
      viewerLoading.hidden = true;
      viewerError.hidden = false;
      viewerStage.setAttribute('aria-busy', 'false');
      return;
    }
    if (loadId !== viewerLoadId || !viewer.open) return;
    viewerNaturalWidth = image.naturalWidth;
    viewerNaturalHeight = image.naturalHeight;
    if (link.dataset.crop || link.dataset.rotation) {
      // Display-only crop and rotation keep the original scan unchanged.
      const crop = (link.dataset.crop || '0 0 0 0').split(/\s+/).map(Number);
      const rotation = Number(link.dataset.rotation || 0);
      if (crop.length === 4 && crop.every(value => Number.isFinite(value) && value >= 0 && value < .45) && Number.isFinite(rotation)) {
        const [left, top, right, bottom] = crop;
        viewerCorrection = { width: image.naturalWidth, height: image.naturalHeight,
          left: left * image.naturalWidth, top: top * image.naturalHeight, rotation };
        viewerNaturalWidth *= 1 - left - right;
        viewerNaturalHeight *= 1 - top - bottom;
        viewerDocument.classList.add('is-corrected');
      }
    }
    viewerLoading.hidden = true;
    viewerDocument.hidden = false;
    viewerStage.setAttribute('aria-busy', 'false');
    fitViewer();
  };
  image.onerror = () => {
    if (loadId !== viewerLoadId || !viewer.open) return;
    viewerLoading.hidden = true;
    viewerError.hidden = false;
    viewerStage.setAttribute('aria-busy', 'false');
  };
  image.src = link.href;
}

const viewerSheetMedia = matchMedia('(max-width: 740px), (max-height: 540px)');
let viewerClosing = false;
let viewerSheetDrag;
async function closeCertificateViewer() {
  if (!viewer.open || viewerClosing) return;
  viewerClosing = true;
  viewer.classList.add('is-closing');
  const animation = viewer.getAnimations().find(item => item.animationName === 'request-sheet-out');
  if (animation) await animation.finished.catch(() => {});
  viewer.close();
}
viewer.addEventListener('cancel', event => {
  event.preventDefault();
  void closeCertificateViewer();
});
for (const surface of [viewer.querySelector('.viewer-grip'), viewer.querySelector('.viewer-heading')]) {
  surface.addEventListener('pointerdown', event => {
    if (!viewerSheetMedia.matches || viewerClosing || event.target.closest('button, a') || event.button !== 0) return;
    viewer.getAnimations().forEach(animation => animation.cancel());
    viewerSheetDrag = { id: event.pointerId, y: event.clientY, time: performance.now(), distance: 0 };
    surface.setPointerCapture(event.pointerId);
  });
  surface.addEventListener('pointermove', event => {
    if (viewerSheetDrag?.id !== event.pointerId) return;
    viewerSheetDrag.distance = Math.max(0, event.clientY - viewerSheetDrag.y);
    viewer.style.transform = `translateY(${viewerSheetDrag.distance}px)`;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(type, event => {
    if (viewerSheetDrag?.id !== event.pointerId) return;
    const drag = viewerSheetDrag;
    viewerSheetDrag = undefined;
    if (type === 'pointerup' && (drag.distance > 80 || (drag.distance > 35 && drag.distance / (performance.now() - drag.time) > .6))) {
      void closeCertificateViewer();
    } else {
      if (!reducedMotion.matches) viewer.animate([{ transform: viewer.style.transform }, { transform: 'translateY(0)' }], { duration: 180, easing: 'ease-out' });
      viewer.style.removeProperty('transform');
    }
  });
}

document.querySelectorAll('.documents').forEach(group => {
  const links = [...group.querySelectorAll('a[href$=".webp"]')];
  links.forEach((link, index) => {
    link.addEventListener('click', event => {
      if (!viewer.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      certificates = links;
      viewerOpener = link;
      viewerScroll = window.scrollY;
      viewerClosing = false;
      viewer.style.removeProperty('transform');
      viewer.showModal();
      showCertificate(index);
    });
  });
});
viewer.querySelector('.viewer-close').addEventListener('click', () => void closeCertificateViewer());
viewer.addEventListener('close', () => {
  viewerClosing = false;
  viewer.classList.remove('is-closing');
  viewerSheetDrag = undefined;
  viewer.style.removeProperty('transform');
  ++viewerLoadId;
  resetViewerGesture();
  window.scrollTo({ top: viewerScroll, behavior: 'instant' });
  viewerOpener?.focus({ preventScroll: true });
});
viewer.addEventListener('click', event => {
  if (event.target !== viewer) return;
  const rect = viewer.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) void closeCertificateViewer();
});
viewer.querySelector('.viewer-retry').addEventListener('click', () => showCertificate(certificateIndex));
viewer.querySelectorAll('[data-step]').forEach(button => {
  button.addEventListener('click', () => showCertificate(certificateIndex + Number(button.dataset.step)));
});
viewerZoomButtons.forEach(button => {
  button.addEventListener('click', () => zoomViewer(button.dataset.zoom === 'reset' ? 1 : viewerScale + (button.dataset.zoom === 'in' ? .5 : -.5)));
});
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    if (certificates.length > 1) showCertificate(certificateIndex + (event.key === 'ArrowLeft' ? -1 : 1));
  } else if (['+', '=', '-', '0'].includes(event.key)) {
    event.preventDefault();
    zoomViewer(event.key === '0' ? 1 : viewerScale + (event.key === '-' ? -.5 : .5));
  }
});
function viewerPoint(event) {
  const rect = viewerStage.getBoundingClientRect();
  return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
}
function startViewerGesture() {
  const points = [...viewerPointers.values()];
  if (!points.length) return;
  const a = points[0], b = points[1];
  viewerGesture = { x: viewerX, y: viewerY, scale: viewerScale, start: a,
    moved: false, pinched: !!b, time: performance.now(),
    midpoint: b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a,
    distance: b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : 0 };
}
viewerStage.addEventListener('pointerdown', event => {
  if (!viewerNaturalWidth || (event.pointerType === 'mouse' && event.button !== 0) || event.target.closest('button')) return;
  viewerPointers.set(event.pointerId, viewerPoint(event));
  viewerStage.setPointerCapture(event.pointerId);
  startViewerGesture();
});
viewerStage.addEventListener('pointermove', event => {
  if (!viewerPointers.has(event.pointerId) || !viewerGesture) return;
  viewerPointers.set(event.pointerId, viewerPoint(event));
  const points = [...viewerPointers.values()];
  const a = points[0], b = points[1], g = viewerGesture;
  if (b) {
    if (!g.distance) { startViewerGesture(); return; }
    const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    viewerScale = Math.max(1, Math.min(4, g.scale * Math.hypot(a.x - b.x, a.y - b.y) / g.distance));
    viewerX = midpoint.x - (g.midpoint.x - g.x) * viewerScale / g.scale;
    viewerY = midpoint.y - (g.midpoint.y - g.y) * viewerScale / g.scale;
    g.moved = true;
  } else {
    const dx = a.x - g.start.x, dy = a.y - g.start.y;
    if (Math.hypot(dx, dy) > 8) g.moved = true;
    if (viewerScale > 1) { viewerX = g.x + dx; viewerY = g.y + dy; }
  }
  viewerStage.classList.toggle('is-dragging', viewerScale > 1 && g.moved);
  renderViewer();
});
function finishViewerPointer(event) {
  if (!viewerPointers.has(event.pointerId)) return;
  const g = viewerGesture, point = viewerPoint(event);
  viewerPointers.delete(event.pointerId);
  if (event.type === 'pointercancel' || event.type === 'lostpointercapture') {
    resetViewerGesture(); return;
  }
  if (viewerPointers.size) {
    startViewerGesture();
    viewerGesture.pinched = true;
    return;
  }
  viewerStage.classList.remove('is-dragging');
  viewerGesture = undefined;
  if (!g || g.pinched) { viewerLastTap = undefined; return; }
  const dx = point.x - g.start.x, dy = point.y - g.start.y;
  if (viewerScale === 1 && Math.abs(dx) > 60 && Math.abs(dy) < Math.abs(dx) * .65 && performance.now() - g.time < 700) {
    if (certificates.length > 1) showCertificate(certificateIndex + (dx < 0 ? 1 : -1));
    viewerLastTap = undefined;
  } else if (!g.moved && performance.now() - g.time < 350) {
    const now = performance.now();
    if (viewerLastTap && now - viewerLastTap.time < 320 && Math.hypot(point.x - viewerLastTap.x, point.y - viewerLastTap.y) < 32) {
      zoomViewer(viewerScale > 1 ? 1 : 2.5, point);
      viewerLastTap = undefined;
    } else viewerLastTap = { ...point, time: now };
  } else viewerLastTap = undefined;
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) viewerStage.addEventListener(type, finishViewerPointer);
viewerStage.addEventListener('wheel', event => {
  if (!viewerNaturalWidth) return;
  if (event.ctrlKey || event.metaKey) {
    event.preventDefault();
    zoomViewer(viewerScale * Math.exp(-event.deltaY * .01), viewerPoint(event));
  } else if (viewerScale > 1) {
    event.preventDefault();
    viewerX -= event.deltaX;
    viewerY -= event.deltaY;
    renderViewer();
  }
}, { passive: false });
new ResizeObserver(fitViewer).observe(viewerStage);

document.querySelectorAll('.gallery-card').forEach(card => {
  const dialog = document.getElementById(card.getAttribute('aria-controls'));
  card.addEventListener('click', () => dialog.showModal());
  dialog.querySelectorAll('.product-section-link').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      dialog.close();
      const target = document.getElementById(link.hash.slice(1));
      if (target instanceof HTMLDetailsElement) target.open = true;
    });
  });
});

const slider = document.querySelector('.banner-slider');
const banners = [...slider.querySelectorAll('.banner-copy')];
const indicators = [...slider.querySelectorAll('.banner-dot')];
const scenes = [...slider.querySelectorAll('.banner-scene')];
const bannerActionGroup = slider.querySelector('.banner-actions');
const bannerActions = [...bannerActionGroup.querySelectorAll('.banner-action')];
let bannerIndex = 0;
let bannerTimer;
let bannerSwipe;

function showBanner(index) {
  if (index !== bannerIndex) {
    scenes.forEach((scene, i) => {
      scene.classList.toggle('is-previous', i === bannerIndex);
      scene.classList.toggle('is-active', i === index);
    });
  }
  bannerIndex = index;
  bannerActions.forEach(action => {
    const active = action.dataset.action === banners[index].dataset.action;
    action.inert = !active;
    action.setAttribute('aria-hidden', String(!active));
  });
  banners.forEach((banner, i) => {
    banner.inert = i !== index;
    banner.setAttribute('aria-hidden', String(i !== index));
    indicators[i].toggleAttribute('aria-current', i === index);
    if (i === index) indicators[i].setAttribute('aria-current', 'true');
  });
}
function scheduleBanner() {
  clearTimeout(bannerTimer);
  if (!bannerSwipe && !document.hidden &&
      !banners[bannerIndex].contains(document.activeElement) &&
      !bannerActionGroup.contains(document.activeElement)) {
    bannerTimer = setTimeout(() => {
      showBanner((bannerIndex + 1) % banners.length);
      scheduleBanner();
    }, 5000);
  }
}
indicators.forEach((button, index) => button.addEventListener('click', () => {
  showBanner(index);
  scheduleBanner();
}));
slider.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch' || !event.isPrimary || event.target.closest('a, button')) return;
  bannerSwipe = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
  scheduleBanner();
});
slider.addEventListener('pointerup', event => {
  if (bannerSwipe?.pointer !== event.pointerId) return;
  const dx = event.clientX - bannerSwipe.x;
  const dy = event.clientY - bannerSwipe.y;
  bannerSwipe = undefined;
  if (Math.abs(dx) >= 42 && Math.abs(dx) > 1.35 * Math.abs(dy)) {
    const step = dx < 0 ? 1 : -1;
    showBanner((bannerIndex + step + banners.length) % banners.length);
  }
  scheduleBanner();
});
slider.addEventListener('pointercancel', event => {
  if (bannerSwipe?.pointer !== event.pointerId) return;
  bannerSwipe = undefined;
  scheduleBanner();
});
slider.addEventListener('focusin', scheduleBanner);
slider.addEventListener('focusout', () => queueMicrotask(scheduleBanner));
document.addEventListener('visibilitychange', scheduleBanner);
showBanner(0);
banners.forEach(banner => { banner.hidden = false; });
slider.classList.add('is-ready');
slider.querySelector('.banner-controls').hidden = false;
scheduleBanner();

// Keep the content mounted until the closing animation has finished.
document.querySelectorAll('details.lens-detail').forEach(details => {
  const summary = details.querySelector(':scope > summary');
  let animation;
  let expanded = details.open;

  const finish = () => {
    details.open = expanded;
    details.classList.remove('is-animating', 'is-collapsing');
    animation?.cancel();
    animation = undefined;
  };

  summary.addEventListener('click', event => {
    if (reducedMotion.matches) return;
    event.preventDefault();

    const startHeight = details.getBoundingClientRect().height;
    expanded = animation ? !expanded : !details.open;
    animation?.cancel();

    details.open = expanded;
    const endHeight = details.getBoundingClientRect().height;
    details.open = true;
    details.classList.add('is-animating');
    details.classList.toggle('is-collapsing', !expanded);

    animation = details.animate(
      [{ height: startHeight + 'px' }, { height: endHeight + 'px' }],
      { duration: 300, easing: 'cubic-bezier(.22, 1, .36, 1)' }
    );
    animation.onfinish = finish;
  });

  window.addEventListener('resize', () => {
    if (animation) finish();
  });
  reducedMotion.addEventListener('change', () => {
    if (animation) finish();
  });
});
