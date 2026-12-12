import { api } from '/shared/api.js';
import { buildSpecElement } from '/vendor/json-to-tag/min.js';
import { nowSpec, queueSpec } from './specs.js';
import * as sound from './sound.js';

const $ = (id) => document.getElementById(id);
const build = (spec) => [].concat(buildSpecElement({ inSpec: spec }) ?? []);

export function render(s) {
  $('now').replaceChildren(...build(nowSpec(s.current)));
  $('queue').replaceChildren(...build(queueSpec(s.upcoming)));
  const w = s.counts.Waiting;
  $('waiting-count').textContent = w ? `${w} waiting in total` : 'No one is waiting';
}

export async function loadState() {
  try { render(await api('GET', '/api/display/state')); } catch { /* socket will retry */ }
}

function flash() {
  const el = $('now');
  el.classList.remove('flash');
  void el.offsetWidth;                 // restart the CSS animation
  el.classList.add('flash');
}

function syncSoundUi() {
  const on = sound.isEnabled();
  const btn = $('sound-btn');
  btn.setAttribute('aria-pressed', String(on));
  btn.textContent = on ? '🔔 Sound on' : '🔔 Enable sound';
  $('sound-banner').hidden = on;
}

export const actions = {
  async onControlClick(event) {
    const el = event.target.closest('[data-action]');
    if (!el) return;
    if (el.dataset.action === 'sound') {
      if (sound.isEnabled()) sound.disable(); else await sound.enable();
      syncSoundUi();
    }
    if (el.dataset.action === 'fullscreen') {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.();
    }
  },
  onOpen() { $('stale').hidden = true; loadState(); },   // recovery after refresh/reconnect
  onClose() { $('stale').hidden = false; },
  // ws-primitive-bindings hands each action the whole decoded message: { type, payload }
  onState(message) { render(message.payload); },
  onCall(message) { flash(); sound.announce(message.payload); },   // only fired when someone is called
};
