# Contributing to PrepTrack

For suggestions or reproducible bugs, use **Help & About** or [email the developer](mailto:buildwithamitsharma@gmail.com?subject=PrepTrack%20contribution). Follow [SECURITY.md](./SECURITY.md) for sensitive reports.

## Make a focused change

1. Start from `main` in your checkout. Create a branch with `git switch -c fix/short-description`.
2. Follow the [local setup](./README.md#run-locally). Use **Explore demo** or synthetic data in an isolated browser profile.
3. Read the [code guide](./GUIDE.md#where-to-start-reading-the-code). Keep changes small and use existing JavaScript modules and CSS tokens. Preserve saved IDs, manual decisions and backup compatibility.
4. Add or update a regression test for changed behaviour. Run `node --test` with Node.js 22 and `git diff --check`.
5. For interface changes, check desktop and phone widths, keyboard focus, light and dark modes and the relevant workflow after refresh. For import or storage changes, verify a synthetic backup round trip using a second disposable profile.

## Before submitting

Review `git status --short` and `git diff --cached`. Check your commit identity with `git var GIT_AUTHOR_IDENT` locally. Choose an email suitable for public history before committing.

Never include real papers, backup files, credentials, personal details or private screenshots. Use invented examples and describe any testing limitations. Include the source, version, license and attribution for changed vendor assets. See [third-party notices](./THIRD_PARTY.md).

When opening a pull request, explain the student problem, the change and how you verified it. Include a synthetic screenshot for visual changes.
