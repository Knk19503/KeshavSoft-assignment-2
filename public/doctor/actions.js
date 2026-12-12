// Behaviour for every binding declared in bindings.json.
import { api, ApiError } from '/shared/api.js';
import { buildSpecElement } from '/vendor/json-to-tag/min.js';
import { rowSpec, statsSpec, tabsSpec, visibleRows } from './specs.js';

const $ = (id) => document.getElementById(id);
const state = { rows: [], filter: 'All', query: '', editingPk: null };

// ---------- rendering (json-to-tag turns specs into DOM) ----------
const build = (spec) => [].concat(buildSpecElement({ inSpec: spec }) ?? []);

export function render() {
  const shown = visibleRows(state.rows, state.filter, state.query);
  $('rows').replaceChildren(...build(shown.map(rowSpec)));
  $('stats').replaceChildren(...build(statsSpec(state.rows)));
  $('filter-tabs').replaceChildren(...build(tabsSpec(state.filter)));
  const empty = $('empty');
  empty.hidden = shown.length > 0;
  empty.textContent = state.rows.length ? 'No appointments match this filter.' : 'No appointments yet. Register the first patient.';
}

let inflight = null; let queued = false;
export async function refresh() {
  if (inflight) { queued = true; return inflight; }       // coalesce bursts of events
  inflight = (async () => {
    try { state.rows = await api('GET', '/api/appointments'); render(); }
    catch (e) { toast(e.message, true); }
    finally { inflight = null; if (queued) { queued = false; refresh(); } }
  })();
  return inflight;
}

let toastTimer;
export function toast(message, isError = false) {
  const t = $('toast');
  t.textContent = message;
  t.classList.toggle('error', isError);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

// ---------- form helpers ----------
function showErrors(form, fields = {}) {
  form.querySelectorAll('[data-error-for]').forEach((el) => {
    const msg = fields[el.dataset.errorFor] ?? '';
    el.textContent = msg;
    form.elements[el.dataset.errorFor]?.setAttribute('aria-invalid', String(Boolean(msg)));
  });
}
const readForm = (form) => ({ name: form.elements.name.value, mobile: form.elements.mobile.value });

async function run(promise, okMessage) {
  try { const out = await promise; if (okMessage) toast(okMessage(out)); await refresh(); return out; }
  catch (e) { toast(e.message, true); await refresh(); return null; }
}

const autoNote = (out) => out.autoCompleted?.length ? ` (${out.autoCompleted.map((a) => a.appointmentNo).join(', ')} marked Completed)` : '';

// ---------- actions referenced by bindings.json ----------
export const actions = {
  // register form
  async onRegisterSubmit(event) {
    event.preventDefault();
    const form = event.target; // submit bubbles up from the <form>
    showErrors(form);
    try {
      const created = await api('POST', '/api/appointments', readForm(form));
      form.reset(); form.elements.name.focus();
      toast(`Registered ${created.name} — appointment ${created.appointmentNo}`);
      await refresh();
    } catch (e) {
      if (e instanceof ApiError && e.fields && Object.keys(e.fields).length) showErrors(form, e.fields);
      else toast(e.message, true);
    }
  },

  // delegated clicks inside the appointments panel
  async onPanelClick(event) {
    const el = event.target.closest('[data-action]');
    if (!el || el.tagName === 'SELECT') return;
    const pk = Number(el.closest('tr')?.dataset.pk);
    switch (el.dataset.action) {
      case 'filter': state.filter = el.dataset.filter; render(); break;
      case 'call': await run(api('POST', `/api/appointments/${pk}/call`), (o) => `Called ${o.appointment.appointmentNo} — ${o.appointment.name}${autoNote(o)}`); break;
      case 'edit': openEdit(pk); break;
      case 'delete': {
        const row = state.rows.find((r) => r.pk === pk);
        if (row && confirm(`Delete ${row.appointmentNo} — ${row.name}? This cannot be undone.`)) await run(api('DELETE', `/api/appointments/${pk}`), () => 'Appointment deleted');
        break;
      }
      default:
    }
  },
  async onStatusChange(event) {
    const el = event.target;
    if (el.dataset.action !== 'status') return;
    const pk = Number(el.closest('tr').dataset.pk);
    await run(api('PATCH', `/api/appointments/${pk}/status`, { status: el.value }), (o) => `${o.appointment.appointmentNo} is now ${o.appointment.status}${autoNote(o)}`);
  },
  onSearchInput(event) {
    if (event.target.id !== 'search') return;
    state.query = event.target.value; render();
  },

  // edit dialog
  async onEditSubmit(event) {
    event.preventDefault();
    const form = event.target; // submit bubbles up from the <form>
    showErrors(form);
    try {
      const saved = await api('PATCH', `/api/appointments/${state.editingPk}`, readForm(form));
      $('edit-dialog').close(); toast(`Updated ${saved.appointmentNo}`); await refresh();
    } catch (e) {
      if (e instanceof ApiError && e.fields && Object.keys(e.fields).length) showErrors(form, e.fields);
      else { toast(e.message, true); }
    }
  },
  onEditClick(event) { if (event.target.closest('[data-action="close-edit"]')) $('edit-dialog').close(); },

  // websocket (ws-primitive-bindings)
  onOpen() { refresh(); },          // also re-syncs after a reconnect
  onClose() {},
  onState() { refresh(); },         // any change anywhere -> reload list
};

function openEdit(pk) {
  const row = state.rows.find((r) => r.pk === pk);
  if (!row) return;
  state.editingPk = pk;
  const form = $('edit-form');
  showErrors(form);
  form.elements.name.value = row.name;
  form.elements.mobile.value = row.mobile;
  $('edit-no').textContent = row.appointmentNo;
  $('edit-dialog').showModal();
}
