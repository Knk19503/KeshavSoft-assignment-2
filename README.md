# Appointment Registration & Notification System

A small clinic system with two live-synchronised screens, built on libraries from the
[KeshavSoft GitHub organization](https://github.com/keshavsoft).

| Interface | URL | Purpose |
|---|---|---|
| **Registration / Doctor** | `/doctor/` | Register patients, generate appointment numbers, view all appointments, call a patient, change status, edit, delete |
| **Display** | `/display/` | Lobby screen: shows the appointment being called (number + patient name + status), next tokens, plays a chime and speaks the announcement |

![Doctor interface](docs/screenshots/doctor-interface.png)
![Display interface](docs/screenshots/display-interface.png)

## Quick start

Requirements: **Node.js 20 or newer**, npm, a modern browser (Chrome, Edge, Firefox, Safari).

```bash
git clone <this repository url>
cd <repository folder>
npm install
npm start
```

Open **http://localhost:3000/doctor/** in one tab and **http://localhost:3000/display/** in another
(or on a second screen/phone on the same network: `http://<your-ip>:3000/display/`).

On the display screen click **"Enable sound"** once (browsers block audio until a user interacts with the page).

Optional: `npm run seed` adds six demo patients (fake data) · `npm test` runs the automated tests ·
`PORT=4000 npm start` changes the port (Windows PowerShell: `$env:PORT=4000; npm start`).

## Requirement coverage

| Requirement | Where |
|---|---|
| Register patient (name + mobile) | Form on `/doctor/`, `POST /api/appointments` |
| Generate appointment number | kschema auto primary key `pk`; shown as `A-001` |
| Save in a JSON file | `Data/appointments.json` (written by kschema) |
| Display registered appointments | Table on `/doctor/` with status filter + search |
| Call an appointment with a button | **Call** button -> `POST /api/appointments/:id/call` |
| Status Waiting / Called / Completed | Status dropdown per row -> `PATCH /api/appointments/:id/status` |
| Display: current appointment, name, number, latest status | `/display/` |
| Updates when doctor calls | WebSocket push (no polling) |
| Notification sound (bonus) | Web Audio chime + spoken announcement, only on a *new call* |
| Bonus: WebSocket real-time | `ws` server + KeshavSoft `ws-primitive-bindings` client |
| Bonus: multiple display screens | Open `/display/` any number of times - all update together |
| Bonus: recovery after refresh | Current appointment is derived from the JSON file; display reloads it on connect |
| Bonus: audio announcements | Speech synthesis ("Appointment number 2. Meera Iyer. Please proceed to the doctor.") |

## KeshavSoft repositories / packages used

| Library | Where | Why |
|---|---|---|
| [`@keshavsoft/kschema`](https://github.com/keshavsoft/kschema) 1.18.1 (npm) | `src/services/appointmentService.js`, `Config/Schemas/appointments.json` | **All CRUD + JSON-file storage + schema validation + auto primary key.** No hand-written file I/O in this project. |
| [`json-to-tag`](https://github.com/keshavsoft/json-to-tag) v13 (browser build, vendored) | `public/doctor/`, `public/display/` | Builds every table row, chip, tab and display card from JSON specs (`specs.js`). Uses `textContent`, so patient names can never inject HTML. |
| [`dom-primitive-bindings`](https://github.com/keshavsoft/dom-primitive-bindings) v9 (vendored) | `public/*/index.js`, `bindings.json`, `actions.js` | Declarative, delegated DOM events using the KeshavSoft "3-file standard" (`bindings.json` + `actions.js` + `index.js`). One listener per container survives table re-rendering. |
| [`ws-primitive-bindings`](https://github.com/keshavsoft/ws-primitive-bindings) v1 (vendored) | `public/shared/socket.js`, `bindings.json` | Declarative WebSocket event + message-`type` routing (`state`, `call`). |
| Project conventions from [`@keshavsoft-org/express-todo`](https://github.com/keshavsoft/express-todo) `simpleWithCrud` | `config.json`, `Config/Schemas/`, `Data/`, Express 5 | Same folder/config layout the KeshavSoft CRUD scaffold generates. |

Browser builds are copied unmodified from each repo's `docs/dist` folder into `public/vendor/`
(see `public/vendor/README.md`) so the app works offline.

**Deliberately not used:** the org also contains `appointment-notifier*`, `appointment-booking` and
`carecall-website` repositories. The assessment forbids ready-made appointment applications (rule 4), so none of
their code was read for reuse or copied; this project is written from scratch.

### Additional (non-KeshavSoft) dependencies

| Package | Why it was required |
|---|---|
| `express` ^5 | HTTP routing + static files. It is also what KeshavSoft's own scaffolds use. |
| `ws` ^8 | Node has no built-in WebSocket *server*; `ws-primitive-bindings` is a browser-side library and needs a server to talk to. |

No other runtime dependencies. No frontend framework, no CSS framework, no build step. Tests use Node's built-in `node:test`.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    D["/doctor/<br/>json-to-tag + dom-primitive-bindings"]
    S["/display/ (any number of screens)<br/>json-to-tag + ws-primitive-bindings"]
  end
  subgraph Node["Node.js (Express 5 + ws)"]
    R["REST routes<br/>src/routes"] --> SV["appointmentService<br/>rules + events"]
    SV --> K["@keshavsoft/kschema"]
    SV -- "changed event" --> H["WebSocket hub<br/>src/realtime"]
  end
  K <--> F[("Data/appointments.json")]
  D -- "fetch (REST)" --> R
  H -- "state / call messages" --> D
  H -- "state / call messages" --> S
  S -- "GET /api/display/state on load" --> R
```

**Flow of a call:** doctor clicks *Call* -> `POST /api/appointments/2/call` -> service updates the record through
kschema (and auto-completes the previously called patient) -> service emits `changed` -> hub broadcasts
`state` (snapshot) then `call` (event) to every connected screen -> display re-renders, flashes, plays the chime and speaks.
Status changes send only `state`, so the chime plays **only when someone is newly called**, never on refresh.

```
server.js                    start-up
src/app.js                   Express app, security headers, error handler, wires hub
src/config.js                loads config.json (DataPath / SchemaPath)
src/services/                business rules (the only place that talks to kschema)
src/routes/                  thin REST layer
src/realtime/hub.js          WebSocket broadcast + heartbeat
Config/Schemas/appointments.json   kschema schema (types, enum, pattern, defaults)
Data/appointments.json       the JSON database (git-ignored: patient data)
public/doctor, public/display      one folder per interface: index.html, bindings.json, actions.js, specs.js, index.js
public/shared                shared CSS, fetch wrapper, reconnecting socket helper
test/api.test.js             12 API + WebSocket tests
```

## Behaviour rules (decisions)

* **Appointment number** = kschema's auto primary key (`max + 1`), displayed as `A-001`.
* **Status rules:** *Call* sets `Called` and stamps `calledAt`. Calling a new patient **automatically completes** the
  previously called one (the doctor sees one patient at a time). *Call again* re-announces. Setting `Waiting` clears the timestamps.
* **Current appointment** = the appointment with the most recent `calledAt`. After it is completed the display shows
  "LAST CALLED - Completed" until the next call.
* **Privacy:** display screens receive a public snapshot with **no mobile numbers** (verified by a test).
* **Mobile numbers:** accepts `98765 43210`, `+91 98765-43210`, `09876543210`; stored as 10 digits starting 6-9.
  The same mobile may register several times (families often share one phone).

## REST API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/appointments?status=Waiting` | list (optional status filter) |
| POST | `/api/appointments` | `{ "name", "mobile" }` -> 201 |
| GET | `/api/appointments/current` | current appointment or `null` |
| PATCH | `/api/appointments/:id` | edit name/mobile |
| PATCH | `/api/appointments/:id/status` | `{ "status": "Waiting" \| "Called" \| "Completed" }` |
| POST | `/api/appointments/:id/call` | shortcut for status = Called |
| DELETE | `/api/appointments/:id` | |
| GET | `/api/display/state` | public snapshot for display screens |
| WS | `/ws` | server -> browser: `{type:"state"}` and `{type:"call"}` |

Errors: `{ "error": { "code", "message", "fields?" } }` with 400 / 404 / 500.

## Testing

`npm test` -> 12 automated tests (registration + validation, number generation, JSON persistence, call/auto-complete,
status rules, edit/delete, restart persistence, WebSocket messages, no mobile leak).
The UI was also exercised end-to-end in Chromium (20 checks: register, validation messages, call -> display update,
chime on call but not on status change, refresh recovery, auto-reconnect after server restart, filter/search/edit/delete, no console errors).

Manual check (2 minutes): open both tabs -> register 2 patients -> click *Call* on the first -> display updates and chimes
-> click *Call* on the second -> first becomes *Completed* -> refresh the display tab -> same patient still shown.

## Known limitations (and what I would do next)

* **No authentication** - fine for an assessment, not for patient data. Next step: login for `/doctor/` and the write APIs.
* **kschema stores one JSON file and rewrites it fully on every change, synchronously.** Safe inside one Node process, but
  run only **one** server instance, and a crash mid-write could corrupt the file. Next step: a real database or atomic writes.
* **Numbers can be reused** if the newest appointment is deleted (`max + 1`). Numbers also do not reset daily.
* **Voice announcements** depend on the voices installed in the browser/OS.
* kschema v1.18.1's README describes an older API (`users.insert`); the shipped code uses
  `table(name).query/mutate` with a schema file. Its update/delete match on a field literally named `pk`, which is why the
  primary key column is called `pk` (see `docs/DESIGN_NOTES.md`).

## License

MIT (vendored KeshavSoft libraries keep their own MIT licenses in `public/vendor/*/LICENSE`).
