# PrepTrack

PrepTrack is a semester preparation website for university students. Version 0.3.1 improves local syllabus import for theory and practical PDFs with timetable-style columns. PrepTrack uses HTML, CSS, and plain JavaScript with no accounts or backend. Its only application dependency is the bundled PDF.js library.

## Run locally

1. If PrepTrack is already running at `http://127.0.0.1:3000/index.html`, **keep using that exact address and browser profile** to retain your existing workspace.
2. Otherwise serve this project folder with a static server, such as VS Code Live Preview. If Python is already installed, run `py -m http.server 3000 --bind 127.0.0.1` from the project folder on Windows (or use `python3` instead of `py` on macOS/Linux). Open `http://127.0.0.1:3000/index.html`. Don't run a second server on port 3000 if one is already running.
3. Enter your programme, semester, and academic session, then select **Create workspace**. Your name, initial subjects, and dates are optional. **Explore demo** opens temporary example data without saving it.

Opening the HTML file directly still works for manual editing and plain-text import. Serve it over localhost for PDF import: browsers can block loading PDF.js modules and workers from `file://`. No network connection is needed once the local server is running.

If you're moving from a file URL, `localhost`, or another port, use **Download workspace backup** in Settings at the old address, then **Restore workspace backup** on the setup screen at the new address. Restoration is available only before creating a workspace and asks for confirmation. The backup contains your academic data and should be kept private.

## What you can do

- **Subjects and Practicals:** Add, edit, categorise, or delete subjects. Add, rename, or remove units and topics. New theory subjects get five editable units; practical subjects start without units. Tick a topic to mark it complete and untick it to mark it pending.
- **Bulk entry:** Paste one item per line. Subject lists also accept `Subject name | Optional code`. Blank lines are ignored. You can enter initial subjects in setup or add subjects, units, and topics in bulk later.
- **Mid-Sem and End-Sem:** Expand a subject to set its paper date or select included units. Default scope is the first three units for Mid-Sem and the first five for End-Sem. Changing an exam's date or scope doesn't modify your syllabus. A topic completed in one panel is complete anywhere that topic appears.
- **Dashboard:** See overall exam countdowns and a single date-ordered list of upcoming exam starts and papers, including dates that are today. The exam panels also show each paper's countdown, including unannounced and passed dates.
- **Settings:** Edit academic details and overall start dates. **Reset workspace** asks for confirmation before deleting all PrepTrack data stored for this workspace in the current browser context.

## Import a syllabus

1. Select **Import syllabus** during setup or in **Subjects**. Choose one combined semester PDF or select several subject PDFs. You can also open **Paste plain text instead**.
2. Compare the detected counts and editable preview with **Original text**. Review warnings, which can include unassigned lines or pages without selectable text. Edit subject names, codes, type, section titles, numbers, duration, or the topic lists. Source semester is informational and never changes your workspace semester. Uncheck subjects and sections you don't want; delete individual topic lines to omit them.
3. For an unnamed section, enter a subject name or choose an existing subject from **Assign to subject**. Use **Split into a new subject** to move a unit out of an ambiguous section. **Review unassigned text** lets you edit unrecognised lines and send only the lines you keep to a section. You can also add blank subjects or units to the preview.
4. Select **Confirm import**. Imports made during setup are staged until **Create workspace**. For existing workspaces, the import adds missing records without editing existing names, codes, dates, exam scopes, or topic completion. It skips matching topics within a unit; conflicting subject matches must be resolved in the preview.

The parser recognises labelled headings such as `Subject: Data Structures | CS201`, `Course Name: Discrete Mathematics`, and code-title lines like `CS201 - Data Structures`. It understands Arabic and Roman unit numbers. For tables headed **Unit** or **Experiment**, **Topic** or **Description**, and **Duration** or **Hours**, PDF coordinates help reconstruct rows and keep teaching hours separate from syllabus content. Theory lists are split at clear separators outside parentheses; experiment descriptions stay together. Suggested missing numbers require explicit acceptance, and duplicate or conflicting practical descriptions remain separate for review.

PDF text does not reliably preserve a document's visual hierarchy. Unfamiliar tables, missing duration columns, unusual wrapping, or unlabelled subject boundaries may need plain-text import or manual correction. Word joining is inferred from the space available in the title column, so compare reconstructed titles with the source. Image-only/scanned pages and password-protected or unreadable PDFs are not supported. Original text and PDF files are not stored in LocalStorage; only confirmed syllabus records are stored.

PDF extraction uses locally bundled [Mozilla PDF.js 6.5.438](./vendor/pdfjs/VERSION.txt) with its worker and text resources. The [Apache 2.0 licence](./vendor/pdfjs/LICENSE) and the bundled resource licences are included. There are no runtime CDN calls or document uploads.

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
| [syllabus.js](./syllabus.js) | Detects subject and unit headings and merges reviewed drafts without replacing existing records. |
| [pdf-layout.js](./pdf-layout.js) | Reconstructs text rows from PDF coordinates and recognises syllabus tables. |
| [import.js](./import.js) | Loads PDF.js, extracts page text, and runs the editable import preview. |
| [app.js](./app.js) | Switches views, renders the current data, and saves changes to the browser. |

Version 0.3.1 does not include OCR, past-paper analysis, smart study planning, or AI integration.
