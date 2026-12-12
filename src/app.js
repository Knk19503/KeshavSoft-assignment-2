import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { ROOT, loadAppConfig } from './config.js';
import { AppError } from './errors.js';
import { createAppointmentService } from './services/appointmentService.js';
import { appointmentRoutes } from './routes/appointments.js';
import { attachRealtime } from './realtime/hub.js';

export function createApp({ config = loadAppConfig(), clock } = {}) {
  const service = createAppointmentService({ config, clock });
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy':
        "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data:; object-src 'none'; base-uri 'none'",
    });
    next();
  });

  app.use(express.json({ limit: '10kb' }));
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/appointments', appointmentRoutes(service));
  // Public-safe snapshot for display screens (no mobile numbers).
  app.get('/api/display/state', (req, res) => res.json(service.getPublicState()));
  app.use('/api', (req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Unknown API route.' } }));
  app.use(express.static(path.join(ROOT, 'public')));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof AppError) {
      return res.status(err.httpStatus).json({ error: { code: err.code, message: err.message, fields: err.fields } });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Request body is not valid JSON.' } });
    }
    console.error(err);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong on the server.' } });
  });

  const server = http.createServer(app);
  const hub = attachRealtime(server, service);
  return {
    app, server, service,
    async close() {
      await hub.close();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
