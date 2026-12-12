// Wiring only: load the JSON blueprint, bind DOM events + WebSocket, first render.
import { bindEvents } from '/vendor/dom-primitive-bindings/min.js';
import { connectRealtime } from '/shared/socket.js';
import { actions, render, refresh } from './actions.js';

const bindings = await (await fetch('/doctor/bindings.json')).json();

bindEvents('register-form', bindings.registerForm, actions);
bindEvents('appointments-panel', bindings.appointmentsPanel, actions);
bindEvents('edit-dialog', bindings.editDialog, actions);

const conn = document.getElementById('conn');
const label = { connecting: 'Connecting…', live: 'Live', offline: 'Offline — retrying…' };

render();
refresh();
connectRealtime({
  bindings: bindings.socket,
  actions,
  onStatus: (s) => { conn.dataset.state = s; conn.textContent = label[s]; },
});
