const requestSheet = document.getElementById('request-sheet');
const requestForm = document.getElementById('request-form');
const requestStatus = document.getElementById('request-status');
const phoneLayout = matchMedia('(max-width: 740px)');
const compactLayout = matchMedia('(max-width: 1200px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('[data-request]').forEach(button => {
  button.addEventListener('click', event => {
    event.preventDefault();
    requestForm.hidden = false;
    requestStatus.hidden = true;
    requestSheet.showModal();
    if (!phoneLayout.matches) requestForm.elements.name.focus();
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
requestForm.elements.phone.addEventListener('input', event => event.target.setCustomValidity(''));
requestForm.addEventListener('submit', event => {
  event.preventDefault();
  const phone = requestForm.elements.phone;
  const digits = phone.value.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15 || !/^[+\d\s().-]+$/.test(phone.value)) {
    phone.setCustomValidity('Проверьте номер телефона.');
    phone.reportValidity();
    return;
  }
  requestForm.reset();
  requestForm.hidden = true;
  requestStatus.hidden = false;
  requestStatus.focus();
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
    resumeReviewsAt = time + 1800;
  }
  if (cycleWidth > 0 && visible && !document.hidden && !touching && !mouseOver &&
      time >= resumeReviewsAt && !track.matches(':focus-within')) {
    const speed = reducedMotion.matches ? 0.018 : 0.04;
    position = ((position + elapsed * speed) % cycleWidth + cycleWidth) % cycleWidth;
    track.scrollLeft = position;
    renderedPosition = track.scrollLeft;
  }
  requestAnimationFrame(animate);
}
function updateTouch(event) {
  touching = event.targetTouches.length > 0;
  resumeReviewsAt = performance.now() + 1800;
}
for (const type of ['touchstart', 'touchend', 'touchcancel']) {
  track.addEventListener(type, updateTouch, { passive: true });
}
track.addEventListener('pointerenter', event => { mouseOver = event.pointerType === 'mouse'; });
track.addEventListener('pointerleave', () => { mouseOver = false; });
new ResizeObserver(measure).observe(track);
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(track);
measure();
requestAnimationFrame(animate);

const certificates = [...document.querySelectorAll('#certificates a')];
const viewer = document.querySelector('.certificate-viewer');
const viewerImage = viewer.querySelector('.viewer-image');
let certificateIndex = 0;

function showCertificate(index) {
  certificateIndex = (index + certificates.length) % certificates.length;
  const link = certificates[certificateIndex];
  const name = link.dataset.title || link.querySelector('img').alt;
  viewerImage.src = link.href;
  viewerImage.alt = name;
  viewer.querySelector('.viewer-heading strong').textContent = name;
  viewer.querySelector('.viewer-nav span').textContent = (certificateIndex + 1) + ' из ' + certificates.length;
}

certificates.forEach((link, index) => {
  link.addEventListener('click', event => {
    if (!viewer.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showCertificate(index);
    viewer.showModal();
  });
});
viewer.querySelector('.viewer-close').addEventListener('click', () => viewer.close());
viewer.querySelectorAll('[data-step]').forEach(button => {
  button.addEventListener('click', () => showCertificate(certificateIndex + Number(button.dataset.step)));
});
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showCertificate(certificateIndex + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});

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
const playButton = slider.querySelector('.banner-play');
const scenes = [...slider.querySelectorAll('.banner-scene')];
let bannerIndex = 0;
let bannerPlaying = true;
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
  banners.forEach((banner, i) => {
    banner.inert = i !== index;
    banner.setAttribute('aria-hidden', String(i !== index));
    indicators[i].toggleAttribute('aria-current', i === index);
    if (i === index) indicators[i].setAttribute('aria-current', 'true');
  });
}
function scheduleBanner() {
  clearTimeout(bannerTimer);
  if (bannerPlaying && !bannerSwipe && !document.hidden && !banners[bannerIndex].contains(document.activeElement)) {
    bannerTimer = setTimeout(() => {
      showBanner((bannerIndex + 1) % banners.length);
      scheduleBanner();
    }, 7000);
  }
}
function setBannerPlaying(value) {
  bannerPlaying = value;
  playButton.classList.toggle('is-paused', !value);
  playButton.setAttribute('aria-label', value ? 'Приостановить смену баннеров' : 'Продолжить смену баннеров');
  scheduleBanner();
}
indicators.forEach((button, index) => button.addEventListener('click', () => {
  showBanner(index);
  scheduleBanner();
}));
playButton.addEventListener('click', () => setBannerPlaying(!bannerPlaying));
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
setBannerPlaying(bannerPlaying);

// Reveal the repaired pair as the centre of the photo crosses the viewport.
const repairDemo = document.querySelector('.repair-demo');
if (repairDemo) {
  let frame = 0;
  const updateRepair = () => {
    frame = 0;
    const rect = repairDemo.getBoundingClientRect();
    const centre = (rect.top + rect.height / 2) / window.innerHeight;
    const progress = Math.min(1, Math.max(0, (.77 - centre) / .44));
    repairDemo.style.setProperty('--progress', progress);
    repairDemo.style.setProperty('--edge', (progress * 112 - 6) + '%');
  };
  const scheduleRepair = () => {
    if (!frame) frame = requestAnimationFrame(updateRepair);
  };
  const visibility = new IntersectionObserver(([entry]) => {
    window.removeEventListener('scroll', scheduleRepair);
    window.removeEventListener('resize', scheduleRepair);
    if (entry.isIntersecting && !reducedMotion.matches) {
      window.addEventListener('scroll', scheduleRepair, { passive: true });
      window.addEventListener('resize', scheduleRepair);
      scheduleRepair();
    }
  }, { rootMargin: '150px' });
  const syncRepair = () => {
    visibility.disconnect();
    window.removeEventListener('scroll', scheduleRepair);
    window.removeEventListener('resize', scheduleRepair);
    repairDemo.classList.toggle('is-scrolling', !reducedMotion.matches);
    if (!reducedMotion.matches) visibility.observe(repairDemo);
  };
  reducedMotion.addEventListener('change', syncRepair);
  syncRepair();
}
