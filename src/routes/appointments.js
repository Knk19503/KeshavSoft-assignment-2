import express from 'express';
import { AppError, validationError } from '../errors.js';

const parsePk = (raw) => {
  if (!/^[0-9]+$/.test(raw)) throw validationError({ id: 'Appointment id must be a whole number.' });
  return Number(raw);
};

export function appointmentRoutes(service) {
  const r = express.Router();

  r.get('/', (req, res) => res.json(service.list({ status: req.query.status })));
  r.post('/', (req, res) => res.status(201).json(service.register(req.body)));

  // must be declared before '/:id'
  r.get('/current', (req, res) => res.json(service.getCurrent()));

  r.get('/:id', (req, res) => res.json(service.get(parsePk(req.params.id))));
  r.patch('/:id', (req, res) => res.json(service.updateDetails(parsePk(req.params.id), req.body)));
  r.patch('/:id/status', (req, res) => {
    if (!req.body || typeof req.body !== 'object') throw new AppError(400, 'BAD_REQUEST', 'JSON body required.');
    res.json(service.setStatus(parsePk(req.params.id), req.body.status));
  });
  r.post('/:id/call', (req, res) => res.json(service.call(parsePk(req.params.id))));
  r.delete('/:id', (req, res) => res.json(service.remove(parsePk(req.params.id))));
  return r;
}
