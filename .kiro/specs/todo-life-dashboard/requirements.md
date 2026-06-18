# Requirements Document

## Introduction

The To-Do List Life Dashboard is a single-page web application built with HTML, CSS, and Vanilla JavaScript. It provides users with a personal productivity hub accessible entirely in the browser, with no backend server required. The dashboard combines four core widgets — a time/date greeting, a focus timer, a to-do list, and a quick links panel — all persisted via the browser's Local Storage API. The application is designed to be clean, minimal, and fast, functioning as a standalone web app.

## Glossary

- **Dashboard**: The single-page web application containing all four widgets.
- **Greeting_Widget**: The UI component that displays the current time, date, and a time-based greeting message.
- **Timer_Widget**: The UI component that implements a 25-minute countdown focus timer with Start, Stop, and Reset controls.
- **Todo_Widget**: The UI component that manages the user's task list, including add, edit, complete, and delete operations.
- **Links_Widget**: The UI component that displays and manages user-defined quick-access website links.
- **Storage_Manager**: The module responsible for reading and writing all application data to and from the browser's Local Storage API.
- **Task**: A single to-do item with a text label and a completion status.
- **Quick_Link**: A user-defined entry consisting of a label and a URL that opens in a new browser tab.
- **Focus_Session**: A 25-minute countdown period initiated by the user to support focused work.

---

## Requirements

### Requirement 1: Time, Date, and Greeting Display

**User Story:** As a user, I want to see the current time, date, and a contextual greeting when I open the dashboard, so that I immediately have situational awareness of the time of day.

#### Acceptance Criteria

1. WHEN the Dashboard is opened, THE Greeting_Widget SHALL display the current local time in 24-hour HH:MM format (HH = 00–23, MM = 00–59), and SHALL update this display at each new clock minute boundary without requiring a page reload.
2. WHEN the Dashboard is opened, THE Greeting_Widget SHALL display the current full date in the format "Weekday, Month Day Year" (e.g., "Thursday, June 18 2026"), and SHALL update this display at each new calendar day boundary without requiring a page reload.
3. IF the local time is between 05:00 and 11:59 (inclusive), THEN THE Greeting_Widget SHALL display the greeting "Good Morning".
4. IF the local time is between 12:00 and 16:59 (inclusive), THEN THE Greeting_Widget SHALL display the greeting "Good Afternoon".
5. IF the local time is between 17:00 and 20:59 (inclusive), THEN THE Greeting_Widget SHALL display the greeting "Good Evening".
6. IF the local time is between 21:00 and 23:59 (inclusive) OR between 00:00 and 04:59 (inclusive), THEN THE Greeting_Widget SHALL display the greeting "Good Night".
7. WHEN the clock crosses a minute boundary, THE Greeting_Widget SHALL update the time display, date display, and greeting simultaneously without requiring a page reload.

---

### Requirement 2: Focus Timer

**User Story:** As a user, I want a 25-minute focus timer with Start, Stop, and Reset controls, so that I can track focused work sessions using the Pomodoro technique.

#### Acceptance Criteria

1. THE Timer_Widget SHALL display a countdown starting at 25:00 in MM:SS format on initial render and after Reset is activated.
2. WHEN the user activates the Start control, THE Timer_Widget SHALL begin counting down from the current displayed time at one-second intervals.
3. WHEN the user activates the Stop control, THE Timer_Widget SHALL pause the countdown and retain the remaining time on the display.
4. WHEN the user activates the Reset control, THE Timer_Widget SHALL stop any active countdown and reset the display to 25:00 regardless of whether the timer is running or paused.
5. WHEN the countdown reaches 00:00, THE Timer_Widget SHALL stop counting and display a visible text label (e.g., "Session complete!") adjacent to or below the timer display to indicate the session is complete.
6. WHILE the timer is running, THE Timer_Widget SHALL set the Start control to a disabled state and the Stop control to an enabled state.
7. WHILE the timer is paused or stopped and the display is not at 00:00, THE Timer_Widget SHALL set the Start control to an enabled state and the Stop control to a disabled state.
8. WHEN the countdown reaches 00:00, THE Timer_Widget SHALL set both the Start control and the Stop control to a disabled state until Reset is activated.
9. IF the user activates the Start control while the countdown display shows 00:00, THEN THE Timer_Widget SHALL ignore the action and keep the display at 00:00 until Reset is activated.

---

### Requirement 3: To-Do List Management

**User Story:** As a user, I want to add, edit, complete, and delete tasks in a to-do list that persists across sessions, so that I can track my daily responsibilities reliably.

#### Acceptance Criteria

1. THE Todo_Widget SHALL provide a text input field and a submit control for adding new tasks.
2. WHEN the user submits a non-empty task text of 500 characters or fewer, THE Todo_Widget SHALL add the task to the list with a default completion status of incomplete.
3. IF the user submits an empty or whitespace-only input, THEN THE Todo_Widget SHALL reject the submission and return focus to the input field without adding any task.
4. IF the user submits a task text exceeding 500 characters, THEN THE Todo_Widget SHALL reject the submission, keep the input field focused, and display an inline error message indicating the character limit.
5. WHEN the user activates the complete control on a task, THE Todo_Widget SHALL toggle the task's completion status between complete and incomplete.
6. WHEN the user activates the edit control on a task, THE Todo_Widget SHALL replace the task's display text with an editable input field pre-filled with the current task text and a cancel control.
7. WHEN the user confirms an edit with non-empty text of 500 characters or fewer, THE Todo_Widget SHALL update the task's text to the trimmed new value and restore the display view.
8. IF the user confirms an edit with empty or whitespace-only text, THEN THE Todo_Widget SHALL reject the edit, keep the edit input focused, and restore the original task text if the user subsequently activates the cancel control.
9. WHEN the user activates the cancel control during an edit, THE Todo_Widget SHALL discard all changes and restore the original task text in the display view.
10. WHEN the user activates the delete control on a task, THE Todo_Widget SHALL permanently remove the task from the list.
11. WHEN any task is added, edited, completed, or deleted, THE Storage_Manager SHALL save the updated task list to Local Storage immediately.
12. WHEN the Dashboard loads, THE Todo_Widget SHALL retrieve and display all previously saved tasks from Local Storage, preserving their text and completion status.
13. THE Todo_Widget SHALL visually distinguish completed tasks from incomplete tasks by applying strikethrough text decoration to the label of completed tasks.

---

### Requirement 4: Quick Links Management

**User Story:** As a user, I want to add and manage quick-access links to my favorite websites, so that I can open them with a single click from the dashboard.

#### Acceptance Criteria

1. THE Links_Widget SHALL provide a text input field for a link label (maximum 50 characters), a text input field for a URL, and a submit control for adding a new Quick_Link.
2. WHEN the user submits a Quick_Link with a non-empty label of 50 characters or fewer and a URL beginning with "http://" or "https://", THE Links_Widget SHALL add the link as a clickable button in the links panel.
3. IF the user submits a Quick_Link with an empty label, empty URL, or a URL that does not begin with "http://" or "https://", THEN THE Links_Widget SHALL reject the submission and display an inline error message identifying the invalid field(s).
4. WHEN the user activates a Quick_Link button, THE Links_Widget SHALL open the associated URL in a new browser tab.
5. WHEN the user activates the delete control on a Quick_Link, THE Links_Widget SHALL permanently remove the link from the panel.
6. WHEN a Quick_Link is added or deleted, THE Storage_Manager SHALL save the updated links list to Local Storage immediately.
7. WHEN the Dashboard loads, THE Links_Widget SHALL retrieve and display all previously saved Quick_Links from Local Storage.
8. IF the Links_Widget contains no saved Quick_Links, THEN THE Links_Widget SHALL display an empty-state message prompting the user to add a link.
9. IF the number of saved Quick_Links reaches 20, THEN THE Links_Widget SHALL disable the submit control and display an inline message informing the user that the maximum number of links has been reached.
10. IF a Local Storage write operation fails when saving Quick_Link data, THEN THE Links_Widget SHALL display an error message informing the user that the link could not be saved and SHALL NOT add the link to the displayed panel.

---

### Requirement 5: Data Persistence via Local Storage

**User Story:** As a user, I want my tasks and quick links to be automatically saved in my browser, so that my data is preserved when I close and reopen the dashboard.

#### Acceptance Criteria

1. WHEN a Task is created, updated, or deleted, THE Storage_Manager SHALL serialize the complete current Task array as a JSON array and write it to Local Storage under the dedicated key `dashboard_tasks`.
2. WHEN a Quick_Link is created or deleted, THE Storage_Manager SHALL serialize the complete current Quick_Link array as a JSON array and write it to Local Storage under the dedicated key `dashboard_links`.
3. WHEN the Dashboard loads, THE Storage_Manager SHALL read the values at `dashboard_tasks` and `dashboard_links` from Local Storage, deserialize each as a JSON array, and supply the resulting arrays to the Todo_Widget and Links_Widget respectively.
4. IF the Local Storage value at a given key is absent or cannot be parsed as a JSON array, THEN THE Storage_Manager SHALL supply an empty array to the requesting widget and log a descriptive error message to the browser console.

---

### Requirement 6: Layout and Visual Design

**User Story:** As a user, I want a clean, readable, and visually organized dashboard, so that I can quickly find and use each feature without confusion.

#### Acceptance Criteria

1. THE Dashboard SHALL present all four widgets — Greeting_Widget, Timer_Widget, Todo_Widget, and Links_Widget — visible on a single page without requiring vertical scrolling on a viewport of 1280×800 pixels or larger.
2. THE Dashboard SHALL use a single external CSS file for all styling; no inline `style` attributes shall appear on any HTML element.
3. THE Dashboard SHALL use a single external JavaScript file for all behavior; no inline event handlers (e.g., `onclick` attributes) shall appear on any HTML element.
4. THE Dashboard SHALL apply a minimum body font size of 14px, and all heading-level text SHALL be rendered at a size at least 1.25× the body font size to establish a clear typographic hierarchy.
5. WHEN the viewport width is below 768px, THE Dashboard SHALL reflow the layout to a single-column arrangement so that all widgets remain usable on smaller screens.
6. THE Dashboard SHALL maintain a color contrast ratio of at least 4.5:1 between body text and its background, and at least 3:1 between large text (font size ≥ 18px or bold ≥ 14px) and its background, in accordance with WCAG 2.1 AA standards.

---

### Requirement 7: Browser Compatibility and Performance

**User Story:** As a user, I want the dashboard to load quickly and work reliably across modern browsers, so that I can use it regardless of my preferred browser.

#### Acceptance Criteria

1. THE Dashboard SHALL function correctly in the latest stable releases of Chrome, Firefox, Edge, and Safari without polyfills or transpilation, meaning: all four widgets render in a visible and interactive state, all controls (Start, Stop, Reset, Add Task, Add Link, etc.) respond to user interaction, and no uncaught JavaScript errors appear in the browser console during normal use.
2. THE Dashboard SHALL use only standard HTML5, CSS3, and ECMAScript 2015 (ES6) or later APIs that are natively supported in all four target browsers without polyfills.
3. THE Dashboard SHALL complete initial page load and display all four widgets in a visible and interactive state within 2 seconds when loaded over a connection with a download speed of at least 10 Mbps.
4. WHEN the user interacts with any control, THE Dashboard SHALL reflect the updated UI state within 100 milliseconds.
5. THE Dashboard SHALL operate fully without a network connection after the initial page load, including all widget display, task management (add, edit, complete, delete), quick link management (add, open, delete), and all Local Storage read/write operations.
