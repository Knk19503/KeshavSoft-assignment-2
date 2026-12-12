// WebSocket hub. Server -> browser only: every change is pushed to every connected
// screen (doctor tabs and any number of display screens).
//   { type: "state", payload }  public snapshot (safe for lobby screens)
//   { type: "call",  payload }  a patient was just called  -> display plays the chime
import { WebSocketServer } from 'ws';

export function attachRealtime(server, service, { heartbeatMs = 30000 } = {}) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const send = (socket, type, payload) => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify({ type, payload }));
  };
  const broadcast = (type, payload) => wss.clients.forEach((c) => send(c, type, payload));

  wss.on('connection', (socket) => {
    socket.isAlive = true;
    socket.on('pong', () => { socket.isAlive = true; });
    socket.on('error', () => {});
    send(socket, 'state', service.getPublicState()); // refresh / late-joiner recovery
  });

  const onChanged = ({ reason, appointment }) => {
    broadcast('state', service.getPublicState());
    if (reason === 'called') broadcast('call', appointment);
  };
  service.events.on('changed', onChanged);

  const timer = setInterval(() => {
    wss.clients.forEach((c) => {
      if (!c.isAlive) return c.terminate();
      c.isAlive = false;
      c.ping();
    });
  }, heartbeatMs);
  timer.unref();

  return {
    wss,
    close() {
      clearInterval(timer);
      service.events.off('changed', onChanged);
      wss.clients.forEach((c) => c.terminate());
      return new Promise((resolve) => wss.close(resolve));
    },
  };
}
