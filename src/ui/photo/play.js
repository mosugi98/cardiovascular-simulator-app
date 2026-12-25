import { h } from '../dom.js';
import { createSim } from '../../engine/sim.js';
import { createStage } from './stage.js';

export function renderPhotoPlay(def, mode, { show, onLeave }) {
  const s = createSim(def, mode);
  const ui = { attached: false };
  const stage = createStage(def.photo, (z) => stage.say('Info', z.name));
  function update() {
    const code = def.photo.pickScene(s, ui);
    stage.show(code, def.photo.hotspots(code));
    stage.say('Pasien', def.photo.patientLine(s));
  }
  show(def.name, h('div', { class: 'ph' },
    h('div', { class: 'ph-hud' }, h('button', { type: 'button', onClick: onLeave }, 'Keluar')),
    stage.el));
  update();
  return () => {};
}
