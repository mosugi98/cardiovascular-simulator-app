import { h } from '../dom.js';

/** A panel at the bottom of the screen. Only one is open at a time. */
export function createSheet() {
  let stops = [];
  const heading = h('h2', {});
  const body = h('div', { class: 'ph-body' });
  const closeBtn = h('button', { type: 'button', 'aria-label': 'Tutup', onClick: () => close() }, '✕');
  const el = h('dialog', { class: 'ph-sheet' }, h('div', { class: 'ph-bar' }, heading, closeBtn), body);
  function release() { stops.forEach((fn) => fn()); stops = []; }
  function close() { release(); if (el.open) el.close(); }
  el.addEventListener('close', release);
  function open(title, ...nodes) {
    release();
    heading.textContent = title;
    body.replaceChildren(...nodes.flat().filter(Boolean));
    if (!el.open) el.showModal();
  }
  return { el, open, close, onClose: (fn) => stops.push(fn) };
}
