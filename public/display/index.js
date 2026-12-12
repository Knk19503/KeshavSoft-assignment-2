import { bindEvents } from '/vendor/dom-primitive-bindings/min.js';
import { connectRealtime } from '/shared/socket.js';
import { actions, loadState } from './actions.js';

const bindings = await (await fetch('/display/bindings.json')).json();

bindEvents('sound-btn', [bindings.controls[0]], actions);
bindEvents('fs-btn', [bindings.controls[0]], actions);

const conn = document.getElementById('conn');
const label = { connecting: 'Connecting…', live: 'Live', offline: 'Offline' };

loadState();
connectRealtime({
  bindings: bindings.socket,
  actions,
  onStatus: (s) => { conn.dataset.state = s; conn.textContent = label[s]; },
});
