# Design Document — To-Do List Life Dashboard

## Overview

The To-Do List Life Dashboard is a zero-dependency, single-page web application delivered as three static files: `index.html`, `style.css`, and `app.js`. There is no build step, no server, and no external network dependency after the initial load.

All application logic lives in `app.js`, organized as five cooperating modules sharing a single global scope: `Storage_Manager`, `Greeting_Widget`, `Timer_Widget`, `Todo_Widget`, and `Links_Widget`. Each widget owns its own DOM subtree, its own state, and its own event listeners. The only cross-module coupling is that the four widget modules call `Storage_Manager` to read and write Local Storage.

**Key design decisions:**

- **No classes, no bundler** — plain ES6 module-pattern objects (object literals with init functions) keep the code readable without a build step.
- **Single source of truth per widget** — each widget keeps an in-memory array (`tasks[]`, `links[]`) and treats Local Storage as a write-through cache; on load the cache is read once to restore state.
- **Declarative DOM rendering** — each widget has a `render()` function that rebuilds its list from the in-memory array on every mutation; this trades a tiny amount of CPU for a dramatic reduction in consistency bugs.
- **No inline styles or handlers** — all styling in `style.css`, all event delegation in `app.js`, matching the project constraints exactly.

---

## Architecture

```mermaid
graph TD
    subgraph Browser
        HTML[index.html]
        CSS[style.css]
        JS[app.js]
    end

    subgraph app.js modules
        SM[Storage_Manager]
        GW[Greeting_Widget]
        TW[Timer_Widget]
        TOW[Todo_Widget]
        LW[Links_Widget]
    end

    subgraph Web APIs
        LS[(localStorage)]
        DATE[Date API]
        SI[setInterval / setTimeout]
    end

    HTML --> CSS
    HTML --> JS
    JS --> GW
    JS --> TW
    JS --> TOW
    JS --> LW
    GW --> DATE
    GW --> SI
    TW --> SI
    TOW --> SM
    LW --> SM
    SM --> LS
```

### Module interaction summary

| Caller | Callee | When |
|---|---|---|
| `Todo_Widget` | `Storage_Manager.saveTasks()` | Every task mutation |
| `Links_Widget` | `Storage_Manager.saveLinks()` | Every link mutation |
| `Todo_Widget` | `Storage_Manager.loadTasks()` | `DOMContentLoaded` |
| `Links_Widget` | `Storage_Manager.loadLinks()` | `DOMContentLoaded` |
| `Greeting_Widget` | `Date` API | Every minute tick |
| `Timer_Widget` | `setInterval` | While countdown running |

---

## File Structure

```
/
├── index.html    # Semantic HTML skeleton; widget containers; no inline style/handlers
├── style.css     # All visual styling; CSS Grid layout; responsive breakpoint at 768px
└── app.js        # All behavior; five module objects; DOMContentLoaded entry point
```

---

## Components and Interfaces

### Storage_Manager

Responsible for all Local Storage I/O. Exposed as a plain object.

```js
const Storage_Manager = {
    TASKS_KEY:  'dashboard_tasks',
    LINKS_KEY:  'dashboard_links',

    // Returns parsed Task[] or [] on failure
    loadTasks()  { ... },

    // Returns parsed Quick_Link[] or [] on failure
    loadLinks()  { ... },

    // Serializes tasks array and writes to Local Storage
    // Returns true on success, false if storage throws (quota exceeded, etc.)
    saveTasks(tasks)  { ... },

    // Serializes links array and writes to Local Storage
    // Returns true on success, false if storage throws
    saveLinks(links)  { ... },

    // Internal helper used by both load methods
    _load(key)   { ... },

    // Internal helper used by both save methods
    _save(key, array) { ... },
};
```

**Error contract:** If `JSON.parse` throws on load, `_load` catches the exception, logs `[Storage_Manager] Failed to parse "${key}": <error>` to `console.error`, and returns `[]`. If `localStorage.setItem` throws on save (e.g. quota exceeded), `_save` catches, logs the error, and returns `false` so callers can surface UI feedback.

---

### Greeting_Widget

Owns the `#Greeting_Widget` DOM section. Computes and renders time, date, and greeting. Schedules itself to re-render at every minute boundary.

```js
const Greeting_Widget = {
    // Binds DOM references, renders immediately, schedules tick
    init() { ... },

    // Rebuilds time, date, greeting text from new Date()
    render() { ... },

    // Returns "Good Morning" | "Good Afternoon" | "Good Evening" | "Good Night"
    // Pure function — only depends on the hour integer (0–23)
    getGreeting(hour) { ... },

    // Returns zero-padded "HH:MM" string
    formatTime(date) { ... },

    // Returns "Weekday, Month Day Year" string e.g. "Thursday, June 18 2026"
    formatDate(date) { ... },

    // Schedules render() at the next minute boundary, then every 60 000 ms
    scheduleTick() { ... },
};
```

**Tick scheduling:** On `init`, `render()` fires immediately. Then `setTimeout` waits until the start of the next minute `(60 - seconds) * 1000 ms`, fires `render()`, then starts a `setInterval` of 60 000 ms. This ensures the display always matches wall-clock minutes without drift.

---

### Timer_Widget

Implements a simple state machine with three states: `IDLE`, `RUNNING`, `PAUSED`. The initial display and post-reset display is `25:00`.

```
States:    IDLE ──start──► RUNNING ──stop──► PAUSED ──start──► RUNNING
                │                │                              │
                │                └──────reset──────────────────►┘
                │                                               │
                └───────────────────────countdown=0─────────── COMPLETE
```

```js
const Timer_Widget = {
    TOTAL_SECONDS: 25 * 60,   // 1500
    state: 'IDLE',             // 'IDLE' | 'RUNNING' | 'PAUSED' | 'COMPLETE'
    remaining: 1500,           // seconds left
    intervalId: null,

    init()          { ... },   // bind DOM, render, attach listeners
    start()         { ... },   // IDLE/PAUSED → RUNNING; set interval
    stop()          { ... },   // RUNNING → PAUSED; clear interval
    reset()         { ... },   // any → IDLE; remaining = 1500; clear interval
    tick()          { ... },   // decrement remaining; check for 0
    render()        { ... },   // update display, button states, complete label
    formatTime(s)   { ... },   // seconds → "MM:SS"
};
```

**Button state rules (matches Requirements 2.6–2.9):**

| State | Start enabled | Stop enabled |
|---|---|---|
| IDLE / PAUSED (remaining > 0) | ✓ | ✗ |
| RUNNING | ✗ | ✓ |
| COMPLETE (remaining = 0) | ✗ | ✗ |

---

### Todo_Widget

Manages an in-memory `tasks[]` array and re-renders the list on every mutation.

```js
const Todo_Widget = {
    tasks: [],          // Task[]
    editingId: null,    // id of task currently in edit mode, or null

    init()                      { ... },  // load from Storage_Manager, render, attach input listener
    addTask(text)               { ... },  // validate, push, save, render
    deleteTask(id)              { ... },  // splice, save, render
    toggleTask(id)              { ... },  // flip completed, save, render
    beginEdit(id)               { ... },  // set editingId, render (shows input)
    confirmEdit(id, text)       { ... },  // validate, update task.text, save, render
    cancelEdit()                { ... },  // clear editingId, render
    validate(text)              { ... },  // returns { ok, error } — pure function
    render()                    { ... },  // rebuilds #todo-list innerHTML
    renderTask(task)            { ... },  // returns HTML string for one task row
};
```

**Validation rules (Requirements 3.2–3.4, 3.7–3.8):**
- Trim whitespace first.
- Empty or whitespace-only → reject with no error message shown (focus input).
- Length > 500 chars → reject with inline error "Task cannot exceed 500 characters."

---

### Links_Widget

Manages an in-memory `links[]` array capped at 20 entries.

```js
const Links_Widget = {
    links: [],          // Quick_Link[]
    MAX_LINKS: 20,

    init()                      { ... },  // load from Storage_Manager, render, attach form listener
    addLink(label, url)         { ... },  // validate, push, save, render — returns false on save failure
    deleteLink(id)              { ... },  // splice, save, render
    validateLink(label, url)    { ... },  // returns { ok, errors: {} } — pure function
    render()                    { ... },  // rebuilds #links-list and controls
    renderLink(link)            { ... },  // returns HTML string for one link button + delete
};
```

**Validation rules (Requirements 4.2–4.3, 4.9):**
- Label: non-empty, ≤ 50 chars.
- URL: starts with `http://` or `https://`.
- At capacity (20 links): submit button disabled, inline message shown.

**Storage failure (Requirement 4.10):** If `Storage_Manager.saveLinks()` returns `false`, `addLink` does NOT push to `links[]`, does NOT call `render()`, and shows an inline error "Could not save link. Storage may be full."

---

## Data Models

### Task

```js
/**
 * @typedef {Object} Task
 * @property {string}  id         - Unique identifier, e.g. crypto.randomUUID() or Date.now().toString()
 * @property {string}  text       - Task description; 1–500 characters (trimmed)
 * @property {boolean} completed  - false = incomplete, true = complete
 */
```

Example:
```json
{
  "id": "1718700000000",
  "text": "Write the design document",
  "completed": false
}
```

### Quick_Link

```js
/**
 * @typedef {Object} Quick_Link
 * @property {string} id     - Unique identifier
 * @property {string} label  - Display label; 1–50 characters
 * @property {string} url    - Full URL; must start with http:// or https://
 */
```

Example:
```json
{
  "id": "1718700001234",
  "label": "GitHub",
  "url": "https://github.com"
}
```

### Local Storage format

| Key | Value |
|---|---|
| `dashboard_tasks` | JSON-serialized `Task[]` |
| `dashboard_links` | JSON-serialized `Quick_Link[]` |

---

## HTML Structure Outline

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Life Dashboard</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main id="dashboard" class="dashboard-grid">

    <!-- Widget 1 -->
    <section id="Greeting_Widget" class="widget" aria-label="Time and greeting">
      <p id="greeting-text" class="greeting-text"></p>
      <p id="time-display"  class="time-display"></p>
      <p id="date-display"  class="date-display"></p>
    </section>

    <!-- Widget 2 -->
    <section id="Timer_Widget" class="widget" aria-label="Focus timer">
      <h2 class="widget-heading">Focus Timer</h2>
      <p id="timer-display" class="timer-display" aria-live="polite"></p>
      <p id="timer-complete-msg" class="timer-complete-msg" hidden></p>
      <div class="timer-controls">
        <button id="timer-start" type="button">Start</button>
        <button id="timer-stop"  type="button" disabled>Stop</button>
        <button id="timer-reset" type="button">Reset</button>
      </div>
    </section>

    <!-- Widget 3 -->
    <section id="Todo_Widget" class="widget" aria-label="To-do list">
      <h2 class="widget-heading">To-Do List</h2>
      <form id="todo-form" novalidate>
        <input id="todo-input" type="text" placeholder="Add a task…"
               maxlength="510" autocomplete="off" aria-label="New task text">
        <button type="submit">Add</button>
      </form>
      <p id="todo-error" class="inline-error" hidden></p>
      <ul id="todo-list" class="task-list" aria-live="polite"></ul>
    </section>

    <!-- Widget 4 -->
    <section id="Links_Widget" class="widget" aria-label="Quick links">
      <h2 class="widget-heading">Quick Links</h2>
      <form id="links-form" novalidate>
        <input id="links-label-input" type="text" placeholder="Label"
               maxlength="55" autocomplete="off" aria-label="Link label">
        <input id="links-url-input"   type="url"  placeholder="https://example.com"
               autocomplete="off" aria-label="Link URL">
        <button id="links-submit" type="submit">Add Link</button>
      </form>
      <p id="links-error"   class="inline-error" hidden></p>
      <p id="links-max-msg" class="inline-info"  hidden>Maximum 20 links reached.</p>
      <div id="links-list"  class="links-list"   aria-live="polite"></div>
      <p id="links-empty-msg" class="empty-state">No links yet. Add one above!</p>
    </section>

  </main>
  <script src="app.js"></script>
</body>
</html>
```

---

## CSS Layout Strategy

### Desktop layout (≥ 768 px) — CSS Grid

All four widgets fit on one screen at 1280 × 800 without vertical scroll. A 2 × 2 grid achieves this:

```
┌─────────────────────┬─────────────────────┐
│   Greeting_Widget   │    Timer_Widget      │
│   (top-left)        │    (top-right)       │
├─────────────────────┼─────────────────────┤
│   Todo_Widget       │    Links_Widget      │
│   (bottom-left)     │    (bottom-right)    │
└─────────────────────┴─────────────────────┘
```

```css
.dashboard-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: auto auto;
  gap: 1rem;
  padding: 1rem;
  height: 100vh;
  box-sizing: border-box;
}
```

Each `.widget` uses `overflow-y: auto` so that a very long task list scrolls inside its own cell rather than pushing the page.

### Mobile layout (< 768 px) — single column

```css
@media (max-width: 767px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
    height: auto;
  }
}
```

### Typography

```css
:root {
  --font-size-body: 14px;     /* minimum per Requirement 6.4 */
  --font-size-heading: 18px;  /* 14 × 1.285 ≥ 1.25× */
  --color-text:   #1a1a1a;    /* on white → ~19:1 ratio ✓ */
  --color-bg:     #ffffff;
  --color-accent: #2563eb;    /* blue, 4.6:1 on white ✓ */
}

body { font-size: var(--font-size-body); }
.widget-heading { font-size: var(--font-size-heading); }
```

### WCAG 2.1 AA

| Pair | Ratio | Passes |
|---|---|---|
| `#1a1a1a` on `#ffffff` (body text) | ~19:1 | AA (needs 4.5:1) ✓ |
| `#2563eb` on `#ffffff` (accent/buttons) | ~4.6:1 | AA ✓ |
| Strikethrough completed tasks (mid-grey `#6b7280` on white) | ~4.6:1 | AA ✓ |

---

## State Management Approach

There is no global state object. Each widget owns its state privately:

| Widget | In-memory state | Persistence |
|---|---|---|
| `Greeting_Widget` | None (reads `Date` on each tick) | N/A |
| `Timer_Widget` | `state`, `remaining`, `intervalId` | None (resets on reload by design) |
| `Todo_Widget` | `tasks[]`, `editingId` | `dashboard_tasks` via Storage_Manager |
| `Links_Widget` | `links[]` | `dashboard_links` via Storage_Manager |

**Mutation flow (Todo_Widget example):**
```
user action
  → validate input
  → update in-memory tasks[]
  → Storage_Manager.saveTasks(tasks)   ← write-through
  → render()                           ← rebuild DOM from tasks[]
```

This unidirectional flow means the DOM is always derived from in-memory state, and in-memory state is always a superset of what is in Local Storage.

---

## Error Handling Strategy

| Scenario | Handler | User feedback |
|---|---|---|
| Local Storage parse failure on load | `Storage_Manager._load` catches JSON.parse error, returns `[]`, logs to console | None visible (graceful degradation to empty state) |
| Local Storage write failure (quota) | `Storage_Manager._save` catches setItem error, returns `false` | Links_Widget shows "Could not save link. Storage may be full." Task operations show no inline error but log to console (write failures for tasks are extremely unlikely given small data size) |
| Empty task submission | `Todo_Widget.validate` | No error message; input is focused (per Requirement 3.3) |
| Task > 500 chars | `Todo_Widget.validate` | Inline error below input |
| Empty/invalid link fields | `Links_Widget.validateLink` | Inline error identifying invalid field(s) |
| At 20-link capacity | `Links_Widget.render` | Submit button disabled; inline info message |
| Timer start at 00:00 | `Timer_Widget.start` guard | Action silently ignored (per Requirement 2.9) |

All caught exceptions are logged via `console.error` with a `[ModuleName]` prefix to aid debugging without exposing details to end users.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Greeting correctness for all hours

*For any* integer hour in [0, 23], `Greeting_Widget.getGreeting(hour)` SHALL return exactly one of {"Good Morning", "Good Afternoon", "Good Evening", "Good Night"}, and the returned value SHALL match the time-range rules in Requirements 1.3–1.6.

**Validates: Requirements 1.3, 1.4, 1.5, 1.6**

### Property 2: Greeting covers all hours without gaps or overlaps

*For any* integer hour in [0, 23], exactly one greeting rule applies. No hour maps to two greetings, and no hour is left without a greeting.

**Validates: Requirements 1.3, 1.4, 1.5, 1.6**

### Property 3: Timer format is always MM:SS

*For any* integer number of remaining seconds in [0, 1500], `Timer_Widget.formatTime(s)` SHALL return a string matching the pattern `^\d{2}:\d{2}$` where the minutes part equals `Math.floor(s / 60)` zero-padded to 2 digits and the seconds part equals `s % 60` zero-padded to 2 digits.

**Validates: Requirements 2.1, 2.2**

### Property 4: Task validation rejects whitespace-only input

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines), `Todo_Widget.validate(text)` SHALL return `{ ok: false }`.

**Validates: Requirements 3.3**

### Property 5: Task validation rejects over-length input

*For any* string whose trimmed length exceeds 500 characters, `Todo_Widget.validate(text)` SHALL return `{ ok: false, error: <non-empty string> }`.

**Validates: Requirements 3.4, 3.7**

### Property 6: Task addition round-trip

*For any* valid task text (non-empty, ≤ 500 chars after trimming), after `Todo_Widget.addTask(text)` is called, the task SHALL appear in `Todo_Widget.tasks` with `completed: false` and its trimmed text. Serializing `tasks` and parsing the result SHALL produce an array equal in length and content to `tasks`.

**Validates: Requirements 3.2, 5.1**

### Property 7: Task list size invariant after add

*For any* task list of length N and any valid task text, after `addTask` the list length SHALL be N + 1.

**Validates: Requirements 3.2**

### Property 8: Task list size invariant after delete

*For any* task list of length N ≥ 1 and any id present in the list, after `deleteTask(id)` the list length SHALL be N − 1 and the deleted id SHALL not appear in the list.

**Validates: Requirements 3.10**

### Property 9: Toggle completion is an involution

*For any* task, applying `toggleTask(id)` twice SHALL return the task to its original `completed` value.

**Validates: Requirements 3.5**

### Property 10: Link validation rejects invalid URLs

*For any* string that does not start with `"http://"` or `"https://"`, `Links_Widget.validateLink(label, url)` SHALL return `{ ok: false }` regardless of the label value (assuming label is otherwise valid).

**Validates: Requirements 4.2, 4.3**

### Property 11: Link addition round-trip

*For any* valid label (non-empty, ≤ 50 chars) and valid URL (starts with `http://` or `https://`), after `Links_Widget.addLink(label, url)` the link SHALL appear in `Links_Widget.links`. Serializing `links` and parsing the result SHALL produce an array equal in length and content to `links`.

**Validates: Requirements 4.2, 5.2**

### Property 12: Storage_Manager load is the inverse of save (round-trip)

*For any* array of Task objects, calling `Storage_Manager.saveTasks(tasks)` followed by `Storage_Manager.loadTasks()` SHALL return an array deeply equal to `tasks`. The same property holds for `saveLinks` / `loadLinks` with Quick_Link arrays.

**Validates: Requirements 5.1, 5.2, 5.3**

### Property 13: Storage_Manager returns empty array on missing or corrupt key

*For any* Local Storage state where a key is absent or its value is not valid JSON, `Storage_Manager.loadTasks()` and `Storage_Manager.loadLinks()` SHALL each return `[]` without throwing.

**Validates: Requirements 5.4**

---

## Testing Strategy

### Dual testing approach

The project uses two complementary layers of automated testing:

- **Unit / example tests** — verify specific concrete scenarios, edge cases, and error conditions.
- **Property-based tests** — verify universal invariants across many randomly generated inputs.

Because all business logic (validation, formatting, state transitions, serialization) is written as pure functions or easily mockable modules, both test layers can run entirely in Node.js without a browser, using:

- **Property-based testing library:** [fast-check](https://github.com/dubzzz/fast-check) (the standard choice for JavaScript PBT)
- **Test runner:** any lightweight runner (e.g., Node's built-in `node:test` or Vitest) that requires no build step beyond `node test.js`

Each property-based test runs a **minimum of 100 iterations**. Each test is tagged with a comment in the format:

```
// Feature: todo-life-dashboard, Property N: <property_text>
```

### Unit test coverage targets

| Module | Key unit tests |
|---|---|
| `Greeting_Widget.getGreeting` | All four boundary hours (5, 12, 17, 21) and their neighbors |
| `Greeting_Widget.formatTime` | Midnight (00:00), noon (12:00), single-digit minutes |
| `Greeting_Widget.formatDate` | Known date strings for multiple locales |
| `Timer_Widget.formatTime` | 0 s → "00:00", 1500 s → "25:00", 90 s → "01:30" |
| `Timer_Widget` state machine | Start→tick→stop→start→reset sequence |
| `Todo_Widget.validate` | Empty string, spaces-only, exactly 500 chars, 501 chars |
| `Links_Widget.validateLink` | Both protocol prefixes, missing prefix, empty fields |
| `Storage_Manager` | Parse failure returns `[]`, successful round-trip |

### Property-based test mapping

| Design Property | fast-check generators | What varies |
|---|---|---|
| Property 1 & 2 | `fc.integer({ min: 0, max: 23 })` | Hour value |
| Property 3 | `fc.integer({ min: 0, max: 1500 })` | Remaining seconds |
| Property 4 | `fc.stringOf(fc.constantFrom(' ','\t','\n'))` | Whitespace-only strings |
| Property 5 | `fc.string({ minLength: 501 })` | Strings > 500 chars |
| Property 6 & 7 | `fc.array(validTaskArb)` + `fc.string(...)` | Task lists + new task text |
| Property 8 | `fc.array(validTaskArb, {minLength:1})` + pick random id | Task lists + deletion target |
| Property 9 | `fc.array(validTaskArb, {minLength:1})` + pick random id | Task lists + toggle target |
| Property 10 | `fc.string()` filtered to non-http/https | URL strings |
| Property 11 & 12 | `fc.array(validLinkArb)` + valid link fields | Link lists |
| Property 12 (Storage) | `fc.array(validTaskArb)`, `fc.array(validLinkArb)` | Arbitrary data arrays |
| Property 13 | `fc.option(fc.string())` for raw LS value | Missing/corrupt LS values |

### Integration / smoke tests

A small set of browser-level smoke tests (can be run manually or via Playwright) cover:

- Page loads in < 2 s and all four widget sections are visible.
- Tasks and links persist across a simulated page reload (clear state, add items, reload, verify).
- No uncaught errors in the browser console during normal use.

These are not property-based; 1–3 representative examples suffice for infrastructure-level verification (Requirement 7.1).
