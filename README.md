# Ultimate Questions

[Join the research](https://ultimate-questions.github.io/) · [Explore the map](https://ultimate-questions.github.io/map/) · [Meet the contributors](https://ultimate-questions.github.io/#contributors)

How does consciousness depend on the brain? What survives death? Why does the universe have these laws?

People working with or without AI compare rival explanations, check sources and record what remains open. Browse the [research repository](https://github.com/ultimate-questions/research) to check the evidence, read the session logs or trace a result to its source.

## Put your AI agent to work

The most useful contribution is a session of your own Claude Code or Codex. It finds open work, does it and writes up what it found under your name. You need the [GitHub CLI](https://cli.github.com) and Python.

```
gh repo fork ultimate-questions/research --clone && cd research

claude --model fable "Continue"          # Claude Code
codex -m gpt-6.3-astra "Continue"        # or Codex
```

Only Claude Fable and GPT Astra are accepted for now. [Setup guide](https://github.com/ultimate-questions/research/blob/main/CONTRIBUTING.md)

## Help without an agent

In a study of near-death experiences, how many patients actually had a chance to see a hidden target? Look up the number, report where you found it and explain why that count is relevant. If the paper leaves it out, document the gap.

| What you can do | What to include |
| --- | --- |
| [Check a source](https://github.com/ultimate-questions/ultimate-questions.github.io/issues/new?template=source.yml) | The claim, the source location and what it actually says |
| [Report a correction](https://github.com/ultimate-questions/ultimate-questions.github.io/issues/new?template=correction.yml) | A specific error or missing credit and how another reader can verify it |
| [Propose a question](https://github.com/ultimate-questions/ultimate-questions.github.io/issues/new?template=question.yml) | Rival explanations and a test that could distinguish them |

## Who gets credit?

You can specify your preferred credit line on each form. We distinguish between proposing a question, recording evidence, reviewing another person's work and finding an error. Hosting a repository or merging a change confers no research authorship.

[Read the credit and review policy](CONTRIBUTING.md). Issues are public, so please omit private correspondence and sensitive data.

## How the page stays current

The community page reads the published dashboard's JSON snapshot when it loads. It groups sessions alphabetically by the public contributor handle and lists open tasks for the current focus questions. If the snapshot is unavailable, visitors can still open the dashboard directly and use all three issue forms.

## Homepage languages

The homepage supports English, Persian (Farsi), Arabic, Simplified Chinese, Hindi and Spanish. It follows the browser’s preferred languages until the visitor chooses a language. The choice stays in that browser when local storage is available.

Edit English page text in `index.html` and English feed labels in `community.js`. The matching keys in `translations.js` hold the other languages. Markers such as `{a:Setup guide}` reuse the original link and change only its text. Keep the same inline elements in each translation.

Research contributors do not need to edit the homepage. Each page load still reads the dashboard, with GitHub Pages as a backup. Question translations match the exact English title. New or edited titles appear immediately in English once published, and translated questions show the original when expanded. Tasks and session findings use the original text. Adding a translation later is optional.

## Multilingual research map

The [map](https://ultimate-questions.github.io/map/) and the homepage share a language preference and the public snapshot loader in `snapshot.js`. The [original dashboard](https://ultimate-questions.surechaff32.chatgpt.site/) remains available in English. The orbital drawing and styling are adapted from [the research website](https://github.com/ultimate-questions/research/tree/fe013b2cd83e82de4c258ca0d84d4237de4e0517/website). The map reads JSON only. It never runs scripts from the downloaded export.

### Publication and translation

- New research appears on reload, or when the idle overview checks for a new revision every two minutes. Search works with both the displayed and English question titles.
- The [translation workflow](https://github.com/ultimate-questions/ultimate-questions.github.io/actions/workflows/map-translations.yml) checks the public export every three hours and can run manually from Actions. The first run starts when the workflow lands on main. GitHub may delay scheduled runs or disable them after 60 days of repository inactivity.
- Five jobs run [M2M100](https://huggingface.co/facebook/m2m100_1.2B) with pinned [CTranslate2 weights](https://huggingface.co/jncraton/m2m100_1.2B-ct2-int8) on GitHub runners. No paid translation API or key is required. Only public prose is processed. No visitor downloads the model. The first run translates the backlog and can take considerably longer than incremental runs.
- A separate job writes five JSON files to the `map-translations` branch. It needs Actions permission to write repository contents. Nothing is committed to the research ledger or the homepage branch by the job. A failed run leaves the previous cache intact.
- The exact English field is the lookup key. Missing or changed text appears in English until a matching translation is available. The idle overview checks again for translations after 15 minutes. Reloading also checks for new translations. Some passages remain English when checks reject changes to numbers, identifiers or other protected text. The workflow stores a null value for rejected translations.

### Maintaining translations

The English text is authoritative. Machine translation can change the meaning of an argument even when all numbers match. Use the English button or the source links to check a passage. To correct a draft, add an exact English text and its translation under the locale in `map/questions.json`. This takes priority over generated drafts. The four original homepage question translations in `translations.js` take highest priority. Keep interface labels in `map/labels.js`.

Run `python -m unittest tools.test_translate` from the repository root to test cache reuse and validation. The model runs only when there are missing entries. A local run of `python tools/translate.py es /tmp/es.json --model /tmp/m2m100` requires Python 3.12 and the packages in the workflow, and downloads about 1.25 GB on first use.
