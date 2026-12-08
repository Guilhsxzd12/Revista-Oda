const total = 36;
const book = document.querySelector('#book');
const stage = document.querySelector('.stage');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const count = document.querySelector('#page-count');
const help = document.querySelector('#reader-help');
const controls = document.querySelector('.controls');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const images = [book.querySelector('img')];
const pendingImages = new Map();
let preparingTurn = false;

for (let page = 2; page <= total; page++) {
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  const image = document.createElement('img');
  image.dataset.src = 'pages/' + String(page).padStart(2, '0') + '.webp';
  image.alt = 'Página ' + page + ' de la revista';
  image.width = 1390;
  image.height = 983;
  image.draggable = false;
  image.decoding = 'async';
  images.push(image);
  sheet.append(image);
  book.append(sheet);
}

const flip = new St.PageFlip(book, {
  width: 842,
  height: 595,
  size: 'stretch',
  minWidth: 100,
  maxWidth: 680,
  minHeight: 70,
  maxHeight: 481,
  showCover: true,
  autoSize: false,
  usePortrait: false,
  useMouseEvents: false,
  showPageCorners: false,
  maxShadowOpacity: 0.45,
  flippingTime: 620,
});

function updateControls() {
  const page = flip.getCurrentPageIndex() + 1;
  const spread = page > 1 && page < total;
  count.textContent = (spread ? page + '–' + (page + 1) : page) + ' / ' + total;
  previous.disabled = page === 1;
  next.disabled = page === total;
}

function preparePage(page) {
  const image = images[page - 1];
  if (!pendingImages.has(page)) {
    if (!image.hasAttribute('src')) image.src = image.dataset.src;
    pendingImages.set(page, image.decode().catch(error => {
      if (image.dataset.src) image.removeAttribute('src');
      throw error;
    }).finally(() => pendingImages.delete(page)));
  }
  return pendingImages.get(page);
}

function preparePages(first, last) {
  const loads = [];
  for (let page = Math.max(first, 1); page <= Math.min(last, total); page++) {
    loads.push(preparePage(page));
  }
  return Promise.all(loads);
}

function refreshSpread() {
  updateControls();
  const page = flip.getCurrentPageIndex() + 1;
  preparePages(page - 2, page + 3).catch(() => {
    // A failed preload can be retried when the reader reaches that spread.
  });
}

async function turn(direction) {
  const forward = direction === 'next';
  if (preparingTurn || flip.getState() !== 'read' || (forward ? next.disabled : previous.disabled)) return;

  preparingTurn = true;
  const page = flip.getCurrentPageIndex() + 1;
  try {
    await preparePages(forward ? page : page - 2, forward ? page + 3 : page + 1);
    help.textContent = 'Arrastrá hacia los lados para pasar las páginas.';
    if (forward) {
      if (reducedMotion.matches) flip.turnToNextPage();
      else flip.flipNext();
    } else {
      if (reducedMotion.matches) flip.turnToPrevPage();
      else flip.flipPrev();
    }
  } catch {
    help.textContent = 'No se pudo cargar la página. Volvé a intentar.';
  } finally {
    preparingTurn = false;
  }
}

flip.on('init', () => {
  refreshSpread();
  controls.hidden = false;
});
flip.on('flip', refreshSpread);
flip.loadFromHTML(book.querySelectorAll('.sheet'));
// PageFlip marks standalone covers as hard. Keep the layout with flexible paper.
flip.getPage(0).setDensity('soft');
flip.getPage(total - 1).setDensity('soft');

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
