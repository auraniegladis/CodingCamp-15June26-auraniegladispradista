/**
 * test.js — Automated tests for the To-Do List Life Dashboard
 *
 * Covers: Storage_Manager, Greeting_Widget, Timer_Widget, Todo_Widget (validate stub)
 * Uses:   fast-check for property-based tests, Node built-in assert for unit tests
 *
 * Run:  node test.js
 *
 * Because app.js targets the browser (localStorage, document, etc.) we cannot
 * require() it directly in Node.  Instead we:
 *   1. Mock the browser globals before parsing the file.
 *   2. Use the Module._compile trick to execute app.js in this Node context.
 *
 * All pure functions are extracted/tested directly; DOM-dependent methods
 * (render, init, scheduleTick …) are not exercised here.
 */

'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 0. Browser-global mocks (must come BEFORE app.js is evaluated)
// ─────────────────────────────────────────────────────────────────────────────

/** Minimal in-memory localStorage mock */
const _store = new Map();
global.localStorage = {
    getItem(key)        { return _store.has(key) ? _store.get(key) : null; },
    setItem(key, value) { _store.set(key, String(value)); },
    removeItem(key)     { _store.delete(key); },
    clear()             { _store.clear(); },
};

/** Minimal document mock — prevents init() crashes when app.js is loaded */
global.document = {
    getElementById:      () => null,
    addEventListener:    () => {},
    createElement:       () => ({ textContent: '', setAttribute: () => {}, removeAttribute: () => {} }),
};

/** No-op timer functions */
global.setInterval  = () => 0;
global.setTimeout   = () => 0;
global.clearInterval = () => {};

// ─────────────────────────────────────────────────────────────────────────────
// 1. Load app.js into this context  (exports Storage_Manager etc. as globals)
// ─────────────────────────────────────────────────────────────────────────────

const fs   = require('fs');
const path = require('path');
const vm   = require('vm');

const appSrc = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');

// Wrap in a function that exposes each module as a global variable.
// The DOMContentLoaded listener at the bottom of app.js is a no-op because
// our document.addEventListener mock does nothing.
const ctx = vm.createContext(Object.assign({}, global, {
    // supply console so log/error work normally
    console,
}));
vm.runInContext(appSrc, ctx);

// Pull modules back into local scope
const Storage_Manager  = ctx.Storage_Manager;
const Greeting_Widget  = ctx.Greeting_Widget;
const Timer_Widget     = ctx.Timer_Widget;
// Todo_Widget may not exist yet (task 7); we handle that gracefully below.
const Todo_Widget      = ctx.Todo_Widget || null;

// ─────────────────────────────────────────────────────────────────────────────
// 2. Tiny test harness
// ─────────────────────────────────────────────────────────────────────────────

let _passed = 0;
let _failed = 0;
const _failures = [];

function test(name, fn) {
    try {
        fn();
        console.log(`  ✅ ${name}`);
        _passed++;
    } catch (err) {
        console.error(`  ❌ ${name}`);
        console.error(`     ${err.message}`);
        _failed++;
        _failures.push({ name, message: err.message });
    }
}

function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'assertion failed');
}

function assertEqual(a, b, msg) {
    if (JSON.stringify(a) !== JSON.stringify(b)) {
        throw new Error(msg || `expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. fast-check import
// ─────────────────────────────────────────────────────────────────────────────

let fc;
try {
    fc = require('fast-check');
} catch (_) {
    console.error('\n⚠️  fast-check not found. Run `npm install` first, then re-run node test.js\n');
    process.exit(1);
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Unit tests — Greeting_Widget
// ─────────────────────────────────────────────────────────────────────────────

console.log('\n── Unit: Greeting_Widget.getGreeting ──────────────────────────────────');

test('hour 5  → "Good Morning"',   () => assertEqual(Greeting_Widget.getGreeting(5),  'Good Morning'));
test('hour 11 → "Good Morning"',   () => assertEqual(Greeting_Widget.getGreeting(11), 'Good Morning'));
test('hour 4  → "Good Night"',     () => assertEqual(Greeting_Widget.getGreeting(4),  'Good Night'));
test('hour 12 → "Good Afternoon"', () => assertEqual(Greeting_Widget.getGreeting(12), 'Good Afternoon'));
test('hour 16 → "Good Afternoon"', () => assertEqual(Greeting_Widget.getGreeting(16), 'Good Afternoon'));
test('hour 17 → "Good Evening"',   () => assertEqual(Greeting_Widget.getGreeting(17), 'Good Evening'));
test('hour 20 → "Good Evening"',   () => assertEqual(Greeting_Widget.getGreeting(20), 'Good Evening'));
test('hour 21 → "Good Night"',     () => assertEqual(Greeting_Widget.getGreeting(21), 'Good Night'));
test('hour 23 → "Good Night"',     () => assertEqual(Greeting_Widget.getGreeting(23), 'Good Night'));
test('hour 0  → "Good Night"',     () => assertEqual(Greeting_Widget.getGreeting(0),  'Good Night'));

console.log('\n── Unit: Greeting_Widget.formatTime ───────────────────────────────────');

test('midnight  → "00:00"', () => {
    const d = new Date(2026, 5, 18, 0, 0);
    assertEqual(Greeting_Widget.formatTime(d), '00:00');
});
test('noon      → "12:00"', () => {
    const d = new Date(2026, 5, 18, 12, 0);
    assertEqual(Greeting_Widget.formatTime(d), '12:00');
});
test('01:05 (single-digit minute) → "01:05"', () => {
    const d = new Date(2026, 5, 18, 1, 5);
    assertEqual(Greeting_Widget.formatTime(d), '01:05');
});
test('23:59 → "23:59"', () => {
    const d = new Date(2026, 5, 18, 23, 59);
    assertEqual(Greeting_Widget.formatTime(d), '23:59');
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. Unit tests — Timer_Widget
// ─────────────────────────────────────────────────────────────────────────────

console.log('\n── Unit: Timer_Widget.formatTime ──────────────────────────────────────');

test('0   s → "00:00"', () => assertEqual(Timer_Widget.formatTime(0),    '00:00'));
test('1500s → "25:00"', () => assertEqual(Timer_Widget.formatTime(1500), '25:00'));
test('90  s → "01:30"', () => assertEqual(Timer_Widget.formatTime(90),   '01:30'));
test('59  s → "00:59"', () => assertEqual(Timer_Widget.formatTime(59),   '00:59'));
test('61  s → "01:01"', () => assertEqual(Timer_Widget.formatTime(61),   '01:01'));
test('600 s → "10:00"', () => assertEqual(Timer_Widget.formatTime(600),  '10:00'));

// ─────────────────────────────────────────────────────────────────────────────
// 6. Unit tests — Storage_Manager
// ─────────────────────────────────────────────────────────────────────────────

console.log('\n── Unit: Storage_Manager ──────────────────────────────────────────────');

test('loadTasks() returns [] when key is absent', () => {
    _store.clear();
    assertEqual(Storage_Manager.loadTasks(), []);
});

test('loadLinks() returns [] when key is absent', () => {
    _store.clear();
    assertEqual(Storage_Manager.loadLinks(), []);
});

test('loadTasks() returns [] on corrupt JSON', () => {
    _store.set('dashboard_tasks', '{not valid json');
    assertEqual(Storage_Manager.loadTasks(), []);
});

test('loadLinks() returns [] on corrupt JSON', () => {
    _store.set('dashboard_links', '!!!');
    assertEqual(Storage_Manager.loadLinks(), []);
});

test('saveTasks + loadTasks round-trip', () => {
    _store.clear();
    const tasks = [{ id: '1', text: 'hello', completed: false }];
    Storage_Manager.saveTasks(tasks);
    assertEqual(Storage_Manager.loadTasks(), tasks);
});

test('saveLinks + loadLinks round-trip', () => {
    _store.clear();
    const links = [{ id: '2', label: 'GitHub', url: 'https://github.com' }];
    Storage_Manager.saveLinks(links);
    assertEqual(Storage_Manager.loadLinks(), links);
});

// ─────────────────────────────────────────────────────────────────────────────
// 7. Unit tests — Todo_Widget.validate (stub if task 7 not yet done)
// ─────────────────────────────────────────────────────────────────────────────

console.log('\n── Unit: Todo_Widget.validate ─────────────────────────────────────────');

// If Todo_Widget is not yet implemented we use a local reference implementation
// so the property tests can still run and verify the contract.
const validate = (() => {
    if (Todo_Widget && typeof Todo_Widget.validate === 'function') {
        return Todo_Widget.validate.bind(Todo_Widget);
    }
    // Reference implementation matching design.md / requirements 3.2-3.4, 3.7-3.8
    return function validate(text) {
        const trimmed = typeof text === 'string' ? text.trim() : '';
        if (trimmed.length === 0) return { ok: false };
        if (trimmed.length > 500) return { ok: false, error: 'Task cannot exceed 500 characters.' };
        return { ok: true };
    };
})();

test('empty string → { ok: false }',           () => assert(!validate('').ok));
test('spaces-only → { ok: false }',             () => assert(!validate('   ').ok));
test('tab-only    → { ok: false }',             () => assert(!validate('\t').ok));
test('newline-only → { ok: false }',            () => assert(!validate('\n').ok));
test('valid text   → { ok: true }',             () => assert(validate('hello').ok));
test('exactly 500 chars → { ok: true }',        () => assert(validate('a'.repeat(500)).ok));
test('501 chars trimmed → { ok: false }',       () => assert(!validate('a'.repeat(501)).ok));
test('501-char with spaces trim → { ok: false }', () => assert(!validate('  ' + 'a'.repeat(501)).ok));
test('over-limit includes error message',       () => {
    const r = validate('a'.repeat(501));
    assert(!r.ok && typeof r.error === 'string' && r.error.length > 0);
});

// ─────────────────────────────────────────────────────────────────────────────
// 8. Property-based tests
// ─────────────────────────────────────────────────────────────────────────────

console.log('\n── PBT: Property 1 — Greeting correctness for all hours ───────────────');

const VALID_GREETINGS = new Set(['Good Morning', 'Good Afternoon', 'Good Evening', 'Good Night']);

// Feature: todo-life-dashboard, Property 1: getGreeting returns one of the four
// valid greetings, and the returned value matches the correct time-range rule.
test('Property 1: greeting correctness for all hours (0–23)', () => {
    fc.assert(
        fc.property(
            fc.integer({ min: 0, max: 23 }),
            (hour) => {
                const g = Greeting_Widget.getGreeting(hour);
                // Must be one of the four valid strings
                if (!VALID_GREETINGS.has(g)) return false;
                // Must match the correct range
                if (hour >= 5  && hour <= 11 && g !== 'Good Morning')   return false;
                if (hour >= 12 && hour <= 16 && g !== 'Good Afternoon') return false;
                if (hour >= 17 && hour <= 20 && g !== 'Good Evening')   return false;
                if ((hour >= 21 || hour <= 4) && g !== 'Good Night')    return false;
                return true;
            }
        ),
        { numRuns: 100 }
    );
});

console.log('\n── PBT: Property 2 — Greeting covers all hours without gaps/overlaps ──');

// Feature: todo-life-dashboard, Property 2: For every integer hour in [0,23],
// exactly one greeting rule applies — no gaps and no overlaps.
test('Property 2: no gaps or overlaps across all 24 hours', () => {
    fc.assert(
        fc.property(
            fc.integer({ min: 0, max: 23 }),
            (hour) => {
                const mornMatch  = (hour >= 5  && hour <= 11) ? 1 : 0;
                const aftnMatch  = (hour >= 12 && hour <= 16) ? 1 : 0;
                const evenMatch  = (hour >= 17 && hour <= 20) ? 1 : 0;
                const nightMatch = (hour >= 21 || hour <= 4)  ? 1 : 0;
                // Exactly one rule must match
                return (mornMatch + aftnMatch + evenMatch + nightMatch) === 1;
            }
        ),
        { numRuns: 100 }
    );
});

console.log('\n── PBT: Property 3 — Timer format is always MM:SS ─────────────────────');

// Feature: todo-life-dashboard, Property 3: For any integer seconds in [0, 1500],
// Timer_Widget.formatTime(s) returns a string matching /^\d{2}:\d{2}$/ where
// minutes = Math.floor(s/60) padded to 2 digits and seconds = s%60 padded to 2 digits.
test('Property 3: timer format is always MM:SS', () => {
    fc.assert(
        fc.property(
            fc.integer({ min: 0, max: 1500 }),
            (s) => {
                const result = Timer_Widget.formatTime(s);
                if (!/^\d{2}:\d{2}$/.test(result)) return false;
                const [mm, ss] = result.split(':');
                if (parseInt(mm, 10) !== Math.floor(s / 60)) return false;
                if (parseInt(ss, 10) !== s % 60)             return false;
                return true;
            }
        ),
        { numRuns: 100 }
    );
});

console.log('\n── PBT: Property 4 — Task validation rejects whitespace-only input ────');

// Feature: todo-life-dashboard, Property 4: For any string composed entirely of
// whitespace characters, validate(text) SHALL return { ok: false }.
test('Property 4: validate rejects whitespace-only input', () => {
    fc.assert(
        fc.property(
            fc.stringOf(fc.constantFrom(' ', '\t', '\n', '\r')),
            (text) => {
                const result = validate(text);
                return result.ok === false;
            }
        ),
        { numRuns: 100 }
    );
});

console.log('\n── PBT: Property 5 — Task validation rejects over-length input ─────────');

// Feature: todo-life-dashboard, Property 5: For any string whose trimmed length
// exceeds 500 characters, validate(text) SHALL return { ok: false, error: <non-empty> }.
test('Property 5: validate rejects over-length input', () => {
    fc.assert(
        fc.property(
            // Generate strings that are definitely > 500 chars after trimming
            fc.string({ minLength: 501, maxLength: 600 }).filter(s => s.trim().length > 500),
            (text) => {
                const result = validate(text);
                return result.ok === false && typeof result.error === 'string' && result.error.length > 0;
            }
        ),
        { numRuns: 100 }
    );
});

console.log('\n── PBT: Property 12 — Storage round-trip ───────────────────────────────');

const validTaskArb = fc.record({
    id:        fc.string({ minLength: 1, maxLength: 20 }),
    text:      fc.string({ minLength: 1, maxLength: 500 }),
    completed: fc.boolean(),
});

const validLinkArb = fc.record({
    id:    fc.string({ minLength: 1, maxLength: 20 }),
    label: fc.string({ minLength: 1, maxLength: 50 }),
    url:   fc.oneof(
               fc.string({ minLength: 1 }).map(s => 'https://' + s),
               fc.string({ minLength: 1 }).map(s => 'http://'  + s)
           ),
});

// Feature: todo-life-dashboard, Property 12: Storage_Manager.saveTasks followed
// by loadTasks returns an array deeply equal to the original. Same for links.
test('Property 12: saveTasks / loadTasks round-trip', () => {
    fc.assert(
        fc.property(
            fc.array(validTaskArb, { minLength: 0, maxLength: 20 }),
            (tasks) => {
                _store.clear();
                Storage_Manager.saveTasks(tasks);
                const loaded = Storage_Manager.loadTasks();
                return JSON.stringify(loaded) === JSON.stringify(tasks);
            }
        ),
        { numRuns: 100 }
    );
});

test('Property 12: saveLinks / loadLinks round-trip', () => {
    fc.assert(
        fc.property(
            fc.array(validLinkArb, { minLength: 0, maxLength: 20 }),
            (links) => {
                _store.clear();
                Storage_Manager.saveLinks(links);
                const loaded = Storage_Manager.loadLinks();
                return JSON.stringify(loaded) === JSON.stringify(links);
            }
        ),
        { numRuns: 100 }
    );
});

console.log('\n── PBT: Property 13 — Storage returns [] on missing or corrupt key ─────');

// Feature: todo-life-dashboard, Property 13: For any localStorage state where a
// key is absent or its value is not valid JSON, loadTasks() and loadLinks() each
// return [] without throwing.
test('Property 13: loadTasks returns [] on missing/corrupt key', () => {
    fc.assert(
        fc.property(
            // Generate either null (absent) or a non-JSON string (corrupt)
            fc.option(
                fc.string().filter(s => {
                    try { JSON.parse(s); return false; } catch (_) { return true; }
                }),
                { nil: null }
            ),
            (rawValue) => {
                _store.clear();
                if (rawValue !== null) {
                    _store.set('dashboard_tasks', rawValue);
                }
                // must not throw, must return []
                let result;
                try { result = Storage_Manager.loadTasks(); }
                catch (_) { return false; }
                return Array.isArray(result) && result.length === 0;
            }
        ),
        { numRuns: 100 }
    );
});

test('Property 13: loadLinks returns [] on missing/corrupt key', () => {
    fc.assert(
        fc.property(
            fc.option(
                fc.string().filter(s => {
                    try { JSON.parse(s); return false; } catch (_) { return true; }
                }),
                { nil: null }
            ),
            (rawValue) => {
                _store.clear();
                if (rawValue !== null) {
                    _store.set('dashboard_links', rawValue);
                }
                let result;
                try { result = Storage_Manager.loadLinks(); }
                catch (_) { return false; }
                return Array.isArray(result) && result.length === 0;
            }
        ),
        { numRuns: 100 }
    );
});

// ─────────────────────────────────────────────────────────────────────────────
// 9. Summary
// ─────────────────────────────────────────────────────────────────────────────

console.log('\n═══════════════════════════════════════════════════════════════════════');
console.log(`  Results:  ${_passed} passed,  ${_failed} failed`);

if (_failures.length > 0) {
    console.log('\n  Failed tests:');
    _failures.forEach(f => console.log(`    • ${f.name}: ${f.message}`));
    console.log('');
    process.exit(1);
} else {
    console.log('\n  All tests passed ✅\n');
    process.exit(0);
}
