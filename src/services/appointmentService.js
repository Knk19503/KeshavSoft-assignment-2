// All business rules live here. Storage is done ONLY through @keshavsoft/kschema.
import fs from 'node:fs';
import { EventEmitter } from 'node:events';
import { kschema } from '@keshavsoft/kschema';
import { notFound } from '../errors.js';
import { validatePatient, validateStatus } from '../validation.js';

const TABLE = 'appointments';

export const formatNo = (pk) => `A-${String(pk).padStart(3, '0')}`;
const withNo = (r) => ({ ...r, appointmentNo: formatNo(r.pk) });
// What a lobby screen may see: no mobile number.
const publicView = (r) =>
  r && {
    pk: r.pk,
    appointmentNo: formatNo(r.pk),
    name: r.name,
    status: r.status,
    calledAt: r.calledAt,
    completedAt: r.completedAt,
  };

export function createAppointmentService({ config, clock = () => new Date() }) {
  fs.mkdirSync(config.DataPath, { recursive: true });
  const events = new EventEmitter();
  const now = () => clock().toISOString();

  // kschema keeps its config in one module-level variable, so we (re)load ours
  // before every use. This keeps several service instances (e.g. in tests) safe.
  const db = () => {
    kschema.loadConfig(config);
    return kschema.table(TABLE);
  };
  const all = () => db().query.findAll().sort((a, b) => a.pk - b.pk);

  function mustFind(pk) {
    const row = db().query.findByPk(pk);
    if (!row) throw notFound(pk);
    return row;
  }
  // kschema's update validates the WHOLE record, so we always send the full merged record.
  const save = (pk, row) => db().mutate.updateWithChecks(pk, row);

  function currentRow(rows = all()) {
    return rows
      .filter((r) => r.calledAt)
      .sort((a, b) => (a.calledAt < b.calledAt ? 1 : a.calledAt > b.calledAt ? -1 : b.pk - a.pk))[0] ?? null;
  }

  function counts(rows) {
    const c = { total: rows.length, Waiting: 0, Called: 0, Completed: 0 };
    rows.forEach((r) => { c[r.status] += 1; });
    return c;
  }

  const svc = {
    events,

    list({ status } = {}) {
      const rows = all();
      return (status ? rows.filter((r) => r.status === validateStatus(status)) : rows).map(withNo);
    },

    get: (pk) => withNo(mustFind(pk)),

    register(input) {
      const { name, mobile } = validatePatient(input);
      const t = now();
      const saved = db().mutate.insertWithChecks({
        name, mobile, status: 'Waiting',
        createdAt: t, updatedAt: t, calledAt: null, completedAt: null,
      });
      events.emit('changed', { reason: 'registered', appointment: publicView(saved) });
      return withNo(saved);
    },

    updateDetails(pk, input) {
      const existing = mustFind(pk);
      const { name, mobile } = validatePatient(input);
      const saved = save(pk, { ...existing, name, mobile, updatedAt: now() });
      events.emit('changed', { reason: 'edited', appointment: publicView(saved) });
      return withNo(saved);
    },

    /**
     * Rules
     *  - Called    : stamps calledAt; any OTHER Called appointment is auto-completed
     *                (the doctor can only be seeing one patient at a time).
     *                Setting Called again on a Called row = "call again" (re-announce).
     *  - Completed : stamps completedAt.
     *  - Waiting   : clears calledAt/completedAt (patient goes back to the queue).
     */
    setStatus(pk, status) {
      validateStatus(status);
      const existing = mustFind(pk);
      const t = now();
      let autoCompleted = [];

      if (status === 'Called') {
        autoCompleted = all()
          .filter((r) => r.status === 'Called' && r.pk !== pk)
          .map((r) => save(r.pk, { ...r, status: 'Completed', completedAt: t, updatedAt: t }));
      }
      const next = { ...existing, status, updatedAt: t };
      if (status === 'Called') { next.calledAt = t; next.completedAt = null; }
      if (status === 'Completed') { next.completedAt = t; }
      if (status === 'Waiting') { next.calledAt = null; next.completedAt = null; }

      const saved = save(pk, next);
      events.emit('changed', {
        reason: status === 'Called' ? 'called' : 'status',
        appointment: publicView(saved),
      });
      return { appointment: withNo(saved), autoCompleted: autoCompleted.map(withNo) };
    },

    call: (pk) => svc.setStatus(pk, 'Called'),

    remove(pk) {
      mustFind(pk);
      const deleted = db().mutate.deleteWithChecks(pk);
      events.emit('changed', { reason: 'deleted', appointment: publicView(deleted) });
      return withNo(deleted);
    },

    getCurrent() {
      const row = currentRow();
      return row ? withNo(row) : null;
    },

    /** Safe-to-broadcast snapshot for display screens. */
    getPublicState() {
      const rows = all();
      return {
        current: publicView(currentRow(rows)),
        upcoming: rows.filter((r) => r.status === 'Waiting').slice(0, 5).map((r) => ({ pk: r.pk, appointmentNo: formatNo(r.pk) })),
        counts: counts(rows),
        serverTime: now(),
      };
    },
  };
  return svc;
}
