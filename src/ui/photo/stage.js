import { h } from '../dom.js';

/** The photo, its touchable objects, the monitor readout and one speech bubble. */
export function createStage(photo, onPick) {
  const img = h('img', { class: 'ph-img', alt: '', draggable: 'false' });
  const spots = h('div', { class: 'ph-spots' });
  const monitor = h('div', { class: 'ph-monitor', 'aria-hidden': 'true', hidden: true });
  const bubble = h('p', { class: 'ph-bubble', 'aria-live': 'polite', hidden: true });
  const el = h('div', { class: 'ph-stage' }, img, monitor, spots, bubble, h('span', { class: 'ph-tag' }, 'simulasi'));
  let current = '';

  // Every picture is fetched at the start, so a change of state never shows a blank frame.
  for (const code of ['A1', 'A2', 'B1', 'B2', 'B3', 'B4', 'C1', 'C2', 'D1', 'Z1', 'Z2', 'Z3']) new Image().src = `${photo.dir}${code}.webp`;

  function show(code, list) {
    if (code === current) return;
    current = code;
    img.src = `${photo.dir}${code}.webp`;
    spots.replaceChildren(...list.map((z) => h('button', {
      type: 'button', class: 'ph-spot', 'aria-label': z.name,
      style: `left:${z.x - z.w / 2}%;top:${z.y - z.h / 2}%;width:${z.w}%;height:${z.h}%`,
      onClick: () => onPick(z),
    }, h('span', { 'aria-hidden': 'true' }, z.name))));
  }
  function setMonitor(rect, text) {
    monitor.hidden = !rect || !text;
    if (monitor.hidden) return;
    monitor.style.cssText = `left:${rect.x}%;top:${rect.y}%;width:${rect.w}%;height:${rect.h}%`;
    monitor.textContent = text;
  }
  function say(who, text) {
    bubble.hidden = !text;
    bubble.textContent = text ? `${who}: ${text}` : '';
  }
  return { el, show, setMonitor, say };
}
