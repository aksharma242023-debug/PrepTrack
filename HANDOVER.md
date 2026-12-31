# PrepTrack development handover

## Version and status

**v1.0.0 · Local release candidate.** The application version is set for the planned release. No release tag, hosted URL or publication is implied. The approved theme, Help & About, MIT license, third-party notices and [student guide](./GUIDE.md) are included. The detailed [change summary](./CHANGELOG.md) is marked unreleased.

### Release gates

- Repository visibility, deployment and the official release are separate decisions. The public source repository is `aksharma242023-debug/PrepTrack` on `main`. Keep the v1.0.0 tag and release pending until hosted verification and release approval.
- For a local deployment check, run `node scripts/build-static.mjs` and serve only `dist/` on a disposable port. Vercel uses the same command with the Other preset. After reviewing changes to bundled dependencies, update `scripts/vendor-files.txt` to match the approved vendor paths. Never copy the project root into the deployment.
- For any future hosting, verify the PDF/OCR workers, notices, [font source archive](./THIRD_PARTY.md#liberation-sans-source), backup transfer, mobile layouts and print downloads. Publish the official release only after hosted verification passes.
- Only the four reviewed synthetic PNGs in docs are allowed through the image ignore rules. Preserve the approved SVG and the vendor source notices.

### Earlier v0.6 work
Checkpoints from 9ccfdd7 are 1b1fd6c for functionality, 6236407 for the shell and 21155e4 for application views. Find the verification commit with `git log -1 --oneline --grep="Verify PrepTrack v0.6"`.

## Help & About and release preparation

The sidebar utility opens `#help` using the existing hash router. Direct navigation also works before workspace creation. The `#backup` shortcut opens Settings and focuses the existing export button in a saved workspace. Hide the shortcut in setup and demo mode. The single `appVersion` value in app.js populates both version labels.

Developer details belong only in Help inside the app. Amit Kumar, Creator & Developer, studies B.Tech Computer Science & Engineering at Quantum University, India. Use [GitHub](https://github.com/aksharma242023-debug), [LinkedIn](https://www.linkedin.com/in/amitsharma11-tech) and [buildwithamitsharma@gmail.com](mailto:buildwithamitsharma@gmail.com). Issue reports and suggestions open separate subject-only drafts. Never attach student data automatically.

Privacy wording follows import.js reading file bytes through the local PDF.js module and ocr.js passing images to a bundled worker with local core and language paths. Original documents stay outside workspace JSON. Saved text and notes can be sensitive. The browser profile and origin still determine localStorage access. No schema changes.

The [MIT License](./LICENSE) covers PrepTrack's own code. Keep [THIRD_PARTY.md](./THIRD_PARTY.md), vendor licenses, attribution headers and [supplemental OCR notices](./vendor/tesseract/ADDITIONAL-NOTICES.txt) with the release. The versioned Liberation source and additional worker attributions are included. The Help downloads require the host to serve the extensionless LICENSE file, Markdown and vendor text files. Recheck those routes on the release host before announcing v1.0.0.

### Verification for Help

104 baseline tests passed. With tests/help.test.js the full suite passed 107/107. Tests cover credit isolation, profile URLs and attributes, email destinations and subjects, and local notices. Disposable Edge profiles exercised direct access, Back/Forward, refresh, keyboard focus, 320/375/768/1366 pixel widths, all ten theme pairs and both emulated System states. The three downloaded notices matched the source files. A synthetic backup restored on a second origin. Both print documents rendered through Edge PDF output without developer text. No runtime exceptions or console errors were recorded. Screenshots stay in ignored test-results/help.

External profile destinations were checked as links. No message was sent. Physical phones, other browser engines, live email handlers, native printers and hosted distribution remain unverified. No publication or deployment.

## Appearance refinement after 3bf3446

The academic schema and logic are unchanged. The independent `preptrack.appearance` key contains `{"mode":"light","palette":"olive"}` by default. Other modes are dark and system. The five swatches in order are Forest Olive, Graphite, Lavender, Ocean and Amber. No preferences enter a workspace backup. Reset appearance writes defaults. Reset workspace removes only academic data. Invalid values fall back as a pair and blocked writes keep changes live for the page.

- Load appearance.js synchronously before stylesheets. It resolves System via matchMedia, applies data-theme and data-palette to the root and binds the native Settings radio groups once the document is ready. Keep this panel outside the academic form. The preview is illustrative.
- design.css defines surfaces, palette values, semantic feedback, focus and derived colours. Use --accent for fills, --on-accent for their text, --link for interactive text and --soft for selection. views.css styles the picker. Chart bars use tokens and stripes for automatic links. Keep document rasterisation white and print.css independent of screen appearance.
- The inline SVG group pt-mark in index.html follows the supplied concept C lockup. Its two paths define the angular monogram and separate flash. The wordmark keeps the existing serif type. The preview references this group with SVG use. The favicon embeds it with the three resolved --mark-* colours because separate SVG documents cannot inherit page styles. Keep the 1060-square viewBox consistent across all three uses.

### Appearance verification

Baseline 99/99. Run `node --test` for 104 tests including five in tests/appearance.test.js. Reproduce with a disposable origin and profile. Check both resets separately, invalid JSON, reload, browser restart, OS changes in System and explicit modes, keyboard arrows, focus, reduced motion and both print selections.

- Isolated headless Edge checked all ten colour pairs, with route widths 320, 375, 768 and 1440 in dark mode. The first five sampled frames with a body after reopening a Dark Amber profile were dark. Screenshots and a 16/32/64 pixel icon comparison are under ignored test-results/appearance.
- Minimum measured ratios across palettes included 5.13:1 for primary text on its button, 5.36:1 for links on selection, 3.92:1 for control borders on elevated surfaces and 4.21:1 for progress fills on tracks. These are sampled token pairs. Full assistive-technology testing, browser chrome favicon behaviour, physical devices and other engines remain open.
- Synthetic syllabus import, selectable PDF draft, two rotated/oriented OCR pages, matching, preparation, both PDF outputs and backup restore passed. A test that replaced the entire page to manufacture a PDF triggered an afterprint error because it removed the output element. Repeating with the existing print container passed. Generated PDFs used black headings on white. The native print dialog was stubbed.

## v0.6 verification and reproduction

Run `node --test` at the repository root. Node 22.23.2 passed 99 of 99, including the 96 previous cases. The additional roadmap tests cover time limits and refreshing progress as sources change. All top-level scripts parsed. Git checks covered whitespace, changed paths and a scan for credentials and embedded files. Screenshots stay in ignored test-results/v06 locally.

Use a fresh browser profile and a disposable loopback port. Always check that setup is empty first. The following checks ran in headless Edge with synthetic data.

1. Create a workspace, review a syllabus import and add a paper. Test selectable PDF text and photos separately. For photos rotate the second page before extracting. Two generated questions and their 8-mark labels were read in 4.46 seconds and both linked automatically. This small sample gives no general accuracy estimate.
2. Confirm the analysis and question groups, check the roadmap responds to the new paper, complete practice and verify Prepared in Must-Do. Print selected questions and sessions. Edge generated both PDFs using browser automation with the native print dialog stubbed. Check that empty selections disable printing.
3. Reload and export a backup. Restore on a second empty origin and compare saved records. The round trip matched. Keep private material out of the repository and the served folder.
4. Check main routes from 375 to 1920 CSS pixels, including expanded rows. Inspect phone, laptop and desktop captures. Exercise Enter and Escape on the menu, dialog focus return, dashboard review shortcuts and Continue studying. Final route checks at 375, 1366 and 1440 found no horizontal overflow or visible form controls missing labels. This is partial accessibility coverage.
5. A synthetic stress run with 498 topics and 324 questions measured 184 ms for the JavaScript render and view switch. It excludes browser painting and OCR. Genuine exam scans, physical phones, printing hardware, other engines and peak memory on the target laptop remain unverified.

## Interface conventions

Load design.css after the base styles and views.css for page-specific rules. The warm background, forest green, serif headings and system control text use local resources. The dark exam panel draws attention to the nearest deadline. Repeated rows use dividers and small progress indicators. Native disclosure elements keep infrequent controls reachable by keyboard. Keep labels visible when stacking mobile forms and check that sticky review actions leave room to read the draft.

The workspace remains schema 1. Existing saved links stay unchanged on load. Use **Manage Question Papers → Reanalyse paper** to recalculate automatic links. The matcher preserves manual decisions, including rejected links.

## Architecture

PrepTrack is a static, client-side HTML, CSS, and vanilla JavaScript app. Script order matters because the deferred scripts share browser globals. The main app script loads last and initialises the workspace. Hash navigation switches views, and browser storage holds the saved workspace.

| File | Responsibility |
| --- | --- |
| [index.html](./index.html) | App shell, navigation, views, forms, dialogs, and script order. |
| [styles.css](./styles.css) | Shared styles, typography, and responsive layout. |
| [study-sessions.js](./study-sessions.js) | Derives session groups, practice links, pending work and the planning summary. |
| [roadmap.js](./roadmap.js) | Study windows, strategy weights, prerequisite graph and pattern preset. |
| [planner.js](./planner.js) | Data validation, source lookup, estimates, scoring, allocation and edits. |
| [planner-ui.js](./planner-ui.js) | Smart Study Mode controls with [planner.css](./planner.css). |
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
| [image-import.js](./image-import.js) | Shared review dialog and job lifecycle. Load after app.js for the existing UI helpers. [image-import.css](./image-import.css) supplies responsive styles. |
| [image-pages.js](./image-pages.js) | Temporary bitmaps, crop coordinates, split, rotation, resizing, scanned PDF rendering and contrast. |
| [ocr.js](./ocr.js) | Input validation, OCR worker protocol, sequential queue, text cleanup, duplicate warning and label checks. |
| [vendor/tesseract/](./vendor/tesseract/NOTICE.md) | Tesseract.js 6.0.1 worker and core 6.1.2 (Apache-2.0), English model package 1.0.0 (MIT package metadata), licence and attribution. |
| [vendor/pdfjs/](./vendor/pdfjs/) | Local PDF.js 6.5.438, worker, resources, and licence. |

## Working features

- Set up a semester, explore the temporary demo, edit settings, and manage theory subjects, practicals, units, topics, and completion. Bulk text entry is available.
- Track Mid-Sem and End-Sem start dates and paper dates. Each exam has its own unit scope and uses the same syllabus and completion records.
- Import syllabuses from photographs, PDFs or pasted text. Review and edit the draft, assign unrecognised text, and merge confirmed additions while preserving existing completion and exam settings.
- Import previous papers from photographs, PDFs, pasted text, or manual entry. Review extracted question parts, options, tasks, and marks. Confirm, correct, or remove topic matches. View, edit, reanalyse, replace, or delete papers from **Manage Question Papers**.
- See historical coverage, question counts by unit, and three independently expandable topic tables. Search and unit filters apply to the tables. **Questions Needing Your Help** prioritises uncertain and unmatched questions, with optional verification of automatic links.
- **Must-Do Questions** groups saved variants per subject and exam with filters, priority and unit views, sources, manual corrections and four statuses. Practicals moved under Subjects. The old `#practicals` URL opens the correct tab.
- Download a JSON workspace backup from Settings. Restore it from the setup screen before creating a workspace. Workspace reset requires confirmation.

## LocalStorage structure

The key is `preptrack.workspace`. It stores one JSON object with **schema version 1**, which is independent of the app release number. A workspace belongs to a browser profile and origin, so `localhost`, `127.0.0.1`, different ports, and file URLs can refer to different workspaces. [workspace.js](./workspace.js) · [app.js](./app.js)

| Record | Saved fields |
| --- | --- |
| Workspace | `version`, `student`, `exams`, `subjects`, optional `papers` and `preparation` arrays, and optional `studyPlan` and `studyPreferences`. |
| Study plan | `start`, `settings` (mode, days, minutes, exam key, depth, coverage and subject choices with assumptions and patterns), `tasks`, `omitted` IDs, `warnings` and completed `history`. |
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
- **Local document handling.** Both importers share the bundled PDF.js and Tesseract.js workers. Parsing depends on readable text and layout heuristics, and import previews allow corrections before saving.
- **Rule-based matching.** Matching uses normalised stems and internal tasks, aliases, abbreviations, and distinctive phrases. It excludes MCQ distractors and keeps uncertain suggestions separate. The question overview assigns each question one status. A manually confirmed link takes precedence over an automatic match for that overview count.
- **Counting and ranking.** Coverage and frequency include confirmed and automatic links. `Qs` counts linked questions and `Papers` counts distinct papers. Rank sorts by distinct papers, then linked questions, then the sum of known marks, with topic name as the final comparison. Each question counts once per linked unit and can count in several different units. Ranking describes historical papers.
- **Marks and derived views.** Offered marks include known marks on optional questions. The maximum attemptable marks come from the paper or reviewer. Analysis is computed from saved records and cached per subject and exam during rendering. Totals and rankings refresh when the workspace changes.

## Known bugs and limitations

- The v0.4.4 verification recorded no blocking dashboard defect. Import heuristics can still misread unfamiliar multi-column layouts, split words, missing duration columns, or wrapped instructions. Review the preview against the original. English scans use local OCR. Protected or unreadable PDFs may need photos or manually entered text.
- Matching is heuristic and can miss synonyms or suggest imperfect links. Use aliases and **Questions Needing Your Help** for corrections. Fewer than three papers triggers a small-sample warning while keeping the analysis available.
- Unit marks can overlap across units when a question has links to more than one unit. Unknown marks are excluded from totals. Each paper has its own maximum attemptable marks.
- Browser storage can fail or be cleared. Keep a JSON backup when moving profiles or origins. Separate tabs use browser storage notifications rather than an edit-merge workflow.
- The Node suite covers logic with synthetic fixtures. It does not exercise the DOM, real PDF files, storage quotas or accessibility. Browser checks remain separate.

## Redesigned views

Built on shell checkpoint 6236407. The dashboard in overview.js derives the next paper, current study session, preparation measures and actionable links from workspace records. views.css brings the exam, subject, analysis, preparation and document screens together. Review lists start short, with further rows available on request. Import controls collapse once there is an editable draft. Reopen them to change the source. The confirmation action stays visible on taller screens.

## Design system and shell

Stage E checkpoint 1b1fd6c. design.css extends shared tokens and responsive controls. Sidebar routes and keyboard focus are preserved, with original inline SVG icons and a mobile disclosure menu at 50rem. Checked the shell in isolated Edge at 1366 and 375 pixels. Page layouts follow in 21155e4.

## Stage E functionality

Optional HH:mm startTime values on exams and individual papers. minutesToPaper uses local full minutes. makeStudyPlan counts earlier pending work toward each cutoff. Active roadmaps refresh on data saves and expired windows. No backlog count or list in the UI. The schedule still retains edits and omitted IDs. print.js builds selected bank or session documents from live data. The native print flow defaults to excluding notes. Schema stays at 1.

99 Node tests passed. An isolated Edge profile created a synthetic workspace, staged a syllabus, imported a generated selectable PDF into an existing plan, checked matching, analysis and preparation, rendered both selections via Edge PDF output, reloaded and restored a downloaded backup on another origin. The OS print dialog was substituted for automation. No real student data.

## Stage D session review

Session grouping is derived in memory. `studySessions` reads the plan and live sources and retains each task's day index for editing. It groups consecutive steps by date, subject, unit and purpose. A concept and adjacent linked practice can share one session. Approximate grouping limits are 60 minutes and five tasks, with a longer individual task kept intact. No extra study time, completion flags or session copies are written. Sessions may regroup as the roadmap changes. Prepared recall can start immediately in Quick Revision. `sessionCard` links the original bank records, including optional practice outside the schedule. `planningSummary` consolidates warnings. As of v0.6 only scheduled sessions appear.

The old graph removed completed nodes too early. Marking Normal Forms complete in a reversed synthetic syllabus put BCNF before unfinished Functional Dependencies and Candidate Keys. `connectStudySteps` now sorts the full graph and passes unmet parents through completed nodes. An incomplete saved prerequisite outside a narrower scope blocks the dependent step until addressed. Clearing the date of a prerequisite sets its unfinished dependants aside. Existing saved dates and order are retained on load. Recalculate a previously generated plan to apply the ordering fix. Suggestions still require confirmation.

Regression checks cover all three strategies, completed intermediate nodes, narrowed scope, subject and unit boundaries, manual order, durations, optional practice, set-aside tasks and summary counts. Isolated Edge at 1366 × 768 grouped five synthetic DBMS steps into 45 minutes of foundations and 40 minutes of BCNF learning and practice. Verified links to the syllabus and bank, progress, an 11-minute edit and locking. At 375 × 768 checked revision, a restricted budget, one summary, collapsed unscheduled work, linked extra practice and horizontal fit. Reload and downloaded JSON restore on a second origin matched. Mobile was emulated. No real student profile or examination material was used.

## v0.5.4.1 learning roadmap

Stage D revision complete. Existing v0.5.4 plans keep their original behaviour until recalculated through Study settings. Optional `settings.strategy` selects learn, score or revise. Optional `choices[].edges` holds pairs of topic IDs named `before` and `after`. A small `studyPreferences` array remembers accepted links and patterns by subject and exam for future plans. The active plan keeps its settings snapshot. Neither old workspaces nor syllabus records require migration.

1. `studyDeadline` prefers the saved paper date, then the assumed date, then the upcoming semester exam start. `studyWindow` counts from local today through the latest selected deadline, with a 365-day maximum. No dates means today. One session always uses today.
2. `suggestedSteps` checks two small lists of exact DBMS and stack topic names. Ambiguous or missing matches break the suggestion chain. Only accepted suggestions and manual links become topic prerequisites. Links are limited to the selected exam scope. Check saved scope changes and missing sources.
3. A directed edge A → B means A should come first. `learningOrder` counts incoming edges and visits topics with zero prerequisites first. Visiting A removes one outstanding requirement from B. If some nodes cannot be visited, the graph contains a cycle. This is Kahn's topological sort. Cycles are rejected by the editor and workspace validation.
4. `connectStudySteps` connects incomplete topics to dependent topics and linked bank questions. Live source objects reference each other in memory. Never serialise these objects. Only IDs, settings and task snapshots go into storage. `roadmapScores` uses the existing urgency and bank scores. For scoring and revision, it passes a goal's priority backwards to prerequisites. Learning favours syllabus order and fundamentals. Revision boosts weak, prepared and in-progress questions.
5. `makeStudyPlan` still handles time, deadlines and coverage. It only schedules a dependent step after its prerequisites have slots. The checkbox stays locked until those topics are actually complete. Duration edits survive replanning. Manual dates and order are preferences subject to dependencies and time. A reopened item can have multiple finished sessions and just one unfinished step. Existing completion minutes remain reserved. `refreshRoadmap` runs after planner completion, syllabus toggles and bank status changes. Recalculate explicitly after syllabus edits, scope changes or paper imports.

Verification used synthetic data. Node passed all 78 baseline and 10 new tests, including reversed syllabus order, ambiguous suggestions, circular links, strategies, automatic deadlines, reopening, budget enforcement and saved patterns. Disposable Edge at 1366 × 768 followed Functional Dependencies → Candidate Keys → Normal Forms → BCNF → linked practice. Verified cycle rejection, direct links, completion in both original views, prerequisite locks and an edited 11-minute estimate. At 375 × 768 checked the End-Sem preset, 30-minute recall, history, width, reload and downloaded backup restore on another loopback origin. No physical phone or real exam workspace was tested.

The earlier v0.5.4 benchmark below predates graph scheduling. The new implementation still uses a greedy schedule. It cannot guarantee optimal coverage, validate the educational correctness of a link, or infer missing prerequisites. Incorrect automatic question links can introduce unnecessary study steps. Review links in Previous Papers.

## Original v0.5.4 Stage D verification and handoff

**v0.5.4** adds the `#study` view and today's dashboard card. Both render on navigation through `showView`. The planner uses the existing plain scripts, workspace save path and bank grouping. No dependencies, requests, migrations or separate storage keys were added. See the [student guide](./GUIDE.md#smart-study-mode) for controls and examples.

- `studySources` indexes live bank variants by original question ID and topics by topic ID. Unit links come from confirmed and automatic matches. Never infer them from question order. Tasks store a source ID, kind, subject ID, display labels, reason, initial status, date, minutes and two flags. The `done` flag records completion and `pinned` keeps an edit during replanning. Missing sources remain readable from the saved labels and cannot be checked off. After deleting or regrouping a representative question, recalculate to pick up current groups.
- `studyPriority` uses 90 divided by days remaining plus one, or zero urgency without a date. Topic scores add 36 for an unobserved topic or 24 for an observed one. Questions add 12 per distinct paper up to five, twice known marks up to 20 marks, and a status adjustment. Needs Revision adds 45 or 65 in last-minute mode, In Progress adds 28, Not Started adds 22 and Prepared subtracts 20 in recall mode. Pattern matches get 10 plus up to 10 more for their share of attemptable marks. These are sorting points.
- `makeStudyPlan` fills days from today in integer minutes. It reserves completions and edits first, retries displaced edits, then ranks eligible work daily. When coverage or a pattern is active, the lowest allocated minutes divided by relative unit weight wins, with priority breaking ties. Each subject's weights are scaled to average one. On the last day it tries to reserve a minimum fitting task per untouched unit. This is a greedy approach and may miss a better combination. There is no automatic splitting of a long task. No allocations beyond a known paper date.
- `completeStudyTask` writes through `storePreparation` for a bank group or toggles exactly one topic. `studyFinished` also recognises work prepared elsewhere. `editStudyTask` checks free minutes before a move. `reorderStudyTask` pins the day to preserve order. `validStudyPlan` checks the optional data on load and restore, including daily totals. A plan can be replaced explicitly. Only one exam type is active at a time. The plan history and task labels remain in backups even after sources disappear.
- Scope and status are read on view entry. Recalculate to refill a changed plan, update planning-time warnings or apply a changed paper date. Estimates and unit balance are approximate. Exam day is included, no exam times are stored. One repeating main-question format per selected subject is supported. Separate irregular sections are not modelled.

**Checks performed** on isolated synthetic data

- Node.js 22.23.2 passed the original 63 tests before edits and all 78 after implementation. The 15 new cases in `tests/planner.test.js` cover presets, day limits, subjects, unannounced/assumed/actual dates, custom scopes, patterns, coverage, task changes, rescheduling, bank sync, legacy data and backup validation.
- Disposable headless Edge on loopback at 1366 × 768 and 375 × 768. Scheduled two subjects, edited a duration, completed a question, checked the unchanged linked topic and bank status, rescheduled, checked dashboard and exam-switch guard. At narrow width configured a custom 90-minute session and a five-main pattern, reordered and removed work, completed a task, then recalculated at 30 minutes. No horizontal overflow in the checked planner states. Reload and downloaded JSON restore on a second origin matched the workspace exactly. An early backup check raced the download. Waiting for the file resolved it. Mobile width emulation only, no physical phone or real student profile.
- One synthetic Node timing for five subjects, 500 topics and 1,000 distinct questions across 40 papers took about 148 ms to create 30 days of 180 minutes with coverage enabled. 210 tasks, highest daily total 175 minutes. Excludes DOM rendering, storage and startup. Peak RAM and target Ryzen 5 performance were not measured.

## Stage C verification and handoff

- Stage B was clean at `8087287` and all 49 prior tests passed before implementation. The full Node suite now has 63 passing tests, including 14 [OCR tests](./tests/ocr.test.js). Browser-only checks ran separately with a temporary Edge driver outside Git.
- `readDocuments` groups a selection of photos as one source. Each PDF remains separate. `extractPdf` first tries the selectable text layer. Blank pages and image-backed short headers go to `scanPdfPage`. A wholly selectable paper keeps the original layout parser. Mixed documents pass reviewed page text in order, so they lose coordinate-based table and indentation hints.
- Page edits use fractional crops after EXIF and PDF orientation, followed by manual quarter turns. Split uses the visible midpoint. The longest OCR side is capped at 2,600 pixels. Optional grayscale contrast uses a reduced background copy to compensate for shadows. Automatic skew adjustment is enabled. For missing or incorrect orientation metadata, check and rotate manually. A full source image may still be decoded before scaling. Many camera photos or scans can consume substantial memory.
- `localReader` starts a single worker on demand and follows the pinned Tesseract.js worker messages. Recheck the protocol on dependency upgrades. Only the selected SIMD or fallback core and local English model are needed. `recognizePages` uses asynchronous calls in sequence. Cancellation terminates the worker, skips late responses and keeps completed text. Retry commits only a successful replacement. Canvas buffers and bitmaps are released after processing. Files, thumbnails and OCR flags stay with the draft until it is closed.
- `reconstructPages` preserves the raw draft separately, joins wrapped text and flags suspicious readings. The existing paper parser, draft editor and save path handle confirmation, matching and preparation synchronization. Exact same-sitting duplicates are blocked. A word-overlap heuristic prompts for similar papers. It cannot identify every OCR duplicate. No schema changes.
- A synthetic four-page WebP reference used five main questions, ten two-mark MCQs, fifteen eight-mark long answers, pink paper and a lighting gradient. The first 8.662-second run found 19 subparts. Four (ii) and two (iii) labels read as (if) and (iif) merged six subparts into prior answers. Two detected records had incorrect marks. Added a sequence and question-word check, with a visible warning for each correction.
- The same pages took 9.012 seconds on the rerun in an isolated Windows Edge profile. Comparing number, subpart, text, options and marks against the generated reference yielded 25/25 exact records, ten MCQs, 140 offered marks and 100 maximum. No missing records, incorrect splits, incorrect marks or manual text corrections remained. The raw OCR had six label errors. This fixture informed the fix and is not an independent accuracy sample. No character error rate was measured. The timer covered extraction through queue completion, excluding human review.
- Earlier successful checks included a reordered PNG and rotated JPEG pair saved as one paper, a mixed PDF duplicate, isolation of a corrupt image, retrying only that page and backup restoration. After resumption, focused checks covered native PDF bypass, mixed PDF text correction, a scanned PDF through the real worker, original/processed comparison, cropping and reset, cancelled retry, editable draft confirmation, automatic matches, dashboard and Must-Do integration, syllabus preview and a clean JSON round trip. Desktop 1366 × 768 and mobile-width 375 × 768 checks used headless Edge. The narrow dialog measured 305 pixels with no horizontal overflow. The camera picker requested the rear camera and regular file selection remained available. No physical camera capture was verified.
- The genuine CS33204 paper photographs and verified transcription were unavailable. When supplied, keep them outside the served folder and Git. Benchmark separately against the transcription, comparing source labels, option boundaries, marks, text errors, time and corrections. No Ryzen 5 5300U or 8 GB peak-memory result is claimed. Use an isolated origin and browser profile. Do not load or reset the student's workspace.

## Stage B verification and handoff

- `bankSignature` makes a comparison key from the stem, task list and options. A small set of wording substitutions groups compatible requests. Numerical or symbolic problems and MCQs use more conservative comparisons. No grouping by topic alone. Missing context or external figures can still make two identical stems mean different things.
- `buildQuestionBank` uses a Map to collect matching variants. A Set of paper IDs counts each paper once. It orders by distinct papers, question count, scope, long-answer flag, eight-mark long-answer flag, sum of known marks and text. Unit links use confirmed and automatic topic IDs only. The overall total counts a multi-unit group once. Unit-wise counts reflect filters.
- `storePreparation` saves only touched groups, using stable IDs rather than ranks. Manual groups override automatic keys. A new variant can join one matching manual group. A tie between split groups keeps new variants separate. Merge combines unique notes and outlines, takes the longer estimate and resolves status differences to In Progress. Split copies preparation to both groups. Neither action changes the source papers.
- `syncPreparation` runs after paper saves to associate new variants with existing records. `archivedPreparation` finds groups with no remaining question IDs in live papers. This read-only archive is workspace-wide and included in backups. It does not reassign orphaned notes to new IDs. Notes and status changes use `persistWorkspace` to save without rebuilding the entire application on each keystroke. Watch browser capacity for very long notes.
- All 49 Node tests passed, including 33 previous tests and 16 new tests in [question-bank.test.js](./tests/question-bank.test.js). A single synthetic local run grouped 250 appearances into 115 groups in about 20 ms, excluding rendering. This is not a target-laptop benchmark.
- Isolated Edge checks at 1366 × 768 and 375 × 768 covered the practical tab, one-paper warning, status controls, filtered lists, multi-paper counts, viewing sources, notes, outline, estimate, merging, splitting, exam isolation, mobile filter toggle, unit view and keyboard focus. Reload and restore on a second origin matched the downloaded JSON. After replacement and deletion of all test papers, notes and outlines were visible in the archive. Only synthetic fixtures were used. A physical phone and comprehensive accessibility audit remain untested.
- To repeat manually, start on a disposable origin, save a paper, prepare a question and add notes. Import another variant in a different year. Verify two papers and the original notes. Merge and split, reload, then export and restore on a second disposable origin. Remove all synthetic sources and inspect the archive. Never run deletion checks on a student's origin.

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
3. **C complete.** Local English OCR and page review are implemented. Genuine photo and target-hardware verification remain outstanding.
4. **D complete.** Smart Study Mode supports single sessions and multi-day plans, daily budgets, scope, revision, task adjustments and history.
5. **E complete.** Dashboard, optional start times, printable exports, adaptive sessions and the v0.6 interface are implemented locally. See the release gates above.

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
