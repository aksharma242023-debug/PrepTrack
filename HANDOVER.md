# PrepTrack development handover

## Version and status

**v0.5.2 · Stage B complete.** Stop for student review before Stage C. On local `master`, run `git log -4 --oneline` to find the Stage B checkpoint above Stage A (`207667e`), Stage 0 (`b11bec3`) and v0.4.4 (`a581f84`). No publishing is authorised. The student reported personally confirming two DBMS questions in Stage A. No student workspace was used for Stage B tests.

The workspace remains schema 1. Existing saved links stay unchanged on load. Use **Manage Question Papers → Reanalyse paper** to recalculate automatic links. The matcher preserves manual decisions, including rejected links.

## Architecture

PrepTrack is a static, client-side HTML, CSS, and vanilla JavaScript app. Script order matters because the deferred scripts share browser globals. The main app script loads last and initialises the workspace. Hash navigation switches views, and browser storage holds the saved workspace.

| File | Responsibility |
| --- | --- |
| [index.html](./index.html) | App shell, navigation, views, forms, dialogs, and script order. |
| [styles.css](./styles.css) | Shared styles, typography, and responsive layout. |
| [app.js](./app.js) | Workspace lifecycle, save and restore, hash routing, settings, rendering, and browser storage events. |
| [workspace.js](./workspace.js) | Workspace factories, stable IDs, schema validation, exam scopes, progress, countdowns, and demo data. |
| [editors.js](./editors.js) | Subject, unit, topic, alias, and exam-scope editors. |
| [import.js](./import.js) | Lazy loads PDF.js and its worker, extracts text, and handles syllabus import previews and warnings. |
| [pdf-layout.js](./pdf-layout.js) | Reconstructs PDF text rows from coordinates and recognises syllabus tables. |
| [syllabus.js](./syllabus.js) | Parses syllabus drafts and merges reviewed imports with existing records. |
| [papers.js](./papers.js) | Parses questions, prunes links, validates paper records and computes analysis. |
| [matching.js](./matching.js) | Builds the topic index, finds evidence, resolves competing matches, suggests units and reanalyses papers. Load after papers.js and before paper-ui.js. |
| [paper-ui.js](./paper-ui.js) | Paper import, preview and editing, question verification, paper management, and topic drill-downs. |
| [paper-dashboard.js](./paper-dashboard.js) | Overview, charts, ranking, board filters, and per-panel expansion state. |
| [paper-dashboard.css](./paper-dashboard.css) | Compact Previous Papers layout, chart styles, and responsive analysis tables. |
| [question-bank.js](./question-bank.js) | Question signatures, grouping, ranking, scope, filters and progress calculations. |
| [preparation.js](./preparation.js) | Optional record validation, merge, split, archive and synchronisation. |
| [question-bank-ui.js](./question-bank-ui.js) | Must-Do controls and lazy creation of details. [question-bank.css](./question-bank.css) styles the bank and subject tabs. |
| [vendor/pdfjs/](./vendor/pdfjs/) | Local PDF.js 6.5.438, worker, resources, and licence. |

## Working features

- Set up a semester, explore the temporary demo, edit settings, and manage theory subjects, practicals, units, topics, and completion. Bulk text entry is available.
- Track Mid-Sem and End-Sem start dates and paper dates. Each exam has its own unit scope and uses the same syllabus and completion records.
- Import syllabuses from text-readable PDFs or pasted text. Review and edit the draft, assign unrecognised text, and merge confirmed additions while preserving existing completion and exam settings.
- Import previous papers from PDFs, pasted text, or manual entry. Review extracted question parts, options, tasks, and marks. Confirm, correct, or remove topic matches. View, edit, reanalyse, replace, or delete papers from **Manage Question Papers**.
- See historical coverage, question counts by unit, and three independently expandable topic tables. Search and unit filters apply to the tables. **Questions Needing Your Help** prioritises uncertain and unmatched questions, with optional verification of automatic links.
- **Must-Do Questions** groups saved variants per subject and exam with filters, priority and unit views, sources, manual corrections and four statuses. Practicals moved under Subjects. The old `#practicals` URL opens the correct tab.
- Download a JSON workspace backup from Settings. Restore it from the setup screen before creating a workspace. Workspace reset requires confirmation.

## LocalStorage structure

The key is `preptrack.workspace`. It stores one JSON object with **schema version 1**, which is independent of the app release number. A workspace belongs to a browser profile and origin, so `localhost`, `127.0.0.1`, different ports, and file URLs can refer to different workspaces. [workspace.js](./workspace.js) · [app.js](./app.js)

| Record | Saved fields |
| --- | --- |
| Workspace | `version`, `student`, `exams`, `subjects`, and optional `papers` and `preparation` arrays. |
| Preparation | `questionIds`, `manual`, `status`, `notes`, `outline`, nullable positive integer `minutes`, `subjectName`, `examKey`, `title`. Each question ID can belong to at most one record. |
| Student | `name`, `programme`, `semester`, `academicSession`. |
| Workspace exams | `midSem` and `endSem`, each with a `startDate`. |
| Subject | `id`, `name`, `code`, `type` (`theory` or `practical`), `units`, optional `teachingHours`, and `exams`. Each subject exam has `paperDate` and `includedUnitIds`. |
| Unit | `id`, `name`, `topics`, and optional `teachingHours`. |
| Topic | `id`, `name`, `complete`, and optional `aliases`. |
| Paper | `id`, `subjectId`, `examKey` (`midSem` or `endSem`), `year` as a four-digit string, `academicSession`, optional `maximumMarks`, and `questions`. |
| Question | `id`, `number`, `subpart`, `text`, `marks`, `section`, `sourceUnit`, `requirement`, and `topicIds`. Newer records may also have `kind`, `options`, `tasks`, `bloom`, `autoTopicIds`, and `rejectedTopicIds`. |

Dates use `YYYY-MM-DD` or `null`. Unknown marks use `null` and explicit zero marks are valid. An exam scope of `null` selects the default first three units for Mid-Sem or five for End-Sem. An empty list selects no units. Question `topicIds` are manually confirmed links, `autoTopicIds` are automatic links, and `rejectedTopicIds` record removals that reanalysis respects.

The app validates JSON before loading or restoring it and prunes references to missing units and topics. It leaves unreadable storage in place until the user confirms a replacement. PDFs, raw previews, candidate suggestions, calculated statistics, and view-only filter settings stay outside the saved workspace. JSON backups use the same schema and accept older records that lack optional fields. [workspace.js](./workspace.js) · [papers.js](./papers.js)

## Implementation decisions

- **Stable IDs.** Exam scopes, papers, and questions refer to IDs. Renaming keeps those references. Splitting a topic carries completion to both parts and keeps the original ID, aliases, and links on the first part. Deleting a topic or unit prunes its links and keeps the question records. Deleting a subject also removes its papers after confirmation.
- **Separate import actions.** Syllabus import merges reviewed additions. Paper reanalysis recalculates automatic links from the saved questions and current syllabus. Paper replacement changes the extracted question records and their links only after confirmation.
- **Local document handling.** Both importers reuse the bundled PDF.js worker. Parsing depends on readable text and layout heuristics, and import previews allow corrections before saving.
- **Rule-based matching.** Matching uses normalised stems and internal tasks, aliases, abbreviations, and distinctive phrases. It excludes MCQ distractors and keeps uncertain suggestions separate. The question overview assigns each question one status. A manually confirmed link takes precedence over an automatic match for that overview count.
- **Counting and ranking.** Coverage and frequency include confirmed and automatic links. `×N` counts linked questions and `↑N` counts distinct papers. Rank sorts by distinct papers, then linked questions, then the sum of known marks, with topic name as the final comparison. Each question counts once per linked unit and can count in several different units. Ranking describes historical papers.
- **Marks and derived views.** Offered marks include known marks on optional questions. The maximum attemptable marks come from the paper or reviewer. Analysis is computed from saved records and cached per subject and exam during rendering. Totals and rankings refresh when the workspace changes.

## Known bugs and limitations

- The v0.4.4 verification recorded no blocking dashboard defect. Import heuristics can still misread unfamiliar multi-column layouts, split words, missing duration columns, or wrapped instructions. Review the preview against the original. Image-only, protected, and unreadable PDFs require pasted text or manual entry.
- Matching is heuristic and can miss synonyms or suggest imperfect links. Use aliases and **Questions Needing Your Help** for corrections. Fewer than three papers triggers a small-sample warning while keeping the analysis available.
- Unit marks can overlap across units when a question has links to more than one unit. Unknown marks are excluded from totals. Each paper has its own maximum attemptable marks.
- Browser storage can fail or be cleared. Keep a JSON backup when moving profiles or origins. Separate tabs use browser storage notifications rather than an edit-merge workflow.
- The Node suite covers logic with synthetic fixtures. It does not exercise the DOM, real PDF files, storage quotas or accessibility. Browser checks remain separate.

## Stage B verification and handoff

- `bankSignature` makes a comparison key from the stem, task list and options. A small set of wording substitutions groups compatible requests. Numerical or symbolic problems and MCQs use more conservative comparisons. No grouping by topic alone. Missing context or external figures can still make two identical stems mean different things.
- `buildQuestionBank` uses a Map to collect matching variants. A Set of paper IDs counts each paper once. It orders by distinct papers, question count, scope, long-answer flag, eight-mark long-answer flag, sum of known marks and text. Unit links use confirmed and automatic topic IDs only. The overall total counts a multi-unit group once. Unit-wise counts reflect filters.
- `storePreparation` saves only touched groups, using stable IDs rather than ranks. Manual groups override automatic keys. A new variant can join one matching manual group. A tie between split groups keeps new variants separate. Merge combines unique notes and outlines, takes the longer estimate and resolves status differences to In Progress. Split copies preparation to both groups. Neither action changes the source papers.
- `syncPreparation` runs after paper saves to associate new variants with existing records. `archivedPreparation` finds groups with no remaining question IDs in live papers. This read-only archive is workspace-wide and included in backups. It does not reassign orphaned notes to new IDs. Notes and status changes use `persistWorkspace` to save without rebuilding the entire application on each keystroke. Watch browser capacity for very long notes.
- All 49 Node tests passed, including 33 previous tests and 16 new tests in [question-bank.test.js](./tests/question-bank.test.js). A single synthetic local run grouped 250 appearances into 115 groups in about 20 ms, excluding rendering. This is not a target-laptop benchmark.
- Isolated Edge checks at 1366 × 768 and 375 × 768 covered the practical tab, one-paper warning, status controls, filtered lists, multi-paper counts, viewing sources, notes, outline, estimate, merging, splitting, exam isolation, mobile filter toggle, unit view and keyboard focus. Reload and restore on a second origin matched the downloaded JSON. After replacement and deletion of all test papers, notes and outlines were visible in the archive. Only synthetic fixtures were used. A physical phone and comprehensive accessibility audit remain untested.
- To repeat manually, start on a disposable origin, save a paper, prepare a question and add notes. Import another variant in a different year. Verify ↑2 and the original notes. Merge and split, reload, then export and restore on a second disposable origin. Remove all synthetic sources and inspect the archive. Never run deletion checks on a student's origin.

## Stage A verification and handoff

- Run `node --test` from the project root. All 33 tests passed, including the original 21. [Unit and matching tests](./tests/unit-matching.test.js) cover ambiguity, generic words, overlapping phrases, multiple links, MCQs, rejection, printed unit hints and analysis updates. The helper loads matching.js in browser script order.
- The matcher builds a temporary index per batch or editor session. A name or alias has priority 5, a recognised concept 4 and a fragment 2. These are sorting rules. No probabilities are calculated. Shared evidence is checked against competing topics before applying rejections. One isolated fragment cannot create an automatic link.
- The suggested unit follows the top evidence. A printed unit may break a tie or act as a fallback. No question-number mapping is implemented. The editor stages missing topics on a cloned subject and commits only additions with confirmed links after paper validation. Closing discards the draft.
- Synthetic comparison with v0.4.4 showed that “operating cost” stopped linking to Operating System and inline MCQ options stopped linking to Binary Search and BCNF. Validation-based protocol and Dijkstra’s algorithm gained the intended links. This sample cannot establish accuracy on real papers.
- Fresh-profile Edge checks covered the unresolved list, choosing Unit 2 for Q1, manual unit selection, all-unit search, leaving unmatched, cancelling and saving new topics, removing an automatic link, reload and backup restoration. A 375-pixel viewport check found no horizontal overflow in the review dialog. Tab moved from the unit selector to the search button. Full device and accessibility audits remain outstanding.
- No genuine DBMS documents were provided for Stage A. Results below belong to earlier verification. Unrecognised MCQ layouts, ambiguous abbreviations and unfamiliar terminology may still require manual review. No target-hardware benchmark was performed.

## Stage 0 verification and Git handoff

- All nine application scripts parsed. The local v0.4.4 commit includes the previously untracked paper files, handover and ignore rules. Staged paths and content were checked for private documents, identifiable records and credentials. No such material was found. Keep genuine documents and backups outside the served project directory. Ignore rules do not prevent a local HTTP server from serving a file.
- A temporary headless Edge session used a fresh profile and loopback server. Checks passed for demo isolation, setup with a pasted two-unit syllabus and practical, shared completion, custom Mid-Sem scope, three synthetic papers, automatic links, confirmation through Edit paper, reanalysis, replacement, deletion and board content. The local PDF.js worker extracted a five-mark question from a generated one-page PDF.
- The downloaded JSON matched the reloaded workspace and restored on another empty origin. The desktop viewport was 1366 × 768. A 375-pixel viewport showed no document overflow on Previous Papers and Tab reached a selector. This was a limited check, not a full visual, mobile-device or keyboard audit. The temporary browser driver is outside Git.
- All 21 Node tests passed under Node.js 22.23.2. The DBMS originals and photographs were unavailable in the repository. The DBMS counts below are historical reference values only. No OCR or target-laptop performance measurement was attempted in this stage.

## Approved direction after review

1. **A complete.** Matching and unit-aware verification shipped locally. Never infer a unit from a question number unless the student has confirmed the exam pattern. Preserve confirmed and rejected links.
2. **B complete.** Must-Do Questions and the practical tab are implemented. Use exactly **Not Started**, **In Progress**, **Prepared** and **Needs Revision**. Keep question preparation independent of syllabus completion.
3. **C** Add local, on-demand OCR and image review. Measure against authorised original photos and paper text. Evaluate memory and speed on a Ryzen 5 laptop with 8 GB RAM.
4. **D** Support single sessions and multi-day plans based on exam dates and daily available study time. Respect each time budget.
5. **E** Integrate the dashboard, browser printing and usability improvements. Keep the interface compact, use student-friendly wording and prioritise working features.

Keep the architecture simple, free and local. Test each stage, explain the logic, update README and HANDOVER, review staged contents and commit locally after successful checks. Preserve history. Do not publish.

## Run and test

Run `node --test` from the repository root for the synthetic regression suite. No package installation is needed.

1. Reuse the established live-preview address and browser profile for regular use. With Python already installed, run the command below from the project root and open `http://127.0.0.1:3000/index.html`. On macOS or Linux, use `python3` in place of `py`. No build step or package installation is required. The localhost server allows the browser to load the PDF.js worker. [README.md](./README.md)

   ```powershell
   py -m http.server 3000 --bind 127.0.0.1
   ```

2. Use a **disposable origin** such as `http://127.0.0.1:3143/index.html` or a separate browser profile for testing. Confirm that the setup screen is empty before creating a test workspace. Reset and delete only inside that disposable workspace.
3. Import the existing DBMS syllabus and the **2026–27 End-Semester Examination** if those documents are available locally and authorised for testing. They are external QA fixtures. The last verified import showed **77 syllabus topics, 25 questions, 21 automatically matched, 0 manually confirmed, and 4 requiring review**. Coverage showed **21 observed and 56 not yet observed**. The paper displayed **140 offered marks** and **100 maximum attemptable marks**.
4. Add a second and third test paper, then edit, reanalyse, replace, and delete test papers. Verify the board rankings and charts refresh, review counts represent uncertain and unmatched questions, and confirming a match moves it out of the attention list. Check **View All** affects only its panel and **Clear filters** leaves the overview unchanged.
5. Test keyboard navigation, topic drill-downs, and the desktop and mobile layouts. The earlier DBMS verification showed all three tables beginning in the first **1366 × 768** viewport. Refresh and check that data persists. For a backup check, restore a downloaded test backup on a second disposable origin.
6. Optional static checks on Windows with Node.js installed. These checks do not open or write browser storage.

   ```powershell
   Get-ChildItem -File *.js | ForEach-Object {
     node --check $_.FullName
     if ($LASTEXITCODE -ne 0) { throw "Syntax check failed: $($_.Name)" }
   }
   git diff --check
   git status --short --branch
   ```
