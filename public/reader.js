const total = 36;
const book = document.querySelector('#book');
const stage = document.querySelector('.stage');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const count = document.querySelector('#page-count');
const help = document.querySelector('#reader-help');
const controls = document.querySelector('.controls');
const reader = document.querySelector('.reader');
const fullscreen = document.querySelector('.fullscreen');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const images = [book.querySelector('img')];
const pendingImages = new Map();
let preparingTurn = false;

for (let page = 2; page <= total; page++) {
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  const picture = document.createElement('picture');
  const source = document.createElement('source');
  const filename = String(page).padStart(2, '0') + '.webp';
  source.media = '(min-width: 772px)';
  source.dataset.srcset = 'pages-hd/' + filename;
  const image = document.createElement('img');
  image.dataset.src = 'pages/' + filename;
  image.alt = 'Página ' + page + ' de la revista';
  image.width = 1390;
  image.height = 983;
  image.draggable = false;
  image.decoding = 'async';
  images.push(image);
  picture.append(source, image);
  sheet.append(picture);
  book.append(sheet);
}

const flip = new St.PageFlip(book, {
  width: 842,
  height: 595,
  size: 'stretch',
  minWidth: 370,
  maxWidth: 680,
  minHeight: 70,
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

function preparePage(page) {
  const image = images[page - 1];
  if (!pendingImages.has(page)) {
    const source = image.previousElementSibling;
    if (!image.hasAttribute('src')) {
      source.srcset = source.dataset.srcset;
      image.src = image.dataset.src;
    }
    pendingImages.set(page, image.decode().catch(error => {
      if (image.dataset.src) {
        source.removeAttribute('srcset');
        image.removeAttribute('src');
      }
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
  fullscreen.hidden = false;
});
flip.on('flip', refreshSpread);
flip.on('changeOrientation', refreshSpread);
flip.loadFromHTML(book.querySelectorAll('.sheet'));
// PageFlip marks standalone covers as hard. Keep the layout with flexible paper.
// Let narrow phones fit below the library's orientation breakpoint.
book.style.minWidth = '0';
flip.update();
flip.getPage(0).setDensity('soft');
flip.getPage(total - 1).setDensity('soft');

// The final spread has no paper beneath the turning sheet. Use the engine's
// exposed-area polygon to cut that part out of the outgoing page itself.
const pages = flip.getPageCollection();
const renderer = flip.getRender();
const getBottomPage = pages.getBottomPage.bind(pages);
const cover = flip.getPage(0);
const emptyPage = new cover.constructor(renderer, document.createElement('div'), 'soft');
let outgoingCoverSide;

emptyPage.draw = () => {
  const bounds = renderer.getRect();
  const left = parseFloat(outgoingCoverSide.style.left);
  const edge = (value, extent) => value < 0.1 ? value - 1 : value > extent - 0.1 ? value + 1 : value;
  const exposed = emptyPage.state.area.filter(Boolean).map(point => {
    const { x, y } = renderer.convertToGlobal(point);
    return edge(x - left, bounds.pageWidth) + 'px ' + edge(y - bounds.top, bounds.height) + 'px';
  });
  if (exposed.length < 3) return;
  outgoingCoverSide.style.clipPath =
    'polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ' +
    exposed.join(', ') + ', ' + exposed[0] + ', 0 0)';
};

pages.getBottomPage = direction => {
  const bottom = getBottomPage(direction);
  if (flip.getOrientation() === 'landscape' && bottom === pages.getFlippingPage(direction)) {
    const front = bottom === cover;
    outgoingCoverSide = flip.getPage(front ? 1 : total - 2).getElement();
    outgoingCoverSide.classList.add('sheet--outgoing');
    book.classList.add('turning-cover');
    return emptyPage;
  }
  return bottom;
};

flip.on('changeState', event => {
  if (event.data === 'read' && outgoingCoverSide) {
    outgoingCoverSide.classList.remove('sheet--outgoing');
    outgoingCoverSide = undefined;
    book.classList.remove('turning-cover');
  }
});

function syncFullscreen() {
  const active = document.fullscreenElement === reader || reader.classList.contains('expanded');
  fullscreen.querySelector('.fullscreen-label').textContent = active ? 'Salir de pantalla completa' : 'Pantalla completa';
  fullscreen.setAttribute('aria-pressed', String(active));
  document.body.classList.toggle('reader-expanded', active);
  requestAnimationFrame(() => flip.update());
}

fullscreen.addEventListener('click', async () => {
  if (document.fullscreenElement === reader) {
    await document.exitFullscreen();
  } else if (reader.classList.contains('expanded')) {
    reader.classList.remove('expanded');
  } else {
    try {
      await reader.requestFullscreen();
    } catch {
      reader.classList.add('expanded');
    }
  }
  syncFullscreen();
});
document.addEventListener('fullscreenchange', syncFullscreen);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && reader.classList.contains('expanded')) fullscreen.click();
});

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
