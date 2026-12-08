const total = 36;
const book = document.querySelector('#book');
const stage = document.querySelector('.stage');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const count = document.querySelector('#page-count');
const controls = document.querySelector('.controls');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const firstSheet = book.firstElementChild;

for (let page = 2; page <= total; page++) {
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  const image = document.createElement('img');
  image.src = 'pages/' + String(page).padStart(2, '0') + '.webp';
  image.alt = 'Página ' + page + ' de la revista';
  image.width = 1390;
  image.height = 983;
  image.draggable = false;
  image.decoding = 'async';
  image.loading = page <= 5 ? 'eager' : 'lazy';
  sheet.append(image);
  book.append(sheet);
}

firstSheet.dataset.density = 'hard';
book.lastElementChild.dataset.density = 'hard';

const flip = new St.PageFlip(book, {
  width: 842,
  height: 595,
  size: 'stretch',
  minWidth: 370,
  maxWidth: 680,
  minHeight: 150,
  maxHeight: 481,
  showCover: true,
  autoSize: false,
  usePortrait: true,
  useMouseEvents: false,
  showPageCorners: false,
  maxShadowOpacity: 0.45,
  flippingTime: 620,
});

function updateControls() {
  const page = flip.getCurrentPageIndex() + 1;
  const spread = flip.getOrientation() === 'landscape' && page > 1 && page < total;
  count.textContent = (spread ? page + '–' + (page + 1) : page) + ' / ' + total;
  previous.disabled = page === 1;
  next.disabled = page === total;
}

function turn(direction) {
  if (flip.getState() !== 'read') return;
  if (direction === 'next' && !next.disabled) {
    if (reducedMotion.matches) flip.turnToNextPage();
    else flip.flipNext();
  }
  if (direction === 'previous' && !previous.disabled) {
    if (reducedMotion.matches) flip.turnToPrevPage();
    else flip.flipPrev();
  }
}

flip.on('init', () => {
  updateControls();
  controls.hidden = false;
});
flip.on('flip', updateControls);
flip.on('changeOrientation', updateControls);
flip.loadFromHTML(book.querySelectorAll('.sheet'));

previous.addEventListener('click', () => turn('previous'));
next.addEventListener('click', () => turn('next'));
document.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  turn(event.key === 'ArrowLeft' ? 'previous' : 'next');
});

let drag;
stage.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  stage.setPointerCapture(event.pointerId);
  stage.classList.add('dragging');
});

function clearDrag(event) {
  if (event.pointerId !== drag?.id) return;
  drag = undefined;
  stage.classList.remove('dragging');
}

stage.addEventListener('pointerup', (event) => {
  if (event.pointerId !== drag?.id) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  clearDrag(event);
  if (Math.abs(dx) >= 34 && Math.abs(dx) > Math.abs(dy)) {
    turn(dx < 0 ? 'next' : 'previous');
  }
});
stage.addEventListener('pointercancel', clearDrag);
stage.addEventListener('lostpointercapture', clearDrag);
