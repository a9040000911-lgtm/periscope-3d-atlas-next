import { createGerminationScene } from './germination-scene.js?v=wheat-macro-6';
import { bootingStart, flagLeafStart, headingStart, stemExtensionStart } from './growth-timing.js?v=wheat-macro-6';
import { attachMacroOrbit } from './macro-orbit.js?v=wheat-macro-6';

const stages = [
  { start: 0, target: 0, bbch: 'BBCH 00вЂ“03', text: 'Р—РµСЂРЅРѕРІРєР° РІРїРёС‚С‹РІР°РµС‚ РІРѕРґСѓ Рё РЅР°Р±СѓС…Р°РµС‚.' },
  { start: 0.234, target: 0.286, bbch: 'BBCH 05', text: 'РР· Р·РµСЂРЅРѕРІРєРё РІС‹С…РѕРґРёС‚ Р·Р°СЂРѕРґС‹С€РµРІС‹Р№ РєРѕСЂРµС€РѕРє.' },
  { start: 0.359, target: 0.52, bbch: 'Р Р°РЅРЅСЏСЏ BBCH 06', text: 'РљРѕСЂРµС€РѕРє СѓРґР»РёРЅСЏРµС‚СЃСЏ РєРѕРЅС‡РёРєРѕРј Рё РѕСЃС‚Р°С‘С‚СЃСЏ РїСЂРёРєСЂРµРїР»С‘РЅРЅС‹Рј Рє Р·РµСЂРЅРѕРІРєРµ.' },
  { start: 0.55, target: 0.76, bbch: 'BBCH 07', text: 'РР· Р·РµСЂРЅРѕРІРєРё РІРІРµСЂС… СЂР°СЃС‚С‘С‚ РєРѕР»РµРѕРїС‚РёР»СЊ, Р·Р°С‰РёС‚РЅРѕРµ РІР»Р°РіР°Р»РёС‰Рµ РїРµСЂРІРѕРіРѕ Р»РёСЃС‚Р°.' },
  { start: 0.82, target: 0.851, bbch: 'BBCH 10', text: 'РљСЂРѕРјРєРё РєРѕР»РµРѕРїС‚РёР»СЏ СЂР°СЃС…РѕРґСЏС‚СЃСЏ. РњРµР¶РґСѓ РЅРёРјРё РІС‹С…РѕРґРёС‚ СЃРІС‘СЂРЅСѓС‚С‹Р№ РєРѕРЅС‡РёРє РїРµСЂРІРѕРіРѕ Р»РёСЃС‚Р°.' },
  { start: 0.905, target: 1, bbch: 'BBCH 11', text: 'РџРµСЂРІС‹Р№ Р»РёСЃС‚ СѓРґР»РёРЅСЏРµС‚СЃСЏ. Р•РіРѕ РїР»Р°СЃС‚РёРЅРєР° РїРѕСЃС‚РµРїРµРЅРЅРѕ СЂР°СЃРєСЂС‹РІР°РµС‚СЃСЏ.' },
].map(stage => ({ ...stage, start: stage.start * 0.72, target: stage.target * 0.72 }));
stages.push(
  { start: 0.748, target: 0.882, bbch: 'BBCH 12', text: 'РР· С†РµРЅС‚СЂР° РіР»Р°РІРЅРѕРіРѕ РїРѕР±РµРіР° РІС‹С…РѕРґРёС‚ Рё СЂР°СЃРєСЂС‹РІР°РµС‚СЃСЏ РІС‚РѕСЂРѕР№ Р»РёСЃС‚.' },
  { start: 0.90, target: 1, bbch: 'BBCH 13', text: 'РўСЂРµС‚РёР№ Р»РёСЃС‚ СЂР°СЃРєСЂС‹РІР°РµС‚СЃСЏ РјРµР¶РґСѓ РїСЂРµРґС‹РґСѓС‰РёРјРё. Р’СЃРµ С‚СЂРё Р»РёСЃС‚Р° РїСЂРёРЅР°РґР»РµР¶Р°С‚ РіР»Р°РІРЅРѕРјСѓ РїРѕР±РµРіСѓ.' },
);
for (const stage of stages) {
  stage.start *= 0.77;
  stage.target *= 0.77;
}
stages.push(
  { start: 0.789, target: 0.828, bbch: 'РќР°С‡Р°Р»Рѕ РєСѓС‰РµРЅРёСЏ', text: 'РЈ РѕСЃРЅРѕРІР°РЅРёСЏ РіР»Р°РІРЅРѕРіРѕ РїРѕР±РµРіР° РїРѕСЏРІР»СЏРµС‚СЃСЏ РїРѕС‡РєР° РїРµСЂРІРѕРіРѕ Р±РѕРєРѕРІРѕРіРѕ РїРѕР±РµРіР°.' },
  { start: 0.907, target: 1, bbch: 'BBCH 21', text: 'РџРµСЂРІС‹Р№ Р±РѕРєРѕРІРѕР№ РїРѕР±РµРі СЂР°СЃС‚С‘С‚ Рё СЂР°Р·РІРѕСЂР°С‡РёРІР°РµС‚ СЃРѕР±СЃС‚РІРµРЅРЅС‹Р№ Р»РёСЃС‚.' },
);
for (const stage of stages) {
  stage.start *= 0.77;
  stage.target *= 0.77;
}
stages.push(
  { start: 0.791, target: 0.901, bbch: 'BBCH 22', text: 'РР· РґСЂСѓРіРѕРіРѕ СѓР·Р»Р° Сѓ РѕСЃРЅРѕРІР°РЅРёСЏ РІС‹С…РѕРґРёС‚ РІС‚РѕСЂРѕР№ Р±РѕРєРѕРІРѕР№ РїРѕР±РµРі.' },
  { start: 0.914, target: 1, bbch: 'BBCH 22', text: 'РЈ СЂР°СЃС‚РµРЅРёСЏ С‚СЂРё РїРѕР±РµРіР°: РіР»Р°РІРЅС‹Р№ Рё РґРІР° Р±РѕРєРѕРІС‹С…. РћРЅРё СЃРІСЏР·Р°РЅС‹ РѕР±С‰РёРј РѕСЃРЅРѕРІР°РЅРёРµРј Рё РєРѕСЂРЅРµРІРѕР№ СЃРёСЃС‚РµРјРѕР№.' },
);
for (const stage of stages) {
  stage.start *= stemExtensionStart;
  stage.target *= stemExtensionStart;
}
const stemProgress = time => stemExtensionStart + (1 - stemExtensionStart) * time;
stages.push(
  { start: stemProgress(0.001), target: stemProgress(0.26), bbch: 'BBCH 30', text: 'Р“Р»Р°РІРЅС‹Р№ РїРѕР±РµРі РІС‹РїСЂСЏРјР»СЏРµС‚СЃСЏ Рё РЅР°С‡РёРЅР°РµС‚ СѓРґР»РёРЅСЏС‚СЊСЃСЏ.' },
  { start: stemProgress(0.43), target: stemProgress(0.64), bbch: 'BBCH 31', text: 'РќР° РіР»Р°РІРЅРѕРј СЃС‚РµР±Р»Рµ СЃС‚Р°РЅРѕРІРёС‚СЃСЏ Р·Р°РјРµС‚РµРЅ РїРµСЂРІС‹Р№ СѓР·РµР». Р’РµСЂС…РЅРёРµ Р»РёСЃС‚СЊСЏ РїРѕРґРЅРёРјР°СЋС‚СЃСЏ РІРјРµСЃС‚Рµ СЃРѕ СЃС‚РµР±Р»РµРј.' },
  { start: stemProgress(0.88), target: 1, bbch: 'BBCH 32', text: 'РЈРґР»РёРЅСЏРµС‚СЃСЏ РІС‚РѕСЂРѕРµ РјРµР¶РґРѕСѓР·Р»РёРµ. РљРѕСЂРЅРё Рё Р±РѕРєРѕРІС‹Рµ РїРѕР±РµРіРё РІРёРґРЅС‹ Сѓ РѕСЃРЅРѕРІР°РЅРёСЏ.' },
);
for (const stage of stages) {
  stage.start *= flagLeafStart;
  stage.target *= flagLeafStart;
}
const flagProgress = time => flagLeafStart + (1 - flagLeafStart) * time;
stages.push(
  { start: flagProgress(0.022), target: flagProgress(0.31), bbch: 'BBCH 33', text: 'Р’РµСЂС…РЅРµРµ РјРµР¶РґРѕСѓР·Р»РёРµ СѓРґР»РёРЅСЏРµС‚СЃСЏ. Р›РёСЃС‚СЊСЏ РЅРёР¶Рµ РЅРµРіРѕ РѕСЃС‚Р°СЋС‚СЃСЏ РЅР° СЃРІРѕРёС… СѓР·Р»Р°С….' },
  { start: flagProgress(0.42), target: flagProgress(0.52), bbch: 'BBCH 37', text: 'РР· РІРµСЂС…РЅРµРіРѕ РІР»Р°РіР°Р»РёС‰Р° РІС‹С…РѕРґРёС‚ СЃРІС‘СЂРЅСѓС‚С‹Р№ РєРѕРЅС‡РёРє С„Р»Р°РіРѕРІРѕРіРѕ Р»РёСЃС‚Р°.' },
  { start: flagProgress(0.88), target: 1, bbch: 'BBCH 39', text: 'Р¤Р»Р°РіРѕРІС‹Р№ Р»РёСЃС‚ СЂР°СЃРєСЂС‹РІР°РµС‚СЃСЏ РЅР° РІРµСЂС…СѓС€РєРµ СЃС‚РµР±Р»СЏ.' },
);
for (const stage of stages) {
  stage.start *= bootingStart;
  stage.target *= bootingStart;
}
const bootProgress = time => bootingStart + (1 - bootingStart) * time;
stages.push(
  { start: bootProgress(0.022), target: bootProgress(0.28), bbch: 'BBCH 41', text: 'Р’Р»Р°РіР°Р»РёС‰Рµ РїРѕРґ С„Р»Р°РіРѕРІС‹Рј Р»РёСЃС‚РѕРј СѓРґР»РёРЅСЏРµС‚СЃСЏ.' },
  { start: bootProgress(0.40), target: bootProgress(0.60), bbch: 'BBCH 43', text: 'РџРѕРґ С„Р»Р°РіРѕРІС‹Рј Р»РёСЃС‚РѕРј СЃС‚Р°РЅРѕРІРёС‚СЃСЏ Р·Р°РјРµС‚РЅРѕ СѓС‚РѕР»С‰РµРЅРёРµ РѕС‚ СЂР°СЃС‚СѓС‰РµРіРѕ РІРЅСѓС‚СЂРё РєРѕР»РѕСЃР°.' },
  { start: bootProgress(0.81), target: 1, bbch: 'BBCH 45', text: 'Р’Р»Р°РіР°Р»РёС‰Рµ РІР·РґСѓР»РѕСЃСЊ. РљРѕР»РѕСЃ РµС‰С‘ СЃРєСЂС‹С‚ РІРЅСѓС‚СЂРё.' },
);
for (const stage of stages) {
  stage.start *= headingStart;
  stage.target *= headingStart;
}
const headProgress = time => headingStart + (1 - headingStart) * time;
stages.push(
  { start: headProgress(0.05), target: headProgress(0.12), bbch: 'BBCH 49', text: 'РќР°Рґ РєСЂР°РµРј РІР»Р°РіР°Р»РёС‰Р° РїРѕРєР°Р·С‹РІР°СЋС‚СЃСЏ РїРµСЂРІС‹Рµ РѕСЃС‚Рё.' },
  { start: headProgress(0.16), target: headProgress(0.37), bbch: 'BBCH 51вЂ“59', text: 'РЎРЅР°С‡Р°Р»Р° РІС‹С…РѕРґРёС‚ РєРѕР»РѕСЃ РЅР° РіР»Р°РІРЅРѕРј СЃС‚РµР±Р»Рµ, Р·Р°С‚РµРј РєРѕР»РѕСЃСЊСЏ РЅР° РґРІСѓС… Р±РѕРєРѕРІС‹С….' },
  { start: headProgress(0.43), target: headProgress(0.51), bbch: 'BBCH 61вЂ“69', text: 'РЎРЅР°С‡Р°Р»Р° РІ СЃСЂРµРґРЅРµР№ С‡Р°СЃС‚Рё РєРѕР»РѕСЃР° РїРѕСЏРІР»СЏСЋС‚СЃСЏ РїС‹Р»СЊРЅРёРєРё, Р·Р°С‚РµРј С†РІРµС‚РµРЅРёРµ СЂР°СЃРїСЂРѕСЃС‚СЂР°РЅСЏРµС‚СЃСЏ Рє РµРіРѕ РєРѕРЅС†Р°Рј.' },
  { start: headProgress(0.58), target: headProgress(0.74), bbch: 'BBCH 71вЂ“77', text: 'Р—С‘СЂРЅР° РЅР°Р»РёРІР°СЋС‚СЃСЏ, Рё РєРѕР»РѕСЃ СЃС‚Р°РЅРѕРІРёС‚СЃСЏ РїР»РѕС‚РЅРµРµ.' },
  { start: headProgress(0.79), target: headProgress(0.88), bbch: 'BBCH 83вЂ“87', text: 'Р—РµСЂРЅРѕ СѓРїР»РѕС‚РЅСЏРµС‚СЃСЏ. РљРѕР»РѕСЃ Рё Р»РёСЃС‚СЊСЏ РЅР°С‡РёРЅР°СЋС‚ С‚РµСЂСЏС‚СЊ Р·РµР»С‘РЅС‹Р№ С†РІРµС‚.' },
  { start: headProgress(0.95), target: 1, bbch: 'BBCH 89', text: 'РЈ РѕРґРЅРѕРіРѕ СЂР°СЃС‚РµРЅРёСЏ СЃРѕР·СЂРµР»Рё С‚СЂРё РєРѕР»РѕСЃР°, РїРѕ РѕРґРЅРѕРјСѓ РЅР° РєР°Р¶РґРѕРј РїСЂРѕРґСѓРєС‚РёРІРЅРѕРј СЃС‚РµР±Р»Рµ.' },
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
    status.textContent = '3D РЅРµ Р·Р°РіСЂСѓР·РёР»РѕСЃСЊ. РџРѕСЃР»РµРґРѕРІР°С‚РµР»СЊРЅРѕСЃС‚СЊ СЂРѕСЃС‚Р° РґРѕСЃС‚СѓРїРЅР° РІ С‚Р°Р№РјР»Р°РїСЃРµ.';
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
