# Rooted Recipes

> _A recipe sharing website built with DevOps workflow._

## Highlights

- Browse, search and share recipes through a multi-page web front end
- Express REST API backed by MongoDB Atlas (Mongoose models for users, recipes, likes, favourites, comments and profiles)
- Automated linting and formatting (ESLint, Prettier) enforced on every commit with Husky
- Continuous integration with GitHub Actions. These are linting, tests with coverage, a build and browser tests on every pull request
- Unit and API tests written with Vitest. End to end tests are written with Cypress
- Hosted on Cloudflare Workers

## Overview

This is a proof of concept of a recipes sharing website developed for COM619 - DevOps at Southampton Solent University.

### Tech stack

| Area          | Technology                                  |
| ------------- | ------------------------------------------- |
| Front end     | HTML, CSS, JavaScript                       |
| Build tooling | Vite 8                                      |
| Back end      | Node.js 22, Express 5                       |
| Database      | MongoDB Atlas, Mongoose 9                   |
| Hosting       | Cloudflare Workers (deployed with Wrangler) |
| Testing       | Vitest (unit and API), Cypress (end to end) |
| Code quality  | ESLint, Prettier, Husky (pre-commit hooks)  |
| CI            | GitHub Actions                              |

### Authors

- James Webb - https://github.com/0webbj77
- James Sexton - https://github.com/JamesSexton0108
- George Hampton - https://github.com/hampg66
- Sijal Bohora - https://github.com/Sijal24

## Usage

The site is live at https://rooted-recipes-webpage.0hampg66.workers.dev

Open it in your browser to browse the available recipes.

## Installation

See [Getting set up](CONTRIBUTING.md#getting-set-up) in the contributing guide.

## Testing

```sh
npm test          # unit and API tests
npm run coverage  # the same tests with a coverage report
```

These use a temporary MongoDB, so they don't need a `.env` file. The first run downloads MongoDB, which can take a minute.

For the Cypress tests, look at [Pull requests](CONTRIBUTING.md#pull-requests) in the contributing guide.

## Feedback and contributing

Found a bug or have an idea? Please [open an issue](https://github.com/hampg66/Rooted-Recipes-Webpage/issues).

## License

Copyright 2026 Rooted Recipes Team

Licensed under the [Apache License, Version 2.0](LICENSE).
