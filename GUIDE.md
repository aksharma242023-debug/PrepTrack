# PrepTrack user and developer guide

[Project overview](./README.md) · [Smart Study Mode](#smart-study-mode) · [Must-Do Questions](#prepare-with-must-do-questions) · [Previous papers](#analyse-previous-papers) · [Syllabus import](#import-a-syllabus)

## Help & About

Select **Help & About** below Settings in the sidebar or phone menu. It includes contact and feedback links, a shortcut to backup settings and downloadable notices.

## Run locally

1. If PrepTrack is already running at `http://127.0.0.1:3000/index.html`, **keep using that exact address and browser profile** to retain your existing workspace.
2. Otherwise serve this project folder with a static server, such as VS Code Live Preview. If Python is already installed, run `py -m http.server 3000 --bind 127.0.0.1` from the project folder on Windows (or use `python3` instead of `py` on macOS/Linux). Open `http://127.0.0.1:3000/index.html`. Don't run a second server on port 3000 if one is already running.
3. Enter your programme, semester, and academic session, then select **Create workspace**. Your name, initial subjects, and dates are optional. **Explore demo** opens temporary example data without saving it.

Opening the HTML file directly still works for manual editing and plain-text import. Use the local server for PDFs and photos. Browsers may block loading modules and workers from `file://`.

If you're moving from a file URL, `localhost`, or another port, use **Download workspace backup** in Settings at the old address, then **Restore workspace backup** on the setup screen at the new address. Restoration is available only before creating a workspace and asks for confirmation. The backup contains your academic data and should be kept private.

## Personalise your workspace

Open **Settings → Appearance**. Choose Light, Dark or System, then Forest Olive, Graphite, Lavender, Ocean or Amber. Changes take effect immediately. System follows your device as it changes. Tab to a group and use arrow keys to change the selected option. A check mark identifies it. **Reset appearance** returns to Light and Forest Olive.

The preview uses an example study session. Preferences live in `preptrack.appearance` on this browser and origin, independently of the academic workspace and JSON backups. Resetting either leaves the other alone. Invalid settings fall back to the default. If saving fails, a message explains that changes apply only to the current page.

[appearance.js](./appearance.js) sets the mode and palette before styles load. [design.css](./design.css) defines shared colours for surfaces, text, accents and feedback. Components use those variables, so charts, controls and the logo change together. Printed question banks and study plans keep a white page.

The angular PT icon follows the supplied concept C lockup and sits beside the existing serif wordmark. The favicon and preview reuse the same SVG. Forest Olive retains the lime stroke. The other palettes tint it to match their accent.

The appearance update passed 104 Node tests and checks of all ten combinations in isolated Edge sessions. Physical device and cross-browser checks remain open. See [HANDOVER.md](./HANDOVER.md) for verification scope.

## What you can do

- **Subjects** has Theory and Practicals tabs. Add, edit, categorise, or delete subjects. Add, rename, or remove units and topics. New theory subjects get five editable units; practical subjects start without units. Tick a topic to mark it complete and untick it to mark it pending.
- **Bulk entry:** Paste one item per line. Subject lists also accept `Subject name | Optional code`. Blank lines are ignored. You can enter initial subjects in setup or add subjects, units, and topics in bulk later.
- **Mid-Sem and End-Sem:** Expand a subject to set its paper date or select included units. Default scope is the first three units for Mid-Sem and the first five for End-Sem. Changing an exam's date or scope doesn't modify your syllabus. A topic completed in one panel is complete anywhere that topic appears.
- **Dashboard** shows the next exam, today's session and separate preparation measures. Use **Continue studying** to open the next step, or follow a revision or matching link to the questions needing attention. Expand the schedule for dates beyond the next three.
- **Settings:** Edit academic details and overall start dates. **Reset workspace** asks for confirmation before deleting all PrepTrack data stored for this workspace in the current browser context.

## Exam times and printable preparation

Set optional local start times in Settings or next to each subject's paper date. The subject time takes precedence. With a time set, the planner limits cumulative remaining work on the exam day to the full minutes before the paper. Future days use midnight as the earliest possible start. Choose a realistic daily budget yourself. Paper changes, preparation updates and exam edits refresh the roadmap. Reopening the dashboard or planner also checks for expired time.

Use **Print questions** after filtering Must-Do or **Print roadmap** above your sessions. Select individual questions or sessions and continue to the browser's printer or Save as PDF. Personal notes and outlines are opt-in. Only scheduled work appears on the roadmap.

## Smart Study Mode

**PYQ Analysis** shows what appeared in past papers. **Must-Do Questions** helps you choose questions to prepare. **Smart Study Mode** turns your remaining work into a sequence of concepts, practice and revision.

Choose **Study Plan** from the sidebar or mobile menu, or use the link in **Today's study plan**. Choose your exam, subjects, available study time and strategy.

| Strategy | What comes first |
| --- | --- |
| Learn from Scratch | Foundations and syllabus order, with practice after linked concepts. |
| Score Focused | Unfinished concepts needed for recurring or high-mark questions, then the questions themselves. |
| Quick Revision | Questions marked Needs Revision, recall of prepared answers, unfinished practice and recurring questions. |

Choose **Per day until exams** or **One session today**. For daily plans, each subject uses its saved paper date, then an optional assumed date, then the upcoming exam start as a fallback. The window runs through the last selected deadline, capped at 365 days. An undated subject can use this window. If every date is unknown, start with today. Exam day is included, so budget only the time available before the paper. One session allows 30 minutes, 1, 2, 3 or 6 hours or custom minutes.

### Choose the learning order

Under a subject's **Advanced** settings, open **Learning order**. Pick two included topics and select **Add prerequisite**. You can add several requirements for one topic. A circular link is rejected immediately. Save these choices by building or recalculating the roadmap.

For example, you can confirm **Functional Dependencies → Candidate Keys → Normal Forms → BCNF**. A question linked to BCNF will follow those concepts. Already completed topics need no further learning step. The DBMS and stack suggestions require unique, matching topic names and your review. They are optional teaching sequences, with no automatic verification. Use **Remove link** to correct a relationship.

The planner uses existing automatic and confirmed question links. Review incorrect matches in Previous Papers. Unlinked questions show **Unit unconfirmed** and never count toward unit coverage. A question linked to multiple units waits for all linked in-scope topics and counts once toward its first included unit. Question numbers never determine unit membership.

### Follow your roadmap

Each day opens into numbered sessions. The title, subject, unit, objective, total minutes and completed task count are visible before you expand a session. Session boundaries follow your scheduled order. An uninterrupted DBMS sequence might start with **Foundation · Functional Dependencies through Normal Forms**, then **Learn → Practise · BCNF**. Quick Revision can open directly with recall when the concepts are complete.

1. Expand a session to see individual tasks, reasons, estimates and adjustments. Tick a learning step to complete only that syllabus topic. A completed intermediate topic still passes along any earlier unfinished prerequisites.
2. Open **Related Must-Do Questions** for other linked practice. **In roadmap** means the question has its own scheduled time. **Extra practice** opens the original bank record without adding minutes to your plan. A question already in this session has its own direct link.
3. Practise the linked question. Tick it when prepared to update the existing Must-Do group. Syllabus completion stays separate. Changing topic completion or question status in its original view also refreshes the roadmap.
4. Mark a weak question **Needs Revision** in Must-Do Questions to revisit it. A previous session still counts against that day's budget. For a fresh recall session choose **Quick Revision** and **Start new plan**.

The scheduler selects whole tasks that fit. It cannot skip a required step simply because a later question is shorter. A blocked task lists what to complete first. The planner shows only scheduled sessions. Work that does not fit stays available for future planning. Setting aside a prerequisite also sets aside unfinished dependent steps until rescheduling. If you have a roadmap generated before this fix, use **Recalculate remaining plan** to refresh its order. Time can remain unused. Estimates start at 5 minutes for MCQs, 25 for written questions worth at least 8 marks and 15 for other tasks. Study depth and one-session mode scale estimates. Personal Must-Do estimates take precedence. Historical appearances help select practice material and cannot predict the exam.

Use **Adjust** to change minutes, dates or order, set a task aside or remove it. Prerequisites and deadlines take precedence over preferred positions. Removing a prerequisite can block its dependants. Restore it with a new plan or complete the concept in the syllabus. **Reschedule unfinished** starts from today using current dates. **Recalculate remaining plan** applies changed settings. Use it after paper or scope changes and to upgrade a saved v0.5.4 checklist. **Start new plan** replaces unfinished work after confirmation and keeps completed history. Backups contain one active roadmap and saved preferences.

### Optional exam settings

The **University preset** fills in 3 main questions for Mid-Sem (60 marks) or 5 for End-Sem (100 marks). Each has two compulsory 2-mark MCQs and three 8-mark long answers with two to attempt. Edit these values for your course. The preset preserves the units you selected in the exam panel. Patterns are remembered per subject and exam. They guide allocation without generating an exam paper.

Under **Advanced time settings**, choose study depth or **Cover Every Unit**. Unit balancing favours the least covered eligible unit relative to its marks. On the final day the scheduler tries shorter tasks to leave time for untouched units. Check warnings for units it couldn't cover.

## Prepare with Must-Do Questions

1. Save at least one paper in **Previous Papers**. Open **Must-Do Questions** and select the subject and Mid-Sem or End-Sem. No second import is needed. **Manage papers** opens that subject and exam.
2. **Priority-wise** shows the ranked list. **Unit-wise** shows prepared counts for the displayed groups in each unit. A question linked to two units appears under both and counts once in the overall summary. Questions without confirmed or automatic links appear under **Unassigned**.
3. Filter by unit, type (including MCQ and long answer), marks, year or status. On phones, expand **Filters**. Each matching group needs a single appearance that meets all the source filters. Ranks, source counts and the summary still describe the full subject and exam.
4. Tick the checkbox for **Prepared**. Untick for **Not Started**. The status menu also offers **In Progress** and **Needs Revision**. Pending includes all three unfinished statuses. The revision count is a subset of pending. Preparation percentage is prepared groups divided by all groups, rounded to the nearest percent. Topic completion and historical coverage stay independent.
5. Expand a question to see wording, tasks, options, marks, linked topics and original papers. Personal notes, answer outlines and positive whole-minute estimates save to the browser as you type. Keep a private JSON backup, including any notes you want to retain.

### Reading the ranking

**3 papers** means three distinct saved papers. Two appearances in the same paper increase the question count but add only one paper. With one paper there is insufficient evidence of repetition across exams. Ranks describe the saved history only.

More papers rank first, then more individual appearances. For ties, PrepTrack prefers units in the selected exam scope, followed by unassigned questions and then outside-scope questions. Further ties favour long answers, then eight-mark long answers, then higher total known marks and finally alphabetical order. A written question labelled long or worth at least five marks is treated as long answer. MCQs keep their own type. Unknown marks stay unknown. You can filter for any recorded mark value.

### Correcting a group

The bank compares wording and required work. “Explain Dijkstra’s algorithm” and “Describe Dijkstra’s shortest path algorithm” group together. An explicit request for an example stays separate. A shared topic alone never merges two questions. Different notation, unseen paraphrases or missing diagrams can require manual correction.

Use **Merge with** and **Merge questions** to prepare two groups together. Both sets of notes and outlines are kept, differing statuses become In Progress and the longer time estimate is used. **Split out** separates one appearance and copies the preparation details to both sides. Original paper records are unchanged.

Edits retaining the same question ID keep preparation. New matching variants inherit progress unless a prior split makes the match ambiguous. If the last source disappears after removal or replacement, open **Archived preparation** below the list. Archived entries remain available to read or copy and are excluded from progress. A replacement has fresh question IDs, so check archived notes before preparing the replacement. Resetting a workspace also removes its archive.

## Import photographs or scanned PDFs

1. In **Previous Papers → Add papers**, select all the JPEG, PNG or WebP pages of one exam together. Each selected PDF is a separate paper. Use **Take a photo** for the rear-camera picker where supported. If the browser opens a file picker instead, select a saved photo. Syllabus import accepts the same file types.
2. In **Review pages**, select a thumbnail and use **Move earlier**, **Move later**, **Remove page** or **Add another page**. Rotate a spread upright before choosing **Split left / right**. The split is at the centre of the visible area. For an off-centre fold, crop the edges first or add the same image twice and crop each side separately.
3. **Crop edges** trims percentages of the current image. Compare the original and processed preview. The contrast checkbox controls which image OCR reads. Check framing before typing corrections, as changing the image clears that page’s reading after confirmation.
4. Choose **Extract text**. Each page is processed in order. **Cancel** stops the running worker and retains completed pages in the open dialog. Retry a failed page or type its text. The percentage shows job progress only. Review flagged words, question numbers, marks, formulas, indentation and MCQ options. Select each page to edit the text before parsing.
5. Choose **Review questions**. Expand **Compare with source pages** to see the source while checking the draft. Edit fields, split or merge questions, and remove non-question material. Check the year, session and maximum marks. **Confirm and save papers** stores the reviewed records. Discarding the import leaves your saved papers unchanged.

Selectable PDF pages bypass recognition. A mixed PDF can contain both selectable text and scanned pages. Short headers and page numbers on a scan are not always reliable indicators of readable text. Incorrect OCR or reading order can require manual correction. For a bad PDF text layer, import photos of the affected pages or paste corrected text. Password-protected documents require an accessible copy or pasted text.

Exact duplicates in the same subject, exam, year and session are blocked. Substantial overlap in question wording can trigger a second check. Inspect suspected duplicates before continuing. Different OCR errors can defeat this check. Replacing a paper creates new question IDs. Use **Reanalyse paper** to refresh matching while preserving manual decisions.

## Analyse previous papers

1. In **Previous Papers**, select a theory subject and Mid-Sem or End-Sem. Choose **Add papers** and select PDFs or photos, paste question text, or add a paper and its questions manually.
2. Review the detected year, session, and maximum marks. Expand a main question to inspect its parts. MCQ options and internal tasks stay in their parent records. If a boundary is wrong, place the cursor inside the question text and choose **Split at cursor**, or use **Merge with previous question**. Check fields against **Original extracted text**.
3. Strong matches are linked automatically and labeled. Open **Review topic matches** to see supporting words, confirm individual links, remove unwanted links, or select another topic. **Confirm automatic matches** converts automatic links in the drafts to manually confirmed links.
4. **Confirm and save papers**. Frequency, distribution, and known marks appear immediately from automatic and confirmed links. Open **Questions Needing Your Help** for uncertain or unmatched questions. **Check automatic matches** is optional and starts collapsed. Suggested totals stay separate from the dashboard.
5. Open **Manage Question Papers** to view, edit, reanalyse, replace, or delete a paper. **Reanalyse paper** applies the new rules to existing questions without reparsing. It preserves IDs, marks, confirmed links and rejected links. Opening an older workspace leaves saved links unchanged. Use **Replace paper** only when question extraction is wrong.

### Review a question

Select **Review match** to see one question and its suggested unit. Matching words appear under suggested topics. Choose one or more topics, then select **Save match**. To remove a link, clear its checkbox and save. **Leave unmatched** keeps the question available for later review.

Use the **Unit** selector to switch units. **Search all units** looks through topic names and aliases across the subject. To add a missing topic, choose its unit, open **Add a missing topic**, then select **Add and select**. It joins the syllabus as incomplete when you save with the new topic selected. Closing the dialog discards unsaved changes.

### Read the Analysis Board

- The overview shows totals for the selected subject and exam. Questions requiring review are uncertain or unmatched; automatic matches do not require review by default. **Historical Topic Coverage** shows observed topics divided by all syllabus topics, not study progress.
- The unit chart follows saved syllabus order. **Unit names and counts** reveals the full names and known offered marks. Bar segments distinguish confirmed questions from automatic-only links within a unit. **Unit-wise Marks Breakdown** includes optional questions in offered marks; the maximum a student can attempt is shown separately for each paper.
- **PYQ Topics** lists observed topics and their exam years. **Qs** counts linked questions and **Papers** counts distinct papers. Select a topic to see its questions. The priority table ranks by distinct papers, then linked questions, then the sum of known marks; matching scores aren't used to rank topics.
- **Not Yet Observed** groups topics with no linked appearances by unit. These topics are not safe to skip just because they haven't appeared in the available papers. Search and unit filters narrow the three tables without changing the overview or charts. Use **Clear filters** to restore the full tables. Each table starts with up to five topics and can expand independently.

### How a match is chosen

PrepTrack checks the question and its long-answer tasks against topic names, aliases and individual concepts in grouped headings. It recognises common plurals, spelling variants, capitalised initials and selected technical terms such as BCNF and Dijkstra’s algorithm. The matcher ignores recognised MCQ options. Incorrectly extracted choices can still require correction in the paper editor.

An exact, specific phrase can establish a link. For example, “binary search tree” takes precedence over the shorter “binary search”. Generic words like “system”, “process” and “data” cannot establish a link alone. A fragment such as “scheduling” for “Process Scheduling” is a clue for review. Equally strong claims on the same words remain unresolved. Separate evidence can link more than one topic.

The strongest suggestions guide the unit choice. A printed unit can break a tie or guide you when there are no matching words. Question numbers never determine the unit. When the evidence is tied across units without a clear hint, the dialog shows candidates and leaves the unit choice to you.

Matching counts use one category per question: manually confirmed if any link was confirmed, otherwise automatically matched, otherwise uncertain or unmatched. A question can still have automatic links alongside confirmed ones or have other suggestions. Combined frequency counts each paper only once even if both link types are present.

Frequency is the number of **distinct papers** containing at least one automatically or manually linked question for a topic, divided by the number of saved papers for that subject and exam. Two papers out of three are shown as **67%**. One observed paper is **Low**, two are **Medium**, and three or more are **High**. Analysis works for one paper; fewer than three papers display a **Small sample** warning. These are descriptions of saved papers, not predictions.

Unit totals use automatic and confirmed syllabus links, not printed unit labels. A question is counted only once per linked unit, even if it links to several topics in that unit. A question linked to different units contributes to each unit's row, so rows should not be summed. Unknown marks are excluded from mark totals; explicitly stated zero marks are retained.

PDF extraction uses line coordinates, question hierarchy, and explicit instructions to distinguish main questions, subparts, marks, Bloom labels, and nested material. **Offered marks** add the marks of saved question records, including optional parts; **maximum attemptable marks** are taken from the printed maximum or supplied by the reviewer. If the maximum isn't stated, it stays unknown. An earlier text-PDF check of the DBMS End-Semester 2026–27 fixture recorded 25 records (10 MCQs, 15 long-answer parts), 140 offered marks, and 100 maximum attemptable marks. Unusual layouts, multi-column papers, and some wrapped instructions may still require editing. The historical DBMS counts are separate from the synthetic OCR checks below.

## Import a syllabus

1. Select **Import syllabus** during setup or in **Subjects**. Choose photos, one combined semester PDF or several subject PDFs. You can also open **Paste plain text instead**.
2. Compare the detected counts and editable preview with **Original text**. Review warnings, which can include unassigned lines or pages without selectable text. Edit subject names, codes, type, section titles, numbers, duration, or the topic lists. Source semester is informational and never changes your workspace semester. Uncheck subjects and sections you don't want; delete individual topic lines to omit them.
3. For an unnamed section, enter a subject name or choose an existing subject from **Assign to subject**. Use **Split into a new subject** to move a unit out of an ambiguous section. **Review unassigned text** lets you edit unrecognised lines and send only the lines you keep to a section. You can also add blank subjects or units to the preview.
4. Select **Confirm import**. Imports made during setup are staged until **Create workspace**. For existing workspaces, the import adds missing records without editing existing names, codes, dates, exam scopes, or topic completion. It skips matching topics within a unit; conflicting subject matches must be resolved in the preview.

The parser recognises labelled headings such as `Subject: Data Structures | CS201`, `Course Name: Discrete Mathematics`, and code-title lines like `CS201 - Data Structures`. It understands Arabic and Roman unit numbers. For tables headed **Unit** or **Experiment**, **Topic** or **Description**, and **Duration** or **Hours**, PDF coordinates help reconstruct rows and keep teaching hours separate from syllabus content. Theory lists are split at clear separators outside parentheses; experiment descriptions stay together. Suggested missing numbers require explicit acceptance, and duplicate or conflicting practical descriptions remain separate for review.

PDF text does not reliably preserve a document's visual hierarchy. Unfamiliar tables, missing duration columns, unusual wrapping, or unlabelled subject boundaries may need plain-text import or manual correction. Word joining is inferred from the space available in the title column, so compare reconstructed titles with the source. OCR supplies plain text for scans. Table columns may need to be reconstructed manually. Original text and PDF files are not stored in LocalStorage; only confirmed syllabus records are stored.

PDF extraction uses locally bundled [Mozilla PDF.js 6.5.438](./vendor/pdfjs/VERSION.txt) with its worker and text resources. The [Apache 2.0 licence](./vendor/pdfjs/LICENSE) and the bundled resource licences are included. There are no runtime CDN calls or document uploads.

### How local text recognition works

Optical character recognition (OCR) turns pixels into editable characters. The browser applies available camera orientation metadata. PDF.js respects PDF rotation. Manual rotation covers images without reliable orientation. PrepTrack scales the visible region to at most 2,600 pixels on its longer side. Optional grayscale and contrast processing use a blurred copy to estimate the paper background and reduce shadows. Tesseract can correct small skew. It cannot reliably recover missing characters, handwritten text, diagrams, programming layout or mathematical notation.

A Web Worker runs the recognition engine in a separate browser thread. JavaScript uses `await` to wait for each page before starting the next one, leaving the controls usable. The browser loads one local OCR worker, a compatible WebAssembly core and the English model only when recognition is requested. The worker is terminated at completion or cancellation. Original images, OCR diagnostics and raw page text are temporary. Only confirmed paper or syllabus records go into browser storage.

Bundled versions are Tesseract.js 6.0.1 and tesseract.js-core 6.1.2 (Apache-2.0), plus the English data package 1.0.0 (MIT package metadata). See [OCR files, licences and integrity values](./vendor/tesseract/NOTICE.md).

### Stage C verification

In an isolated Edge session, four synthetic WebP pages with a pink background and uneven lighting took 9.012 seconds for the OCR batch. Six Roman labels needed automatic repairs and were flagged. The reviewed parsing result matched all 25 expected subparts, including stems, options and marks, with 140 offered and 100 maximum marks. This synthetic result is specific to the generated input. Genuine DBMS photographs and verified transcription were unavailable. No physical phone, target-laptop performance or peak-memory measurement was verified. See [HANDOVER.md](./HANDOVER.md) for details.

## How the data works

One workspace object contains the student profile, overall exam start dates, and a list of subjects. Each subject contains its units and the paper date and scope for each exam. Each unit contains topics, and each topic stores its own `complete` flag. Exams reference that syllabus instead of keeping separate copies.

Subjects, units, and topics have stable IDs that are created once and saved. Custom exam scopes contain unit IDs, not names, so renaming a unit won't break its exam selection. Deleting a unit removes its ID from both scopes. A scope of `null` means “use the exam default”; an empty array means “custom scope with no included units.”

Papers store their subject ID, exam key, year, session, and editable questions. Each question stores text, optional source labels, nullable marks, compulsory/optional/unknown classification, and confirmed `topicIds`. Version 0.4.2 adds optional `autoTopicIds` and `rejectedTopicIds`; removed links stay out when reanalysing. PDF files, uncertain suggestions, and calculated statistics are not saved. Older backups without these fields still work.

Deleting a topic or unit removes stale paper links but keeps the questions. Deleting a subject warns before removing its papers. **Split topic** copies the completion state to both parts while keeping the existing topic ID, aliases, and question links on the first part. Review links again if the new second topic fits a question better.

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
| [ocr.js](./ocr.js) | Validates input, runs the local worker, checks readings and joins pages. |
| [image-pages.js](./image-pages.js) | Renders scanned pages and manages orientation, crop, splitting and contrast. |
| [image-import.js](./image-import.js) | Shares page review, retry and cancellation between the two importers. |
| [import.js](./import.js) | Loads PDF.js, extracts page text, and runs the editable import preview. |
| [papers.js](./papers.js) | Parses question text, validates paper records and calculates previous-paper statistics. |
| [study-sessions.js](./study-sessions.js) | Groups scheduled steps, links practice and counts progress. |
| [roadmap.js](./roadmap.js) | Resolves deadlines, checks prerequisite links, orders learning goals and explains recommendations. |
| [planner.js](./planner.js) | Builds and validates plans, calculates priorities and applies edits. |
| [planner-ui.js](./planner-ui.js) | Connects study settings and session checklists using [planner.css](./planner.css). |
| [question-bank.js](./question-bank.js) | Groups original variants and computes rank, filters and totals. |
| [preparation.js](./preparation.js) | Validates optional preparation records, combines notes and preserves manual decisions. |
| [question-bank-ui.js](./question-bank-ui.js) | Renders the bank, progress controls and archive using [question-bank.css](./question-bank.css). |
| [matching.js](./matching.js) | Checks topic evidence, resolves competing matches and suggests units for review. |
| [paper-ui.js](./paper-ui.js) | Builds the previous-paper editor, review queue, analyses, and question drill-downs. |
| [paper-dashboard.js](./paper-dashboard.js) | Turns existing analysis results into the overview, charts, and searchable topic tables. |
| [app.js](./app.js) | Switches views, renders the current data, and saves changes to the browser. |

PrepTrack runs study planning and English OCR on your device.

## How the interface fits together

The sidebar becomes a **Menu** on narrow screens. Use Escape to close it and return to the button. In Subjects, expand a subject and unit to tick off topics. Open **Edit** for changes to an individual topic. In an import preview, expand the source controls again if you need to replace a file.

- [design.css](./design.css) defines shared colours, typography, controls and navigation. [views.css](./views.css) handles each screen's layout. Changing one shared CSS variable updates all controls using that colour.
- [overview.js](./overview.js) reads existing records to show progress and link to the next action. A dashboard refresh never needs a second saved copy of your progress.
- [print.js](./print.js) builds a temporary document from your selection. [print.css](./print.css) hides the application controls when printing.

## Run regression tests

From the project root, run `node --test` with Node.js 22 (verified on 22.23.2). No npm packages or server are required for the tests. Node.js is optional for using PrepTrack.

The [tests](./tests/) load the existing scripts in an isolated JavaScript context and use synthetic records. They check workspace validation, older backup fields, exam scopes, syllabus merging, PDF row and table parsing, question extraction, matching decisions, marks, priority ranking, question grouping, manual corrections, persistence after paper changes, image validation, OCR cleanup, retry logic, planning, unit coverage, deadlines, adjustments, prerequisite graphs, strategy changes and preparation updates. To run one file, use `node --test tests/ranking.test.js`.

Browser checks are separate. Use a fresh profile or a disposable local origin and verify the setup screen is empty before testing. See [HANDOVER.md](./HANDOVER.md) for the checklist and the limits of the latest verification. Keep real student backups, personal notes, photographs and exam documents outside the served project folder and Git. Only commit synthetic test data.
