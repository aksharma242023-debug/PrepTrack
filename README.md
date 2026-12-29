# PrepTrack

PrepTrack is a semester-based academic preparation website for university students.
Version 0.1 is a local, read-only prototype built with HTML, CSS, and vanilla JavaScript.

## Run locally

1. Keep all four project files in the same folder.
2. Double-click [index.html](./index.html) to open it in a browser.
3. Use the navigation to visit Dashboard, Mid-Sem, End-Sem, Subjects, and Practicals.
   After editing a file, save it and refresh the browser.

No installation, internet connection, or local server is required.

## What's in v0.1

- **Dashboard:** Sample exam dates, countdowns, overall syllabus progress, and a subject list.
- **Mid-Sem and End-Sem:** The same syllabus filtered to Units 1–3 and Units 1–5 respectively. Expand a subject to see its units and their sample completion status.
- **Subjects:** Four sample subjects with their codes and total unit counts.
- **Practicals:** A placeholder only.

The example subjects, dates, and completed units are fictional. Countdown labels are calculated on page load using your local calendar date. They show days remaining, “Exam today,” or “Exam date passed.” There is no saved progress, data editing, or backend in this version.

## How the files fit together

| File | Purpose |
| --- | --- |
| [index.html](./index.html) | Defines the five views, navigation, and HTML templates that JavaScript fills in. |
| [styles.css](./styles.css) | Sets colours, typography, and spacing through CSS variables and adapts the layout for narrow screens. |
| [app.js](./app.js) | Holds the sample subjects and exam settings, calculates dates and progress, fills the templates, and switches views. |
| [README.md](./README.md) | Explains the version, files, and local setup. |

## Follow the data

1. Start with `subjects` and `exams` at the top of [app.js](./app.js). A unit marked `complete: true` counts toward progress. Each exam defines a sample date and how many units to include from each subject.
2. `renderExam()` selects the in-scope units and uses `getProgress()` to divide completed units by total units, multiply by 100, and round to a whole percentage. For example, the default Mid-Sem data has 8 completed units out of 12, or 67%. The percentage is calculated across units, not averaged from subject percentages.
3. `renderExamStats()` fills the countdown and progress displays on both the Dashboard and the exam view. `getCountdown()` compares the sample exam date with today's date. `renderSubjects()` fills the two subject lists from the same dataset.
4. `showView()` reads the URL fragment (for example, `#mid-sem`), shows the corresponding section, and marks the active navigation link. This also lets the browser's Back and Forward buttons work without reloading the page.
