# Contributing to Rooted Recipes

This is an instruction guide for the group members on how to contribute to the project. If you're unsure about anything, ask in the team chat or bring it to the Friday lectures.

## Getting set up

1. Install Node.js 22.
2. Clone the repo and install dependencies:

   ```sh
   git clone https://github.com/hampg66/Rooted-Recipes-Webpage.git
   cd Rooted-Recipes-Webpage
   npm ci
   ```

   Use `npm ci` rather than `npm install`, so `package-lock.json` doesn't change unless you mean it to.

3. Copy `.env.example` to `.env` and fill in the real values. Ask the team for the MongoDB connection string. Never commit `.env`.
4. Start the API with `npm run server` and the front end with `npm run dev`. Vite forwards `/api` requests to the API on port 3000.

## Planning work

- Every task starts as an issue on the [project board](https://github.com/users/hampg66/projects/2).
- Assign yourself before you start, and move the issue to the **In progress** section.
- We go through the board at the lecture every Friday in class. Bring up anything you're stuck on there, or in the chat sooner if its urgent.

## Branches

- Branch from an up to date `main`, ideally only one branch per feature or fix.
- Name the branch after what it does, for example `recipe-comments` or `fix-login-error`.
- Merge `main` into your branch regularly, especially if it lives longer than a week, so conflicts stay small.
- Never commit straight to `main`. Everything goes through a pull request.

## Commits

- Keep commits small, commit messages are necessary and should explain what the commit does ("Add comment model", not "changes").
- The Husky pre-commit hook runs Prettier and ESLint. Don't skip it with `--no-verify`. If it fails, try fix the problem or ask other group members.
- Never commit secrets such as `.env`, passwords, API keys or connection strings. If one gets committed by mistake, tell the team as soon as you can so it can be changed.

## Pull requests

Before opening a pull request, check that these pass locally:

```sh
npm run lint
npm test
npm run build
```

`npm test` runs the unit and API tests against a temporary MongoDB so it doesn't change the real database. If you add or change an API route, add a test for it in `tests/`. CI fails if coverage drops too low,  you can check with `npm run coverage`.

If you changed anything in the UI, run the Cypress tests:

```sh
npm run build
npx vite preview --host 127.0.0.1
```

Leave the preview running and run this in a second terminal:

```sh
npx cypress run --config excludeSpecPattern=cypress/e2e/api.cy.ts
```

These tests fake the api so the back end does not need to run. The command skips `api.cy.ts` because as it needs the real API and a test database.

Then open a pull request into `main`:

- Write down what the PR does and how you tested it.
- Link the issue with `Closes #12` (use the real issue number), so the issue closes when the PR is merged.
- Keep each PR to one feature so that it can be reviewed quickly.
- GitHub Actions lints, tests and builds every pull request and runs the Cypress tests. Don't merge while CI is failing.

## Reviews

- At least one other team member must approve a PR before it's merged. Do not approve your own PR.
- As the reviewer, check out the branch and run it as well as reading the diff.
- Leave a short comment saying what you checked, even when you approve a PR. Ask for changes in the PR itself, so the discussion is recorded somewhere.
- Inform team of reviews so everyone is up to date with the code.
- Once a PR is approved and CI passes, anyone is allowed to merge it.

## Merging and deployment

- Merging to `main` deploys the site to Cloudflare automatically.
- After merging, check the [live site](https://rooted-recipes-webpage.0hampg66.workers.dev/) still works.
- Take extra care with changes to `wrangler.jsonc`, the workflow files or anything under `src/worker.mjs`, because those can break the deployment.

## Fixing someone else's branch

- If a group member's branch is broken, tell them in the chat or on the PR before you start fixing it to avoid two people fixing the same thing at the same time.
- Don't force-push to `main` or to a branch someone else is currently working on.

## Licence

The project is licensed under the [Apache License 2.0](LICENSE). By contributing, you agree that your work is licensed under it too.
