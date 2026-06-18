// =============================================================================
// Storage_Manager
// Handles all Local Storage I/O for the dashboard.
// Keys: 'dashboard_tasks', 'dashboard_links'
// Requirements: 5.1, 5.2, 5.3, 5.4
// =============================================================================

const Storage_Manager = {
    TASKS_KEY: 'dashboard_tasks',
    LINKS_KEY: 'dashboard_links',

    /**
     * Internal load helper.
     * Reads the value at `key` from localStorage, parses it as JSON, and returns
     * the resulting array. On any failure (key absent, invalid JSON, etc.) logs a
     * descriptive error and returns an empty array.
     *
     * @param {string} key - The localStorage key to read.
     * @returns {Array} Parsed array, or [] on failure.
     */
    _load(key) {
        try {
            const raw = localStorage.getItem(key);
            // getItem returns null when the key is absent; JSON.parse(null) === null
            // which is not an array, so we must guard here.
            if (raw === null) return [];
            const parsed = JSON.parse(raw);
            // Guard against stored non-array values (e.g. a bare number or object)
            return Array.isArray(parsed) ? parsed : [];
        } catch (err) {
            console.error(`[Storage_Manager] Failed to parse "${key}": ${err}`);
            return [];
        }
    },

    /**
     * Internal save helper.
     * Serializes `array` as JSON and writes it to localStorage under `key`.
     * Returns true on success, false if localStorage throws (e.g. quota exceeded).
     *
     * @param {string} key   - The localStorage key to write.
     * @param {Array}  array - The array to serialize and store.
     * @returns {boolean} true on success, false on failure.
     */
    _save(key, array) {
        try {
            localStorage.setItem(key, JSON.stringify(array));
            return true;
        } catch (err) {
            console.error(err);
            return false;
        }
    },

    /**
     * Load all saved tasks from localStorage.
     * @returns {Array} Task[], or [] if absent / unparseable.
     */
    loadTasks() {
        return this._load(this.TASKS_KEY);
    },

    /**
     * Load all saved quick links from localStorage.
     * @returns {Array} Quick_Link[], or [] if absent / unparseable.
     */
    loadLinks() {
        return this._load(this.LINKS_KEY);
    },

    /**
     * Persist the current task array to localStorage.
     * @param {Array} tasks - The complete Task[] to serialize and store.
     * @returns {boolean} true on success, false on storage failure.
     */
    saveTasks(tasks) {
        return this._save(this.TASKS_KEY, tasks);
    },

    /**
     * Persist the current links array to localStorage.
     * @param {Array} links - The complete Quick_Link[] to serialize and store.
     * @returns {boolean} true on success, false on storage failure.
     */
    saveLinks(links) {
        return this._save(this.LINKS_KEY, links);
    },
};

// =============================================================================
// Greeting_Widget
// Displays current time (HH:MM), full date, and a time-based greeting.
// Schedules re-render at every clock-minute boundary.
// Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7
// =============================================================================

const Greeting_Widget = {
    /** Cached DOM references */
    _elGreeting: null,
    _elTime:     null,
    _elDate:     null,

    /**
     * Returns the appropriate greeting string for the given hour (0–23).
     * Pure function — no side effects.
     *
     * @param {number} hour - Integer hour in range [0, 23].
     * @returns {"Good Morning"|"Good Afternoon"|"Good Evening"|"Good Night"}
     */
    getGreeting(hour) {
        if (hour >= 5  && hour <= 11) return 'Good Morning';
        if (hour >= 12 && hour <= 16) return 'Good Afternoon';
        if (hour >= 17 && hour <= 20) return 'Good Evening';
        return 'Good Night'; // 21–23 and 0–4
    },

    /**
     * Formats a Date object as a zero-padded "HH:MM" string (24-hour clock).
     *
     * @param {Date} date
     * @returns {string} e.g. "08:05" or "23:59"
     */
    formatTime(date) {
        const hh = String(date.getHours()).padStart(2, '0');
        const mm = String(date.getMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
    },

    /**
     * Formats a Date object as "Weekday, Month Day Year"
     * e.g. "Thursday, June 18 2026"
     *
     * @param {Date} date
     * @returns {string}
     */
    formatDate(date) {
        try {
            // toLocaleDateString with 'en-US' guarantees consistent output
            // across environments: "Thursday, June 18, 2026"
            const raw = date.toLocaleDateString('en-US', {
                weekday: 'long',
                year:    'numeric',
                month:   'long',
                day:     'numeric',
            });
            // Remove the trailing comma after the day number if present:
            // "Thursday, June 18, 2026" → "Thursday, June 18 2026"
            return raw.replace(/(\d+),\s(\d{4})$/, '$1 $2');
        } catch (err) {
            console.error(`[Greeting_Widget] formatDate error: ${err}`);
            return date.toDateString();
        }
    },

    /**
     * Reads the current time/date and updates the three DOM elements.
     */
    render() {
        try {
            const now = new Date();
            const greetingEl = this._elGreeting || document.getElementById('greeting-text');
            const timeEl     = this._elTime     || document.getElementById('time-display');
            const dateEl     = this._elDate     || document.getElementById('date-display');

            if (greetingEl) greetingEl.textContent = this.getGreeting(now.getHours());
            if (timeEl)     timeEl.textContent     = this.formatTime(now);
            if (dateEl)     dateEl.textContent     = this.formatDate(now);
        } catch (err) {
            console.error(`[Greeting_Widget] render error: ${err}`);
        }
    },

    /**
     * Fires render() immediately, then aligns subsequent renders to the
     * top of each clock minute to avoid drift.
     *
     * Scheduling strategy:
     *   1. render() now.
     *   2. setTimeout for the remainder of the current minute.
     *   3. Inside that timeout: render() again, then setInterval every 60 000 ms.
     */
    scheduleTick() {
        this.render();

        const msUntilNextMinute = (60 - new Date().getSeconds()) * 1000;

        setTimeout(() => {
            this.render();
            setInterval(() => {
                this.render();
            }, 60000);
        }, msUntilNextMinute);
    },

    /**
     * Entry point. Caches DOM refs and starts the tick scheduler.
     */
    init() {
        try {
            this._elGreeting = document.getElementById('greeting-text');
            this._elTime     = document.getElementById('time-display');
            this._elDate     = document.getElementById('date-display');
            this.scheduleTick();
        } catch (err) {
            console.error(`[Greeting_Widget] init error: ${err}`);
        }
    },
};

// =============================================================================
// Timer_Widget
// Implements a 25-minute Pomodoro countdown with Start, Stop, and Reset controls.
// State machine: IDLE → RUNNING → PAUSED → RUNNING → COMPLETE
// Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9
// =============================================================================

const Timer_Widget = {
    TOTAL_SECONDS: 1500,          // 25 * 60
    state: 'IDLE',                 // 'IDLE' | 'RUNNING' | 'PAUSED' | 'COMPLETE'
    remaining: 1500,               // seconds left on countdown
    intervalId: null,

    /** Cached DOM references — bound in init() */
    timerDisplay:     null,
    timerCompleteMsg: null,
    btnStart:         null,
    btnStop:          null,
    btnReset:         null,

    /**
     * Converts a total-seconds value into a zero-padded "MM:SS" string.
     * Pure function — no side effects.
     *
     * @param {number} s - Total seconds in range [0, …]
     * @returns {string} e.g. 1500 → "25:00", 90 → "01:30", 0 → "00:00"
     */
    formatTime(s) {
        const mm = String(Math.floor(s / 60)).padStart(2, '0');
        const ss = String(s % 60).padStart(2, '0');
        return `${mm}:${ss}`;
    },

    /**
     * Rebuilds the timer UI to reflect the current state:
     * - Updates #timer-display textContent.
     * - Shows/hides #timer-complete-msg via the `hidden` attribute.
     * - Applies correct disabled states to Start and Stop buttons.
     * Reset button is always enabled.
     */
    render() {
        try {
            if (this.timerDisplay) {
                this.timerDisplay.textContent = this.formatTime(this.remaining);
            }

            if (this.timerCompleteMsg) {
                if (this.state === 'COMPLETE') {
                    this.timerCompleteMsg.removeAttribute('hidden');
                } else {
                    this.timerCompleteMsg.setAttribute('hidden', '');
                }
            }

            if (this.btnStart && this.btnStop) {
                if (this.state === 'RUNNING') {
                    // Running: Start disabled, Stop enabled
                    this.btnStart.disabled = true;
                    this.btnStop.disabled  = false;
                } else if (this.state === 'COMPLETE' || this.remaining === 0) {
                    // Complete / countdown at zero: both disabled
                    this.btnStart.disabled = true;
                    this.btnStop.disabled  = true;
                } else {
                    // IDLE or PAUSED with time remaining: Start enabled, Stop disabled
                    this.btnStart.disabled = false;
                    this.btnStop.disabled  = true;
                }
            }

            // Reset is always enabled
            if (this.btnReset) {
                this.btnReset.disabled = false;
            }
        } catch (err) {
            console.error(`[Timer_Widget] render error: ${err}`);
        }
    },

    /**
     * Called once per second while RUNNING.
     * Decrements remaining by 1, triggers render, and handles countdown-complete.
     */
    tick() {
        try {
            this.remaining -= 1;
            this.render();

            if (this.remaining === 0) {
                clearInterval(this.intervalId);
                this.intervalId = null;
                this.state = 'COMPLETE';
                this.render();
            }
        } catch (err) {
            console.error(`[Timer_Widget] tick error: ${err}`);
        }
    },

    /**
     * Transitions from IDLE or PAUSED → RUNNING and starts the interval.
     * Guard: silently ignores the call if state is COMPLETE or remaining is 0.
     * (Requirement 2.9)
     */
    start() {
        try {
            if (this.state === 'COMPLETE' || this.remaining === 0) {
                return; // silently ignore per Requirement 2.9
            }
            this.state = 'RUNNING';
            this.intervalId = setInterval(this.tick.bind(this), 1000);
            this.render();
        } catch (err) {
            console.error(`[Timer_Widget] start error: ${err}`);
        }
    },

    /**
     * Transitions from RUNNING → PAUSED and clears the interval.
     * Guard: does nothing if state is not RUNNING.
     */
    stop() {
        try {
            if (this.state !== 'RUNNING') {
                return;
            }
            clearInterval(this.intervalId);
            this.intervalId = null;
            this.state = 'PAUSED';
            this.render();
        } catch (err) {
            console.error(`[Timer_Widget] stop error: ${err}`);
        }
    },

    /**
     * Resets the timer to its initial state from any state.
     * Clears any active interval, restores remaining to TOTAL_SECONDS, sets state to IDLE.
     */
    reset() {
        try {
            clearInterval(this.intervalId);
            this.intervalId = null;
            this.state     = 'IDLE';
            this.remaining = this.TOTAL_SECONDS;
            this.render();
        } catch (err) {
            console.error(`[Timer_Widget] reset error: ${err}`);
        }
    },

    /**
     * Entry point. Binds DOM refs, renders initial state, attaches button listeners.
     */
    init() {
        try {
            this.timerDisplay     = document.getElementById('timer-display');
            this.timerCompleteMsg = document.getElementById('timer-complete-msg');
            this.btnStart         = document.getElementById('timer-start');
            this.btnStop          = document.getElementById('timer-stop');
            this.btnReset         = document.getElementById('timer-reset');

            this.render();

            if (this.btnStart) this.btnStart.addEventListener('click', this.start.bind(this));
            if (this.btnStop)  this.btnStop.addEventListener('click',  this.stop.bind(this));
            if (this.btnReset) this.btnReset.addEventListener('click', this.reset.bind(this));
        } catch (err) {
            console.error(`[Timer_Widget] init error: ${err}`);
        }
    },
};

// =============================================================================
// Todo_Widget
// Manages an in-memory tasks[] array and re-renders the list on every mutation.
// Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 3.13
// =============================================================================

const Todo_Widget = (() => {
    /**
     * Escapes HTML special characters to prevent XSS when inserting user text
     * into innerHTML.
     *
     * @param {string} str - Raw user-supplied string.
     * @returns {string}   - HTML-safe string.
     */
    function escapeHtml(str) {
        return String(str)
            .replace(/&/g,  '&amp;')
            .replace(/</g,  '&lt;')
            .replace(/>/g,  '&gt;')
            .replace(/"/g,  '&quot;')
            .replace(/'/g,  '&#39;');
    }

    /**
     * Generates a unique ID string.
     * Prefers crypto.randomUUID() and falls back to Date.now().toString().
     *
     * @returns {string}
     */
    function generateId() {
        try {
            if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
                return crypto.randomUUID();
            }
        } catch (_) { /* fall through */ }
        return Date.now().toString();
    }

    return {
        /** @type {Array<{id: string, text: string, completed: boolean}>} */
        tasks: [],

        /** @type {string|null} id of the task currently being edited, or null */
        editingId: null,

        // ─── Validation ──────────────────────────────────────────────────────

        /**
         * Validates raw task input text.
         * Pure function — no side effects.
         *
         * @param {string} text - Raw input value (may be untrimmed).
         * @returns {{ ok: boolean, error?: string }}
         */
        validate(text) {
            const trimmed = typeof text === 'string' ? text.trim() : '';
            if (trimmed.length === 0) {
                return { ok: false };
            }
            if (trimmed.length > 500) {
                return { ok: false, error: 'Task cannot exceed 500 characters.' };
            }
            return { ok: true };
        },

        // ─── CRUD ─────────────────────────────────────────────────────────────

        /**
         * Adds a new task from raw input text.
         * On validation failure: focuses the input; shows error if present.
         * On success: pushes task, saves, renders, clears input, hides error.
         *
         * @param {string} text - Raw value from the input field.
         */
        addTask(text) {
            try {
                const result = this.validate(text);
                const input  = document.getElementById('todo-input');
                const errorEl = document.getElementById('todo-error');

                if (!result.ok) {
                    if (input) input.focus();
                    if (errorEl) {
                        if (result.error) {
                            errorEl.textContent = result.error;
                            errorEl.removeAttribute('hidden');
                        }
                        // Empty/whitespace: do NOT show an error message, just focus
                    }
                    return;
                }

                const id = generateId();
                this.tasks.push({ id, text: text.trim(), completed: false });
                Storage_Manager.saveTasks(this.tasks);
                this.render();
                if (input) input.value = '';
                if (errorEl) errorEl.setAttribute('hidden', '');
            } catch (err) {
                console.error(`[Todo_Widget] addTask error: ${err}`);
            }
        },

        /**
         * Removes the task with the given id.
         *
         * @param {string} id
         */
        deleteTask(id) {
            try {
                const idx = this.tasks.findIndex(t => t.id === id);
                if (idx === -1) return;
                this.tasks.splice(idx, 1);
                Storage_Manager.saveTasks(this.tasks);
                this.render();
            } catch (err) {
                console.error(`[Todo_Widget] deleteTask error: ${err}`);
            }
        },

        /**
         * Flips the completed status of the task with the given id.
         *
         * @param {string} id
         */
        toggleTask(id) {
            try {
                const task = this.tasks.find(t => t.id === id);
                if (!task) return;
                task.completed = !task.completed;
                Storage_Manager.saveTasks(this.tasks);
                this.render();
            } catch (err) {
                console.error(`[Todo_Widget] toggleTask error: ${err}`);
            }
        },

        /**
         * Enters edit mode for the task with the given id.
         *
         * @param {string} id
         */
        beginEdit(id) {
            try {
                this.editingId = id;
                this.render();
            } catch (err) {
                console.error(`[Todo_Widget] beginEdit error: ${err}`);
            }
        },

        /**
         * Confirms an in-progress edit.
         * On validation failure: keeps edit input focused (stays in edit mode).
         * On success: updates task.text, clears editingId, saves, renders.
         *
         * @param {string} id   - id of the task being edited.
         * @param {string} text - Raw value from the edit input field.
         */
        confirmEdit(id, text) {
            try {
                const result = this.validate(text);
                if (!result.ok) {
                    // Stay in edit mode; keep focus on the edit input
                    const li = document.querySelector(`#todo-list li[data-id="${id}"]`);
                    if (li) {
                        const editInput = li.querySelector('.edit-input');
                        if (editInput) editInput.focus();
                    }
                    return;
                }

                const task = this.tasks.find(t => t.id === id);
                if (!task) return;
                task.text = text.trim();
                this.editingId = null;
                Storage_Manager.saveTasks(this.tasks);
                this.render();
            } catch (err) {
                console.error(`[Todo_Widget] confirmEdit error: ${err}`);
            }
        },

        /**
         * Cancels the current edit without saving.
         */
        cancelEdit() {
            try {
                this.editingId = null;
                this.render();
            } catch (err) {
                console.error(`[Todo_Widget] cancelEdit error: ${err}`);
            }
        },

        // ─── Rendering ────────────────────────────────────────────────────────

        /**
         * Returns the HTML string for a single task <li>.
         * Uses data-action / data-id attributes for event delegation.
         * No inline event handlers; no inline style attributes.
         *
         * @param {{ id: string, text: string, completed: boolean }} task
         * @returns {string} HTML string for one <li>.
         */
        renderTask(task) {
            const safeText = escapeHtml(task.text);

            if (this.editingId === task.id) {
                // Edit view
                return (
                    `<li data-id="${task.id}">` +
                        `<input type="text" class="edit-input" data-id="${task.id}" value="${safeText}">` +
                        `<button data-action="confirm-edit" data-id="${task.id}">Save</button>` +
                        `<button data-action="cancel-edit"  data-id="${task.id}">Cancel</button>` +
                    `</li>`
                );
            }

            // Normal view
            const checkedAttr    = task.completed ? ' checked' : '';
            const completedClass = task.completed ? ' completed' : '';
            return (
                `<li data-id="${task.id}">` +
                    `<input type="checkbox" data-action="toggle" data-id="${task.id}"${checkedAttr}>` +
                    `<span class="${completedClass.trim()}">${safeText}</span>` +
                    `<button data-action="edit"   data-id="${task.id}">Edit</button>` +
                    `<button data-action="delete" data-id="${task.id}">Delete</button>` +
                `</li>`
            );
        },

        /**
         * Rebuilds the entire #todo-list innerHTML from the in-memory tasks[].
         */
        render() {
            try {
                const list = document.getElementById('todo-list');
                if (list) {
                    list.innerHTML = this.tasks.map(t => this.renderTask(t)).join('');
                }
            } catch (err) {
                console.error(`[Todo_Widget] render error: ${err}`);
            }
        },

        // ─── Initialisation ───────────────────────────────────────────────────

        /**
         * Entry point.
         * Loads persisted tasks, renders, then attaches form submit and list
         * click (delegated) listeners.
         */
        init() {
            try {
                this.tasks = Storage_Manager.loadTasks();
                this.render();

                // Submit listener on #todo-form
                const form  = document.getElementById('todo-form');
                const input = document.getElementById('todo-input');
                if (form) {
                    form.addEventListener('submit', (e) => {
                        e.preventDefault();
                        this.addTask(input ? input.value : '');
                    });
                }

                // Delegated click listener on #todo-list
                const list = document.getElementById('todo-list');
                if (list) {
                    list.addEventListener('click', (e) => {
                        const action = e.target.dataset.action;
                        const id     = e.target.dataset.id;
                        if (!action || !id) return;

                        if (action === 'toggle') {
                            this.toggleTask(id);
                        } else if (action === 'edit') {
                            this.beginEdit(id);
                        } else if (action === 'delete') {
                            this.deleteTask(id);
                        } else if (action === 'confirm-edit') {
                            const li        = e.target.closest('li');
                            const editInput = li ? li.querySelector('.edit-input') : null;
                            this.confirmEdit(id, editInput ? editInput.value : '');
                        } else if (action === 'cancel-edit') {
                            this.cancelEdit();
                        }
                    });
                }
            } catch (err) {
                console.error(`[Todo_Widget] init error: ${err}`);
            }
        },
    };
})();

// =============================================================================
// Links_Widget
// Manages an in-memory links[] array and re-renders the list on every mutation.
// Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10
// =============================================================================

const Links_Widget = (() => {
    /**
     * Generates a unique ID string.
     * Prefers crypto.randomUUID() and falls back to Date.now().toString().
     *
     * @returns {string}
     */
    function generateId() {
        try {
            if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
                return crypto.randomUUID();
            }
        } catch (_) { /* fall through */ }
        return Date.now().toString();
    }

    return {
        /** @type {Array<{id: string, label: string, url: string}>} */
        links: [],

        MAX_LINKS: 20,

        // ─── Validation ──────────────────────────────────────────────────────

        /**
         * Validates a link label and URL.
         * Trims both inputs before validation.
         * Pure function — no side effects.
         *
         * @param {string} label - Raw label input value.
         * @param {string} url   - Raw URL input value.
         * @returns {{ ok: boolean, errors?: { label?: string, url?: string } }}
         */
        validateLink(label, url) {
            const trimmedLabel = typeof label === 'string' ? label.trim() : '';
            const trimmedUrl   = typeof url   === 'string' ? url.trim()   : '';

            if (trimmedLabel.length === 0) {
                return { ok: false, errors: { label: 'Label is required.' } };
            }
            if (trimmedLabel.length > 50) {
                return { ok: false, errors: { label: 'Label cannot exceed 50 characters.' } };
            }
            if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
                return { ok: false, errors: { url: 'URL must start with http:// or https://' } };
            }
            return { ok: true };
        },

        // ─── CRUD ─────────────────────────────────────────────────────────────

        /**
         * Adds a new link from raw label and URL inputs.
         * On validation failure: populates and shows #links-error, returns.
         * On max-links reached: shows #links-max-msg, returns.
         * On storage failure: shows #links-error with storage message, returns.
         * On success: pushes link, calls render().
         *
         * @param {string} label - Raw label value.
         * @param {string} url   - Raw URL value.
         */
        addLink(label, url) {
            try {
                const result   = this.validateLink(label, url);
                const errorEl  = document.getElementById('links-error');
                const maxMsgEl = document.getElementById('links-max-msg');

                if (!result.ok) {
                    if (errorEl) {
                        const msg = (result.errors && (result.errors.label || result.errors.url)) || 'Invalid input.';
                        errorEl.textContent = msg;
                        errorEl.removeAttribute('hidden');
                    }
                    return;
                }

                if (this.links.length >= this.MAX_LINKS) {
                    if (maxMsgEl) maxMsgEl.removeAttribute('hidden');
                    return;
                }

                const newLink = {
                    id:    generateId(),
                    label: label.trim(),
                    url:   url.trim(),
                };

                const saved = Storage_Manager.saveLinks([...this.links, newLink]);
                if (saved === false) {
                    if (errorEl) {
                        errorEl.textContent = 'Could not save link. Storage may be full.';
                        errorEl.removeAttribute('hidden');
                    }
                    return;
                }

                this.links.push(newLink);
                this.render();
            } catch (err) {
                console.error(`[Links_Widget] addLink error: ${err}`);
            }
        },

        /**
         * Removes the link with the given id, saves, and re-renders.
         *
         * @param {string} id
         */
        deleteLink(id) {
            try {
                const idx = this.links.findIndex(l => l.id === id);
                if (idx === -1) return;
                this.links.splice(idx, 1);
                Storage_Manager.saveLinks(this.links);
                this.render();
            } catch (err) {
                console.error(`[Links_Widget] deleteLink error: ${err}`);
            }
        },

        // ─── Rendering ────────────────────────────────────────────────────────

        /**
         * Returns the HTML string for a single link item.
         *
         * @param {{ id: string, label: string, url: string }} link
         * @returns {string} HTML string for one link item.
         */
        renderLink(link) {
            return (
                `<div class="link-item">` +
                    `<a href="${link.url}" target="_blank" rel="noopener noreferrer" class="link-button">${link.label}</a>` +
                    `<button class="link-delete" data-id="${link.id}" data-action="delete">✕</button>` +
                `</div>`
            );
        },

        /**
         * Rebuilds the entire #links-list innerHTML from the in-memory links[].
         * Toggles #links-empty-msg, #links-max-msg, and #links-submit disabled state.
         */
        render() {
            try {
                const list      = document.getElementById('links-list');
                const emptyMsg  = document.getElementById('links-empty-msg');
                const maxMsg    = document.getElementById('links-max-msg');
                const submitBtn = document.getElementById('links-submit');

                if (list) {
                    list.innerHTML = this.links.map(l => this.renderLink(l)).join('');
                }

                if (emptyMsg) {
                    emptyMsg.hidden = this.links.length > 0;
                }

                const atMax = this.links.length >= this.MAX_LINKS;

                if (maxMsg) {
                    if (atMax) {
                        maxMsg.removeAttribute('hidden');
                    } else {
                        maxMsg.setAttribute('hidden', '');
                    }
                }

                if (submitBtn) {
                    submitBtn.disabled = atMax;
                }
            } catch (err) {
                console.error(`[Links_Widget] render error: ${err}`);
            }
        },

        // ─── Initialisation ───────────────────────────────────────────────────

        /**
         * Entry point.
         * Loads persisted links, renders, then attaches form submit and list
         * click (delegated) listeners.
         */
        init() {
            try {
                this.links = Storage_Manager.loadLinks();
                this.render();

                // Submit listener on #links-form
                const form       = document.getElementById('links-form');
                const labelInput = document.getElementById('links-label-input');
                const urlInput   = document.getElementById('links-url-input');
                const errorEl    = document.getElementById('links-error');

                if (form) {
                    form.addEventListener('submit', (e) => {
                        e.preventDefault();
                        const label = labelInput ? labelInput.value : '';
                        const url   = urlInput   ? urlInput.value   : '';
                        const prevLength = this.links.length;

                        this.addLink(label, url);

                        // If a link was successfully added (length increased), clear inputs and hide error
                        if (this.links.length > prevLength) {
                            if (labelInput) labelInput.value = '';
                            if (urlInput)   urlInput.value   = '';
                            if (errorEl)    errorEl.setAttribute('hidden', '');
                        }
                    });
                }

                // Delegated click listener on #links-list for delete actions
                const list = document.getElementById('links-list');
                if (list) {
                    list.addEventListener('click', (e) => {
                        if (e.target.dataset.action === 'delete') {
                            this.deleteLink(e.target.dataset.id);
                        }
                    });
                }
            } catch (err) {
                console.error(`[Links_Widget] init error: ${err}`);
            }
        },
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    Greeting_Widget.init();
    Timer_Widget.init();
    Todo_Widget.init();
    Links_Widget.init();
});
