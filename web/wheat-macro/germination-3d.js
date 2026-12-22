import { createGerminationScene } from './germination-scene.js';
import { bootingStart, flagLeafStart, headingStart, stemExtensionStart } from './growth-timing.js';
import { attachMacroOrbit } from './macro-orbit.js';

const stages = [
  { start: 0, target: 0, bbch: 'BBCH 00–03', text: 'Зерновка впитывает воду и набухает.' },
  { start: 0.234, target: 0.286, bbch: 'BBCH 05', text: 'Из зерновки выходит зародышевый корешок.' },
  { start: 0.359, target: 0.52, bbch: 'Ранняя BBCH 06', text: 'Корешок удлиняется кончиком и остаётся прикреплённым к зерновке.' },
  { start: 0.55, target: 0.76, bbch: 'BBCH 07', text: 'Из зерновки вверх растёт колеоптиль, защитное влагалище первого листа.' },
  { start: 0.82, target: 0.851, bbch: 'BBCH 10', text: 'Кромки колеоптиля расходятся. Между ними выходит свёрнутый кончик первого листа.' },
  { start: 0.905, target: 1, bbch: 'BBCH 11', text: 'Первый лист удлиняется. Его пластинка постепенно раскрывается.' },
].map(stage => ({ ...stage, start: stage.start * 0.72, target: stage.target * 0.72 }));
stages.push(
  { start: 0.748, target: 0.882, bbch: 'BBCH 12', text: 'Из центра главного побега выходит и раскрывается второй лист.' },
  { start: 0.90, target: 1, bbch: 'BBCH 13', text: 'Третий лист раскрывается между предыдущими. Все три листа принадлежат главному побегу.' },
);
for (const stage of stages) {
  stage.start *= 0.77;
  stage.target *= 0.77;
}
stages.push(
  { start: 0.789, target: 0.828, bbch: 'Начало кущения', text: 'У основания главного побега появляется почка первого бокового побега.' },
  { start: 0.907, target: 1, bbch: 'BBCH 21', text: 'Первый боковой побег растёт и разворачивает собственный лист.' },
);
for (const stage of stages) {
  stage.start *= 0.77;
  stage.target *= 0.77;
}
stages.push(
  { start: 0.791, target: 0.901, bbch: 'BBCH 22', text: 'Из другого узла у основания выходит второй боковой побег.' },
  { start: 0.914, target: 1, bbch: 'BBCH 22', text: 'У растения три побега: главный и два боковых. Они связаны общим основанием и корневой системой.' },
);
for (const stage of stages) {
  stage.start *= stemExtensionStart;
  stage.target *= stemExtensionStart;
}
const stemProgress = time => stemExtensionStart + (1 - stemExtensionStart) * time;
stages.push(
  { start: stemProgress(0.001), target: stemProgress(0.26), bbch: 'BBCH 30', text: 'Главный побег выпрямляется и начинает удлиняться.' },
  { start: stemProgress(0.43), target: stemProgress(0.64), bbch: 'BBCH 31', text: 'На главном стебле становится заметен первый узел. Верхние листья поднимаются вместе со стеблем.' },
  { start: stemProgress(0.88), target: 1, bbch: 'BBCH 32', text: 'Удлиняется второе междоузлие. Корни и боковые побеги видны у основания.' },
);
for (const stage of stages) {
  stage.start *= flagLeafStart;
  stage.target *= flagLeafStart;
}
const flagProgress = time => flagLeafStart + (1 - flagLeafStart) * time;
stages.push(
  { start: flagProgress(0.022), target: flagProgress(0.31), bbch: 'BBCH 33', text: 'Верхнее междоузлие удлиняется. Листья ниже него остаются на своих узлах.' },
  { start: flagProgress(0.42), target: flagProgress(0.52), bbch: 'BBCH 37', text: 'Из верхнего влагалища выходит свёрнутый кончик флагового листа.' },
  { start: flagProgress(0.88), target: 1, bbch: 'BBCH 39', text: 'Флаговый лист раскрывается на верхушке стебля.' },
);
for (const stage of stages) {
  stage.start *= bootingStart;
  stage.target *= bootingStart;
}
const bootProgress = time => bootingStart + (1 - bootingStart) * time;
stages.push(
  { start: bootProgress(0.022), target: bootProgress(0.28), bbch: 'BBCH 41', text: 'Влагалище под флаговым листом удлиняется.' },
  { start: bootProgress(0.40), target: bootProgress(0.60), bbch: 'BBCH 43', text: 'Под флаговым листом становится заметно утолщение от растущего внутри колоса.' },
  { start: bootProgress(0.81), target: 1, bbch: 'BBCH 45', text: 'Влагалище вздулось. Колос ещё скрыт внутри.' },
);
for (const stage of stages) {
  stage.start *= headingStart;
  stage.target *= headingStart;
}
const headProgress = time => headingStart + (1 - headingStart) * time;
stages.push(
  { start: headProgress(0.05), target: headProgress(0.12), bbch: 'BBCH 49', text: 'Над краем влагалища показываются первые ости.' },
  { start: headProgress(0.16), target: headProgress(0.37), bbch: 'BBCH 51–59', text: 'Сначала выходит колос на главном стебле, затем колосья на двух боковых.' },
  { start: headProgress(0.43), target: headProgress(0.51), bbch: 'BBCH 61–69', text: 'Сначала в средней части колоса появляются пыльники, затем цветение распространяется к его концам.' },
  { start: headProgress(0.58), target: headProgress(0.74), bbch: 'BBCH 71–77', text: 'Зёрна наливаются, и колос становится плотнее.' },
  { start: headProgress(0.79), target: headProgress(0.88), bbch: 'BBCH 83–87', text: 'Зерно уплотняется. Колос и листья начинают терять зелёный цвет.' },
  { start: headProgress(0.95), target: 1, bbch: 'BBCH 89', text: 'У одного растения созрели три колоса, по одному на каждом продуктивном стебле.' },
);

const sequence = document.querySelector('.sequence');
const screen = document.querySelector('.sequence-screen');
const view = document.querySelector('.macro-view');
const canvas = document.querySelector('.macro-canvas');
const poster = document.querySelector('.macro-poster');
const buttons = [...document.querySelectorAll('[data-stage]')];
const earDetail = document.querySelector('.ear-detail');
const rootDetail = document.querySelector('.root-detail');
const status = document.querySelector('.load-status');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
let scene;
let progress = 0;
let activeStage = 0;
let pendingFrame = 0;
let detail = false;
let orbit;

function render(value) {
  progress = value;
  const canInspect = progress >= headProgress(0.05);
  const canInspectRoots = progress >= stages[9].start;
  if ((!canInspect && detail === 'ear') || (!canInspectRoots && detail === 'roots')) detail = false;
  earDetail.disabled = !canInspect;
  rootDetail.disabled = !canInspectRoots;
  earDetail.setAttribute('aria-pressed', String(detail === 'ear'));
  rootDetail.setAttribute('aria-pressed', String(detail === 'roots'));
  scene.render(progress, 0, 0, detail, orbit);
  sequence.style.setProperty('--progress', progress);
  const stage = stages.findLastIndex(({ start }) => start <= progress);
  if (stage === activeStage) return;

  buttons[activeStage].removeAttribute('aria-current');
  buttons[stage].setAttribute('aria-current', 'step');
  const nav = buttons[stage].parentElement;
  const frame = nav.getBoundingClientRect();
  const active = buttons[stage].getBoundingClientRect();
  if (active.left < frame.left || active.right > frame.right) {
    nav.scrollLeft += (active.left + active.right - frame.left - frame.right) / 2;
  }
  document.querySelector('.phase-code').textContent = stages[stage].bbch;
  document.querySelector('.phase-text').textContent = stages[stage].text;
  activeStage = stage;
}

function distance() {
  return sequence.offsetHeight - screen.offsetHeight;
}

function syncScroll() {
  pendingFrame = 0;
  if (motion.matches || distance() <= 0) return;
  const fraction = Math.min(1, Math.max(0, -sequence.getBoundingClientRect().top / distance()));
  if (fraction !== progress) render(fraction);
}

function scheduleScroll() {
  if (!pendingFrame) pendingFrame = requestAnimationFrame(syncScroll);
}

function selectStage(index) {
  const target = stages[index].target;
  if (!motion.matches) {
    const top = window.scrollY + sequence.getBoundingClientRect().top;
    window.scrollTo({ top: top + target * distance(), behavior: 'instant' });
  }
  render(target);
}

function resize() {
  const { width, height } = view.getBoundingClientRect();
  if (!width || !height) return;
  scene.resize(width, height, window.devicePixelRatio || 1);
  render(progress);
}

async function initialize() {
  try {
    scene = await createGerminationScene(canvas);
    resize();
  } catch (error) {
    console.error(error);
    status.textContent = '3D не загрузилось. Последовательность роста доступна в таймлапсе.';
    return;
  }

  canvas.hidden = false;
  poster.hidden = true;
  status.hidden = true;
  sequence.classList.add('is-ready');
  orbit = attachMacroOrbit(view, document.querySelector('.orbit-toggle'), document.querySelector('.orbit-controls'), () => render(progress));
  for (const [index, button] of buttons.entries()) {
    button.disabled = false;
    button.addEventListener('click', () => selectStage(index));
  }
  earDetail.addEventListener('click', () => {
    detail = detail === 'ear' ? false : 'ear';
    render(progress);
  });
  rootDetail.addEventListener('click', () => {
    detail = detail === 'roots' ? false : 'roots';
    render(progress);
  });
  new ResizeObserver(resize).observe(view);
  window.addEventListener('scroll', scheduleScroll, { passive: true });
  motion.addEventListener('change', scheduleScroll);
  if (location.hash === '#leaf-emergence') selectStage(4);
  else if (location.hash === '#second-leaf') selectStage(6);
  else if (location.hash === '#first-tiller') selectStage(8);
  else if (location.hash === '#tillering') selectStage(10);
  else if (location.hash === '#stem-extension') selectStage(12);
  else if (location.hash === '#flag-leaf') selectStage(15);
  else if (location.hash === '#booting') selectStage(18);
  else if (location.hash === '#heading') selectStage(22);
  else if (location.hash === '#ripe') selectStage(stages.length - 1);
  else syncScroll();
}

initialize();
