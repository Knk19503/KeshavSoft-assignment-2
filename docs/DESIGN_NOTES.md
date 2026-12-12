# Design notes & debugging log

## 1. Discovering the KeshavSoft libraries
Listed the organization's repositories (GitHub API) and npm packages, then mapped each requirement to a library:

| Need | Candidates looked at | Chosen | Reason |
|---|---|---|---|
| JSON file CRUD | `kschema`, `json-write-path`, `json-api-builder*` | **kschema** | Purpose-built "schema-driven JSON database"; auto PK, validation. |
| Build DOM from data | `json-to-tag`, `json-renderers*`, `json-to-dom-table`, `spec-to-dom` | **json-to-tag** | Smallest self-contained build (3.5 KB); `json-renderers*` / `json-to-dom-table` bring multi-stage instruction pipelines that are too heavy for two screens. |
| DOM events | `dom-primitive-bindings` | **dom-primitive-bindings** | Delegated listeners survive re-rendering the table. |
| WebSocket client | `ws-primitive-bindings` | **ws-primitive-bindings** | Declarative message-`type` routing. |
| WebSocket server | none in the org | `ws` (listed in README) | Node has no built-in server. |

## 2. Findings from reading the library source (debugging)
1. **kschema README is out of date.** It shows `kschema.table("users").insert(...)`. The v18 code exposes
   `table(name).query.findAll()` and `table(name).mutate.insertWithChecks(record)` and *requires* a schema file in
   `SchemaPath` plus `loadConfig({ DataPath, SchemaPath })`.
2. **Update and delete compare `r.pk === pk`** (literal property `pk`), not the schema's primary-key column. Naming the
   primary key `pk` makes `updateWithChecks` / `deleteWithChecks` work. Also they compare with `===`, so ids from URLs
   are converted with `Number()`.
3. **`updateWithChecks` validates the whole merged record**, so a status-only update fails "name is required". The service
   always sends the full record (existing + changes).
4. Scaffold schemas use `defaultvalue` but the validator reads `defaultValue` - this project uses `defaultValue`.
5. **ws-primitive-bindings passes the whole decoded message** (`{type, payload}`) to the action, not only the payload.
   (The first display version rendered nothing until this was fixed - caught by the browser test.)
6. kschema keeps config in a module-level variable; the service re-loads its own config before each call so that several
   instances (tests) cannot interfere.
7. A strict Content-Security-Policy is set; it blocked inline `style=""` attributes, so styling lives only in CSS files.

## 3. Why these design choices
* **WebSocket only server -> browser.** The display is read-only; commands use ordinary REST. Simple, and easy to test.
* **`state` + `call` messages.** `state` is idempotent (safe to re-send any time); `call` is the one event that triggers
  sound. That removes the "did the chime already play?" problem after refresh/reconnect.
* **Doctor screen re-fetches the list on every `state`.** Keeps one source of truth (the file) and makes multiple doctor
  tabs consistent; bursts are coalesced.
* **Public snapshot for displays** excludes mobile numbers (least privilege).
* **Pure `specs.js` modules** (data -> JSON spec) keep rendering logic free of DOM code.
