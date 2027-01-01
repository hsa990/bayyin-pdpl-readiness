# BAYYIN | بيّن

A bilingual (English and Arabic) readiness assessment for the Saudi Personal Data Protection Law (PDPL). It connects each requirement to what an organization says, what its documents show, what a reviewer concludes and what happens next.

**Live demo:** https://bayyin-pdpl-readiness.vercel.app

This is a functional portfolio demo and an educational tool. It is not legal advice, an official audit or a certification of compliance. The organization in it, Namaa Commerce, is invented, as are its people, documents and findings.

![Landing page: hundreds of loose compliance papers fly through the dark around a bright light](docs/screenshots/landing.png)

| Dashboard | Assessment |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![One question with its answer, evidence and review](docs/screenshots/assessment.png) |
| **All 20 questions, seen from above** | **Arabic, right to left** |
| ![Twenty stacks of paper in a ring, grouped by topic. Stacks that still need work are amber](docs/screenshots/gaps.png) | ![Arabic dashboard](docs/screenshots/dashboard-ar.png) |
| ![Three pages side by side: the answer says 30 days, the procedure says 45, and the review is stamped as a confirmed gap](docs/screenshots/bench.png) | |

## What you can do

1. Describe the organization, its processing and the scope.
2. Answer 20 questions in eight topics, each mapped to official articles.
3. Link documents and judge whether they support the answer.
4. Record a reviewer's conclusion and raise findings.
5. Assign remediation. An action closes only with a record of what was done and a reviewer's confirmation.
6. Export a PDF report in English or Arabic that reflects the current state.

No account is needed.

## Methodology

Three things are recorded separately for every question: the organization's answer, the support its evidence gives, and the reviewer's conclusion. A fixed, documented set of rules derives the status from them.

- "Yes" is never treated as verified. Without a linked document it reads "No supporting evidence".
- Missing evidence is its own finding type. It is never reported as a confirmed gap.
- "Unknown" stays visible, and "Not applicable" needs an explanation.
- Changing an answer or its evidence clears the review that described the old version.
- There is no compliance percentage. Each figure shows what it counts and out of what.
- No AI model takes part in the assessment.

### How sources were verified

Sources were read on 29 December 2026 and are listed in [`src/domain/sources.ts`](src/domain/sources.ts) with version, publication date, date checked and whether they are binding. Requirement text is a paraphrase, not a translation.

| Source | Use |
| --- | --- |
| [Personal Data Protection Law](https://laws.boe.gov.sa/BoeLaws/Laws/LawDetails/b7cfae89-828e-4994-b167-adaa00e37188/1) | Mapped |
| [Implementing Regulation](https://www.uqn.gov.sa/details?p=23595) | Mapped |
| [Regulation on Personal Data Transfer outside the Kingdom](https://www.uqn.gov.sa/details?p=25412) | Mapped |
| 2026 draft amendments to the Implementing Regulation | Listed as not in force, not used |
| SDAIA rules on data protection officers, rules on the national register, breach guide | Listed, not opened, not used |

The SDAIA files refused automated access, so their content is not relied on. A question that depends on such a source is marked "Needs legal verification" and never counts as supported. The mapping has not been reviewed by a lawyer.

## Architecture

Next.js App Router, React, TypeScript, Tailwind CSS, Zustand, Zod, Three.js, and React-PDF. Every page is prerendered.

```
src/domain      Questions, sources, schema, status rules, metrics, report model. No React.
src/store       State and the repositories that persist it
src/i18n        English and Arabic text
src/components  app (workspace), marketing (landing page), report (PDF), ui (shared controls)
tests, e2e      Unit tests and browser tests
```

- The dashboard, report preview and PDF read the same report model and metrics, so they cannot disagree.
- The landing page is one live 3D scene, not a video. A storm of compliance papers settles into the company's record: the sheets form the word بيّن, one answer is laid beside the procedure that contradicts it, and the papers land as 20 stacks, one per question in the demo data. Those that still need work are amber, and they become the steps of the plan. Scrolling moves the camera. Visitors can change one record on the page and see its three pages change. That trial is never saved.
- The sheets, light, floor and steps are drawn by the code in [`src/components/marketing/film`](src/components/marketing/film), so there are no model files to download.
- The scene has two amounts of work: one for a graphics card, and a lighter one for browsers that draw on the processor. Both show the same story. The scene draws fewer pixels if frames run slow, stops while it is off screen or nothing changes, and has a button that pauses everything that moves by itself.
- The first picture a visitor sees is a still of the scene's own first frame, and the live scene opens under it. Without WebGL, with reduced motion, with data saver on or without JavaScript, every part of the story has its own still and the same text. `node scripts/stills.mjs` draws the stills again after a change to the scene, and a unit test fails if they are out of date.
- The product name lives in one place, [`src/lib/site.ts`](src/lib/site.ts). It is a working name whose legal availability has not been checked.

### Data and persistence

The assessment is stored in `localStorage` and added files in IndexedDB, both on the visitor's device. Nothing is uploaded. You can export, import and reset it from "Demo data".

- Imports are validated against a strict, versioned schema with size and cross-reference checks. A rejected file changes nothing.
- Added files are limited to PDF, PNG, JPG, TXT and CSV, 5 MB each and 10 in total. The content is checked against the extension, and text is only ever shown as text. Exports hold file details, not the files.
- Editing a supplied text replaces both language versions with what you typed.
- The history is a convenience in the browser. It is not a tamper-proof audit trail.

A production version would implement the two interfaces in [`src/store/repository.ts`](src/store/repository.ts) against an authenticated API. It would also need tenant isolation, separate roles for respondents and reviewers, private file storage with malware scanning, a server-side audit log, retention rules and a privacy review.

## Run it locally

Node.js 20.9 or later.

```bash
npm install
npm run dev
```

No environment variables are required. See [`.env.example`](.env.example) for an optional one.

## Tests

```bash
npm run check                    # lint, types, unit tests, production build
npx playwright install chromium  # once
npm run test:e2e                 # needs the production build above
```

To test a deployment, set `E2E_BASE_URL` to its address before running `npm run test:e2e`.

The browser tests cover the full workflow from answer to exported PDF and reset, import and file rejection, automated WCAG A and AA checks with axe on every page in both languages, overflow at four widths, reduced motion, missing WebGL, a lost graphics context, no JavaScript, the pause button and the interactive record on the landing page. They also compare the live scene with its stills, and check that resizing never empties it and that it stays sharp while the pointer moves or a list changes the record. Automated checks find only some accessibility problems. No assistive technology testing has been done.

## Measured performance

One computer, Chrome, lab measurements. These are not Lighthouse scores or field data, and no real phone was measured.

The landing page was measured on 1 January 2027 from a local production build without network delay, while other programs kept the processor busy. Loads are medians of five in a fresh browser profile.

| Landing page | First and largest contentful paint | 3D scene live after | Layout shift | Blocking time | Scrolling |
| --- | --- | --- | --- | --- | --- |
| 2560x1249, drawn by the processor | 0.2 s | 0.8 s | 0 | about 150 ms | 40 to 62 frames a second |
| 2560x1249, dedicated graphics card | 0.6 s | 0.9 s | 0 | about 350 ms | 157 to 180 frames a second |
| 390x844, drawn by the processor | 0.1 s | 0.7 s | 0 | about 100 ms | 87 to 177 frames a second |

Most of the blocking time with a graphics card is one task, in which Chrome starts WebGL for the first time.

The page transfers about 900 KB on a desktop window and 750 KB at phone size. The dashboard, measured on the live site on 30 December 2026, painted after 0.6 to 0.7 s, without layout shift or blocking time, and transferred 598 KB.

## Limitations

- It covers 20 selected questions, not every obligation in the law and its regulations.
- One assessment per browser, with no accounts or collaboration. The reviewer role is not enforced.
- Clearing browser data deletes the assessment.
- The Arabic PDF omits short vowel marks, because the PDF engine places them imprecisely.
- Laws change. Check the current official text before acting on anything here.

## Credits

Project owner: [Hisham Albaiti](https://github.com/hsa990) ([LinkedIn](https://www.linkedin.com/in/hishamalbaiti/)), who set the brief, scope and requirements. Design, code, source research and tests were produced with AI-assisted development using Claude Code.

Code is under the [MIT License](LICENSE). The Readex Pro and IBM Plex Sans Arabic fonts are under the SIL Open Font License ([copy](public/fonts/OFL.txt)). Icons are from Lucide (ISC). The 3D scene and logo are original.
