// Opens /ws and routes messages with KeshavSoft's ws-primitive-bindings (bindWs).
// The library has no reconnect logic, so this helper adds back-off reconnects.
import { bindWs } from '/vendor/ws-primitive-bindings/min.js';

export function connectRealtime({ bindings, actions, onStatus = () => {} }) {
  let attempt = 0;
  let timer = null;

  function open() {
    onStatus('connecting');
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const socket = new WebSocket(`${scheme}://${location.host}/ws`);

    bindWs(socket, bindings, {
      ...actions,
      onOpen: (...a) => { attempt = 0; onStatus('live'); actions.onOpen?.(...a); },
      onClose: (...a) => { onStatus('offline'); actions.onClose?.(...a); },
    });
    socket.addEventListener('close', () => {
      const delay = Math.min(1000 * 2 ** attempt, 10000);
      attempt += 1;
      timer = setTimeout(open, delay);
    });
  }
  open();
  return () => clearTimeout(timer);
}
