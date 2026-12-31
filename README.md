<p align="center">
  <img src="./docs/preptrack.svg" width="80" height="80" alt="PrepTrack monogram">
</p>

<h1 align="center">PrepTrack</h1>
<p align="center"><strong>Study smarter. Stay ahead.</strong></p>

PrepTrack is a free, open-source exam preparation workspace. Bring your syllabus, past papers and exam dates together, then build a study plan around the time you have left. Your records stay in your browser. No account or paid API is required.

[Run locally](#run-locally) · [User guide](./GUIDE.md) · [Contribute](./CONTRIBUTING.md) · [Release notes](./CHANGELOG.md)

![PrepTrack dashboard showing an upcoming exam, a study session and independent progress indicators](./docs/dashboard.png)

## From syllabus to study session

| What you need | How PrepTrack helps |
| --- | --- |
| Know what to cover | Import a syllabus or add topics manually. Set separate Mid-Sem and End-Sem dates and unit selections. |
| Read previous year questions (PYQs) | Import PDFs, scans or photos. Crop, rotate, split and reorder pages. Review extracted text before saving. |
| Spot recurring concepts | Compare distinct paper counts, question frequency and known marks. Confirm uncertain topic matches yourself. |
| Practise important questions | Group related questions, keep their original wording and track preparation, revision and personal notes. |
| Decide what to study next | Build a single session or daily roadmap. Fit prerequisites, practice and revision around exam deadlines. |
| Take a copy with you | Print selected questions or a study roadmap, or save them as PDFs. Export a JSON backup to move your workspace. |

Syllabus completion, historical paper coverage and question preparation are measured separately. Personalise the interface with Light, Dark or System mode and five accent palettes.

### Screenshots

| Previous Papers · Ocean Dark | Smart Study Mode · Lavender Light |
| --- | --- |
| [![Analysis by unit and topic](./docs/analysis.png)](./docs/analysis.png) | [![Study sessions with an expanded foundation task](./docs/study.png)](./docs/study.png) |

All screenshots use synthetic records. [View the mobile dashboard](./docs/mobile.png)

## Run locally

Download and extract the project or use an existing checkout. With repository access, you can also run `git clone https://github.com/aksharma242023-debug/PrepTrack.git` and then `cd PrepTrack`. Keep the `vendor` directory intact. In a terminal, open the folder containing `index.html`. Start a static server with Python 3 or your editor’s local preview tool.

**Windows**

```powershell
py -m http.server 3000 --bind 127.0.0.1
```

**macOS or Linux**

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Open [PrepTrack locally](http://127.0.0.1:3000/index.html). Choose **Explore demo** to try sample records or **Create workspace** to start your semester.

If you already have a workspace, reopen its original address in the same browser profile. Changing ports or switching between `localhost` and `127.0.0.1` gives you separate storage. Browsers may block document workers when opening `index.html` directly.

## Privacy and backups

Academic records, saved question text and notes live in localStorage under `preptrack.workspace`. Appearance preferences use `preptrack.appearance`. PDF extraction and English OCR run in the browser using bundled resources. Workspace exports exclude original PDFs and images.

**Clearing site data can erase progress.** Download a private JSON backup from Settings regularly. Restore it during setup in a new browser or on a new device. There is no automatic sync. Keep private files outside the project folder and out of Git.

## Technology and tests

PrepTrack uses HTML, CSS, vanilla JavaScript and browser storage. PDF.js extracts selectable text. Tesseract.js uses a worker and WebAssembly for English OCR. There is no application backend, build step or package installation.

Run the synthetic regression suite from the project root with Node.js 22.

```sh
node --test
```

The [detailed guide](./GUIDE.md) explains the data model, topic matching, ranking and scheduling. See [CONTRIBUTING.md](./CONTRIBUTING.md) for browser checks and pull request guidance.

## Limitations

- Blurred photos, handwriting, tables and multi-column papers can produce incorrect text. Review every import. English is the bundled OCR language.
- Historical frequency cannot predict future exams. Check suggested matches, groups and prerequisite links against your course.
- Plans use estimates and whole tasks. Deadlines or unfinished prerequisites can leave topics outside the schedule.
- Browser storage has capacity limits. Document processing speed depends on your device and page size.

## Developer and feedback

Created by **Amit Kumar**, a B.Tech Computer Science & Engineering student at Quantum University, India.

[GitHub](https://github.com/aksharma242023-debug) · [LinkedIn](https://www.linkedin.com/in/amitsharma11-tech) · [buildwithamitsharma@gmail.com](mailto:buildwithamitsharma@gmail.com)

Use **Help & About** for [issue reports](mailto:buildwithamitsharma@gmail.com?subject=PrepTrack%20issue%20report) and [improvement suggestions](mailto:buildwithamitsharma@gmail.com?subject=PrepTrack%20improvement%20suggestion). Report security concerns privately using [SECURITY.md](./SECURITY.md).

## License

Copyright (c) 2026 Amit Kumar. PrepTrack’s own code is available under the [MIT License](./LICENSE). Bundled libraries, models, fonts and other resources retain their own terms. See [third-party acknowledgements](./THIRD_PARTY.md). This software is based in part on the work of the Independent JPEG Group.
