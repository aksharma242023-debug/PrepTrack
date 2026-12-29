# PrepTrack

PrepTrack is a semester preparation website for university students. Version 0.2 adds a personalised workspace, editable syllabuses, exam schedules, and browser storage. It uses HTML, CSS, and plain JavaScript with no accounts, backend, or dependencies.

## Run locally

1. Keep the project files together and double-click [index.html](./index.html) to open it in your browser.
2. Enter your programme, semester, and academic session, then select **Create workspace**. Your name, initial subjects, and dates are optional. **Explore demo** opens temporary example data and never saves it over your semester.
3. Reopen the same file in the same browser profile to return to your workspace. If your browser blocks or does not retain storage for local files, serve this folder on localhost with a static server you already use and always reopen the same localhost address and port. LocalStorage on a file URL is browser-dependent.

## What you can do

- **Subjects and Practicals:** Add, edit, categorise, or delete subjects. Add, rename, or remove units and topics. New theory subjects get five editable units; practical subjects start without units. Tick a topic to mark it complete and untick it to mark it pending.
- **Bulk entry:** Paste one item per line. Subject lists also accept `Subject name | Optional code`. Blank lines are ignored. You can enter initial subjects in setup or add subjects, units, and topics in bulk later.
- **Mid-Sem and End-Sem:** Expand a subject to set its paper date or select included units. Default scope is the first three units for Mid-Sem and the first five for End-Sem. Changing an exam's date or scope doesn't modify your syllabus. A topic completed in one panel is complete anywhere that topic appears.
- **Dashboard:** See overall exam countdowns and a single date-ordered list of upcoming exam starts and papers, including dates that are today. The exam panels also show each paper's countdown, including unannounced and passed dates.
- **Settings:** Edit academic details and overall start dates. **Reset workspace** asks for confirmation before deleting all PrepTrack data stored for this workspace in the current browser context.

## How the data works

One workspace object contains the student profile, overall exam start dates, and a list of subjects. Each subject contains its units and the paper date and scope for each exam. Each unit contains topics, and each topic stores its own `complete` flag. Exams reference that syllabus instead of keeping separate copies.

Subjects, units, and topics have stable IDs that are created once and saved. Custom exam scopes contain unit IDs, not names, so renaming a unit won't break its exam selection. Deleting a unit removes its ID from both scopes. A scope of `null` means “use the exam default”; an empty array means “custom scope with no included units.”

Progress counts **completed topics ÷ total topics × 100**, rounded to the nearest whole percentage. Unit progress counts that unit's topics; subject progress counts the topics in the units being shown. Overall exam progress counts only topics in included **theory** units, even when the schedule includes practical papers. Zero completed topics out of a nonempty syllabus shows **0%**; a syllabus without any topics shows **No topics yet** instead.

## How LocalStorage works

LocalStorage is a small store built into your browser. PrepTrack converts the workspace to JSON and saves it under `preptrack.workspace`. On load it parses and validates the shape and format version before displaying anything. If the stored value can't be read, the app shows a warning and leaves it alone unless you confirm creating a replacement workspace. If the browser rejects a save, you'll see a warning while you can still use the changes on the open page.

The workspace is stored only in that browser profile and at that site address (or local file location, depending on browser behaviour). Clearing browser data, changing browsers or devices, or using private browsing can make the workspace unavailable. There's no cloud sync or backup in this version.

## Where to start reading the code

| File | What it does |
| --- | --- |
| [index.html](./index.html) | Defines the views, forms, and reusable HTML templates. |
| [styles.css](./styles.css) | Holds the colours, typography, spacing, and responsive layout. |
| [workspace.js](./workspace.js) | Defines the data structure and handles IDs, save-file validation, scope, progress, countdowns, and demo data. |
| [editors.js](./editors.js) | Builds the editing forms and applies validated changes to the workspace. |
| [app.js](./app.js) | Switches views, renders the current data, and saves changes to the browser. |

Version 0.2 does not include PDF uploads, past-paper analysis, study planning, advanced practical tracking, or AI integration.
