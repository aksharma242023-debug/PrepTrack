# Security policy

## Report a concern privately

Email [buildwithamitsharma@gmail.com](mailto:buildwithamitsharma@gmail.com?subject=PrepTrack%20security%20report) with the subject **PrepTrack security report**. Avoid public issues for details that could expose a student’s records.

Include the PrepTrack version shown in Help & About, browser and operating system, the affected workflow, the impact and a minimal example using invented records. Omit passwords, access tokens, workspace backups, personal identifiers and private documents. If the issue requires a sensitive file, describe its structure first.

## Scope

PrepTrack runs in the browser. Relevant concerns include data exposure, unsafe rendering of imported content, unexpected network requests, backup handling and bundled PDF or OCR dependencies. Reports for the current release candidate are welcome. Include the commit identifier if testing a development checkout.

Use a disposable browser profile for reproduction. Keep real backups outside any folder served by a development server. A JSON backup can contain private notes and questions.
