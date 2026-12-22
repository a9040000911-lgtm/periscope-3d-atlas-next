export function attachMacroOrbit(view, toggle, panel, render) {
  const pointers = new Map();
  const orbit = { yaw: 0, pitch: 0, zoom: 1 };
  let active = false;
  let frame = 0;

  function invalidate() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      render();
    });
  }

  function zoomBy(factor) {
    orbit.zoom = Math.max(0.65, Math.min(5, orbit.zoom * factor));
    invalidate();
  }

  function rotate(dx, dy) {
    orbit.yaw = (orbit.yaw + dx) % (2 * Math.PI);
    orbit.pitch = Math.max(-1.35, Math.min(1.05, orbit.pitch + dy));
    invalidate();
  }

  function reset() {
    orbit.yaw = 0;
    orbit.pitch = 0;
    orbit.zoom = 1;
    invalidate();
  }

  toggle.addEventListener('click', () => {
    active = !active;
    toggle.setAttribute('aria-pressed', String(active));
    view.classList.toggle('is-inspecting', active);
    view.tabIndex = active ? 0 : -1;
    panel.hidden = !active;
    if (active) view.focus({ preventScroll: true });
    else {
      pointers.clear();
      reset();
    }
  });
  panel.querySelector('[data-zoom-in]').addEventListener('click', () => zoomBy(1.26));
  panel.querySelector('[data-zoom-out]').addEventListener('click', () => zoomBy(1 / 1.26));
  panel.querySelector('[data-view-reset]').addEventListener('click', reset);

  view.addEventListener('wheel', event => {
    if (!active) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.clientHeight : 1;
    zoomBy(Math.exp(-event.deltaY * unit * 0.0014));
  }, { passive: false });

  view.addEventListener('pointerdown', event => {
    if (!active || panel.contains(event.target) || event.button !== 0 || pointers.size >= 2) return;
    view.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
  });

  view.addEventListener('pointermove', event => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const next = [event.clientX, event.clientY];
    if (pointers.size === 1) {
      rotate((next[0] - last[0]) * -0.008, (next[1] - last[1]) * -0.006);
    } else {
      const peer = [...pointers.entries()].find(([id]) => id !== event.pointerId)[1];
      const previousDistance = Math.hypot(last[0] - peer[0], last[1] - peer[1]);
      const currentDistance = Math.hypot(next[0] - peer[0], next[1] - peer[1]);
      if (previousDistance > 2) zoomBy(currentDistance / previousDistance);
    }
    pointers.set(event.pointerId, next);
  });

  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    view.addEventListener(event, ({ pointerId }) => pointers.delete(pointerId));
  }

  view.addEventListener('keydown', event => {
    if (!active || panel.contains(event.target)) return;
    switch (event.key) {
      case 'ArrowLeft': rotate(0.13, 0); break;
      case 'ArrowRight': rotate(-0.13, 0); break;
      case 'ArrowUp': rotate(0, 0.10); break;
      case 'ArrowDown': rotate(0, -0.10); break;
      case '+':
      case '=': zoomBy(1.26); break;
      case '-': zoomBy(1 / 1.26); break;
      case 'Home': reset(); break;
      case 'Escape': toggle.click(); toggle.focus({ preventScroll: true }); break;
      default: return;
    }
    event.preventDefault();
  });
  toggle.disabled = false;
  return orbit;
}
