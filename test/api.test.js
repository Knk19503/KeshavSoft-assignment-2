import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { createApp } from '../src/app.js';
import { loadAppConfig } from '../src/config.js';

let ctx, base, dataDir, file;

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'appt-'));
  ctx = createApp({ config: loadAppConfig({ DataPath: dataDir }) });
  await new Promise((r) => ctx.server.listen(0, r));
  base = `http://127.0.0.1:${ctx.server.address().port}`;
  file = path.join(dataDir, 'appointments.json');
});
after(async () => { await ctx.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });
beforeEach(() => fs.writeFileSync(file, '[]'));

const api = async (method, url, body) => {
  const res = await fetch(base + url, {
    method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
};
const reg = (name = 'Asha Verma', mobile = '9876543210') => api('POST', '/api/appointments', { name, mobile });

test('register: creates appointment number, saves to JSON file', async () => {
  const a = await reg();
  assert.equal(a.status, 201);
  assert.equal(a.body.pk, 1);
  assert.equal(a.body.appointmentNo, 'A-001');
  assert.equal(a.body.status, 'Waiting');
  const onDisk = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(onDisk.length, 1);
  assert.equal(onDisk[0].name, 'Asha Verma');
  const b = await reg('Ravi', '9123456780');
  assert.equal(b.body.pk, 2);
});

test('register: normalises name and mobile', async () => {
  const a = await reg('  Asha    Verma ', '+91 98765-43210');
  assert.equal(a.body.name, 'Asha Verma');
  assert.equal(a.body.mobile, '9876543210');
});

test('register: validation errors are field-level 400s and nothing is saved', async () => {
  for (const bad of [{}, { name: 'A', mobile: '9876543210' }, { name: 'Asha', mobile: '12345' }, { name: 'Asha', mobile: '5876543210' }, { name: '<b>x</b>', mobile: '9876543210' }]) {
    const r = await api('POST', '/api/appointments', bad);
    assert.equal(r.status, 400, JSON.stringify(bad));
    assert.equal(r.body.error.code, 'VALIDATION');
    assert.ok(r.body.error.fields);
  }
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), []);
});

test('invalid JSON body -> 400', async () => {
  const res = await fetch(base + '/api/appointments', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' });
  assert.equal(res.status, 400);
});

test('list + filter by status', async () => {
  await reg('Asha Verma'); await reg('Ravi Kumar', '9123456780');
  await api('POST', '/api/appointments/2/call');
  assert.equal((await api('GET', '/api/appointments')).body.length, 2);
  const waiting = await api('GET', '/api/appointments?status=Waiting');
  assert.deepEqual(waiting.body.map((x) => x.pk), [1]);
  assert.equal((await api('GET', '/api/appointments?status=Nope')).status, 400);
});

test('call: sets Called + calledAt and becomes the current appointment', async () => {
  await reg(); await reg('Ravi Kumar', '9123456780');
  assert.equal((await api('GET', '/api/appointments/current')).body, null);
  const r = await api('POST', '/api/appointments/2/call');
  assert.equal(r.body.appointment.status, 'Called');
  assert.ok(r.body.appointment.calledAt);
  const cur = await api('GET', '/api/appointments/current');
  assert.equal(cur.body.pk, 2);
});

test('calling a new patient auto-completes the previously Called one', async () => {
  await reg(); await reg('Ravi Kumar', '9123456780');
  await api('POST', '/api/appointments/1/call');
  const r = await api('POST', '/api/appointments/2/call');
  assert.deepEqual(r.body.autoCompleted.map((x) => x.pk), [1]);
  const list = (await api('GET', '/api/appointments')).body;
  assert.deepEqual(list.map((x) => x.status), ['Completed', 'Called']);
  assert.ok(list[0].completedAt);
});

test('status updates: Completed keeps it as current; Waiting clears timestamps', async () => {
  await reg();
  await api('POST', '/api/appointments/1/call');
  let r = await api('PATCH', '/api/appointments/1/status', { status: 'Completed' });
  assert.equal(r.body.appointment.status, 'Completed');
  assert.equal((await api('GET', '/api/appointments/current')).body.status, 'Completed');
  r = await api('PATCH', '/api/appointments/1/status', { status: 'Waiting' });
  assert.equal(r.body.appointment.calledAt, null);
  assert.equal(r.body.appointment.completedAt, null);
  assert.equal((await api('GET', '/api/appointments/current')).body, null);
});

test('status: invalid value 400, unknown id 404, bad id 400', async () => {
  await reg();
  assert.equal((await api('PATCH', '/api/appointments/1/status', { status: 'Done' })).status, 400);
  assert.equal((await api('PATCH', '/api/appointments/99/status', { status: 'Called' })).status, 404);
  assert.equal((await api('GET', '/api/appointments/abc')).status, 400);
  assert.equal((await api('GET', '/api/nothing')).status, 404);
});

test('edit details and delete', async () => {
  await reg(); await reg('Ravi Kumar', '9123456780');
  const e = await api('PATCH', '/api/appointments/1', { name: 'Asha V', mobile: '9000000009' });
  assert.equal(e.body.name, 'Asha V');
  assert.equal((await api('PATCH', '/api/appointments/1', { name: '', mobile: '9' })).status, 400);
  const d = await api('DELETE', '/api/appointments/1');
  assert.equal(d.status, 200);
  assert.deepEqual((await api('GET', '/api/appointments')).body.map((x) => x.pk), [2]);
  assert.equal((await api('DELETE', '/api/appointments/1')).status, 404);
});

test('data survives a server restart (persisted in the JSON file)', async () => {
  await reg(); await api('POST', '/api/appointments/1/call');
  const second = createApp({ config: loadAppConfig({ DataPath: dataDir }) });
  assert.equal(second.service.getCurrent().pk, 1);
  await second.close();
});

test('websocket: snapshot on connect, then state + call on call, state only on complete; no mobile leaked', async () => {
  await reg('Asha Verma', '9876543210');
  const ws = new WebSocket(base.replace('http', 'ws') + '/ws');
  const got = [];
  ws.on('message', (m) => got.push(JSON.parse(m)));
  await new Promise((r) => ws.once('open', r));
  const waitFor = async (n) => { for (let i = 0; i < 100 && got.length < n; i++) await new Promise((r) => setTimeout(r, 20)); };
  await waitFor(1);
  assert.equal(got[0].type, 'state');
  assert.equal(got[0].payload.current, null);
  assert.deepEqual(got[0].payload.upcoming.map((u) => u.appointmentNo), ['A-001']);

  await api('POST', '/api/appointments/1/call');
  await waitFor(3);
  assert.deepEqual(got.slice(1, 3).map((m) => m.type), ['state', 'call']);
  assert.equal(got[2].payload.name, 'Asha Verma');

  await api('PATCH', '/api/appointments/1/status', { status: 'Completed' });
  await waitFor(4);
  assert.equal(got[3].type, 'state');
  assert.equal(got[3].payload.current.status, 'Completed');
  assert.equal(got.length, 4);
  assert.ok(!JSON.stringify(got).includes('9876543210'), 'mobile must not be broadcast');
  ws.close();
});
