import { createPainter, createStillPainter, lastEmergenceFrame, lastFrame, lastTilleringFrame } from './sequence.js';

const chapters = [
  {
    span: lastFrame + 1, entry: 0, code: 'BBCH 00–06',
    details: [
      { start: 0, target: 0, label: 'Набухание', text: 'Зерновка поглощает воду и увеличивается в объёме.' },
      { start: 52, target: 72, label: 'Появление корешка', text: 'У зародышевого конца становится виден кончик корешка.' },
      { start: 89, target: lastFrame, label: 'Выход корешка', text: 'Зародышевый корешок выходит из зерновки и удлиняется.' },
    ],
  },
  {
    span: lastEmergenceFrame + 1, entry: 88, code: 'BBCH 07–11',
    details: [
      { start: 0, target: 67, label: 'Колеоптиль', text: 'Колеоптиль растёт вверх, пока зародышевый корень продолжает удлиняться.' },
      { start: 74, target: 88, label: 'Всход', text: 'Колеоптиль вытягивается к поверхности почвы.' },
      { start: 94, target: lastEmergenceFrame, label: 'Первый лист', text: 'Из колеоптиля выходит и вытягивается первый зелёный лист.' },
    ],
  },
  {
    span: lastTilleringFrame + 1, entry: 97, code: 'BBCH 11–22',
    details: [
      { start: 0, target: 57, label: 'Листья', text: 'Первый лист уже раскрылся. На главном побеге развиваются следующие листья.' },
      { start: 73, target: 97, label: 'Первый боковой', text: 'Из узла кущения у основания начинает расти первый боковой побег.' },
      { start: 105, target: lastTilleringFrame, label: 'Два боковых', text: 'Из того же узла выходит второй боковой побег. Оба побега продолжают расти.' },
    ],
  },
  { span: 36, entry: 0, code: 'BBCH 39', asset: 'stem', text: 'Междоузлия удлинились, флаговый лист полностью раскрылся.' },
  { span: 36, entry: 0, code: 'BBCH 61', asset: 'heading', text: 'Колос вышел из влагалища флагового листа, видны первые пыльники.' },
  { span: 36, entry: 0, code: 'BBCH 89', asset: 'ripeness', text: 'Пшеница достигла полной спелости. На кадре видно всё зрелое растение.' },
];

let totalFrames = 0;
for (const chapter of chapters) {
  chapter.start = totalFrames;
  totalFrames += chapter.span;
}
const end = totalFrames - 1;

const sequence = document.querySelector('.sequence');
const screen = document.querySelector('.sequence-screen');
const canvas = document.querySelector('.macro-canvas');
const poster = document.querySelector('.macro-poster');
const progress = document.querySelector('.phase-progress');
const phaseCode = document.querySelector('.phase-code');
const phaseText = document.querySelector('.phase-text');
const detailNav = document.querySelector('.detail-nav');
const status = document.querySelector('.load-status');
const buttons = [...document.querySelectorAll('[data-chapter]')];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const painters = new Map();
const pendingPainters = new Map();
const motionLoaders = new Map();
let currentFrame = 0;
let currentChapter = -1;
let currentDetail = -1;
let pendingFrame = 0;

function scrollDistance() {
  return Math.max(0, sequence.offsetHeight - screen.offsetHeight);
}

function loadChapter(index) {
  if (painters.has(index) || pendingPainters.has(index)) return;

  const chapter = chapters[index];
  const loadMotion = motionLoaders.get(index);
  const load = loadMotion ? loadMotion() : createStillPainter(canvas, chapter.asset);
  pendingPainters.set(index, load);
  load.then(painter => {
    painters.set(index, painter);
    if (currentChapter === index) render(currentFrame);
  }, () => {
    if (currentChapter !== index) return;
    status.textContent = 'Кадр главы не загрузился. Выберите главу ещё раз, чтобы повторить.';
    status.hidden = false;
  }).finally(() => pendingPainters.delete(index));
}

function render(frame) {
  currentFrame = frame;
  const chapterIndex = chapters.findLastIndex(({ start }) => frame >= start);
  const chapter = chapters[chapterIndex];
  const localFrame = frame - chapter.start;
  const painter = painters.get(chapterIndex);
  progress.style.setProperty('--progress', frame / end);

  if (currentChapter !== chapterIndex) {
    buttons[currentChapter]?.removeAttribute('aria-current');
    buttons[chapterIndex].setAttribute('aria-current', 'step');
    currentChapter = chapterIndex;
    currentDetail = -1;
    phaseCode.textContent = chapter.details ? chapter.code : `${chapter.code} · Опорный кадр`;
    updateDetailButtons(chapter);
  }
  if (chapter.details) {
    const detailIndex = chapter.details.findLastIndex(({ start }) => localFrame >= start);
    if (currentDetail !== detailIndex) {
      detailNav.children[currentDetail]?.removeAttribute('aria-current');
      detailNav.children[detailIndex].setAttribute('aria-current', 'step');
      phaseText.textContent = chapter.details[detailIndex].text;
      currentDetail = detailIndex;
    }
  } else {
    phaseText.textContent = chapter.text;
  }

  if (painter) {
    painter(localFrame);
    status.hidden = true;
  } else {
    status.textContent = 'Загружается кадр главы…';
    status.hidden = false;
    loadChapter(chapterIndex);
  }

  if (chapterIndex < chapters.length - 1 && localFrame / chapter.span >= 0.62) {
    loadChapter(chapterIndex + 1);
  }
}

function updateDetailButtons(chapter) {
  detailNav.replaceChildren();
  detailNav.setAttribute('aria-hidden', String(!chapter.details));
  for (const detail of chapter.details ?? []) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = detail.label;
    button.addEventListener('click', () => goToFrame(chapter.start + detail.target));
    detailNav.append(button);
  }
}

function syncScroll() {
  pendingFrame = 0;
  const distance = scrollDistance();
  if (reducedMotion.matches || distance === 0) return;

  const ratio = Math.min(1, Math.max(0, -sequence.getBoundingClientRect().top / distance));
  const frame = Math.round(ratio * end);
  if (frame !== currentFrame) render(frame);
}

function scheduleScroll() {
  if (!pendingFrame) pendingFrame = requestAnimationFrame(syncScroll);
}

function goToFrame(target) {
  if (!reducedMotion.matches) {
    const top = window.scrollY + sequence.getBoundingClientRect().top;
    window.scrollTo({ top: top + scrollDistance() * target / end, behavior: 'instant' });
  }
  render(target);
}

function resizeCanvas() {
  const display = canvas.getBoundingClientRect();
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  const width = Math.min(1200, Math.ceil(Math.min(display.width, display.height * 1.5) * scale));
  if (!width || canvas.width === width) return;
  canvas.width = width;
  canvas.height = Math.round(width / 1.5);
  render(currentFrame);
}

async function initialize() {
  try {
    const painter = await createPainter(canvas);
    painters.set(0, painter.paintGermination);
    motionLoaders.set(1, painter.prepareEmergence);
    motionLoaders.set(2, painter.prepareTillering);
  } catch {
    status.textContent = 'Макрокадры не загрузились. Обновите страницу для повторной попытки.';
    status.hidden = false;
    return;
  }

  canvas.hidden = false;
  resizeCanvas();
  render(0);
  poster.hidden = true;
  sequence.classList.add('is-ready');

  for (const [index, button] of buttons.entries()) {
    button.disabled = false;
    button.addEventListener('click', () => goToFrame(chapters[index].start + chapters[index].entry));
  }

  const observer = new ResizeObserver(() => {
    resizeCanvas();
    scheduleScroll();
  });
  observer.observe(screen);
  window.addEventListener('scroll', scheduleScroll, { passive: true });
  reducedMotion.addEventListener('change', scheduleScroll);
  syncScroll();
}

initialize();
