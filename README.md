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

The map reads the current English snapshot on load and checks for a new revision every two minutes while idle. It never waits for a translation job. Search accepts both English and translated titles. The idle overview checks for updated translations after 15 minutes, including replacements with the same number of entries.

The [translation workflow](https://github.com/ultimate-questions/ultimate-questions.github.io/actions/workflows/map-translations.yml) requests a check at minute 17 of every hour, UTC. It also runs when translation code or curated text lands on main. GitHub may delay or drop scheduled events, and may disable schedules after 60 days of repository inactivity. Each check reconciles the entire published snapshot against the last published cache. Missed checks need no replay. If nothing changed and no work remains, the workflow skips inference and publication.

Each language with outstanding work gets a CPU runner. It uses [Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B) with [quantized weights](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF) and [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b8500). The runner verifies both downloads. The model is Apache 2.0 licensed. There is no paid inference API or key. Only public dashboard text goes to the local model. Visitors download a JSON dictionary, not the model.

The workflow prioritizes new text over older drafts. A version change queues a gradual rebuild, including previously rejected entries. The batch size limits work per run. A separate publish job writes completed dictionaries and progress files to the `map-translations` branch. A failed language keeps its last published files and the next check picks up its unfinished work. No translation job writes to the research repository or the homepage branch.

### Quality and maintenance

- The English text is authoritative. Machine translation can change the meaning of an argument. The glossary and checks in `tools/quality.py` catch some terminology errors, missing negatives, changed numbers and altered research identifiers. A rejected draft gets a second attempt and then an English fallback.
- To correct a passage, add its exact English text and translation under the locale in `map/questions.json`. Entries in `translations.js` for the original homepage questions take highest priority. Interface labels live in `map/labels.js`.
- To retry rejected passages, run the workflow manually on main with the retry option. To rebuild all drafts after a model or glossary change, bump `VERSION` in `tools/translate.py`. Progress is stored per language. The cache uses exact source text, so edited research cannot match an obsolete draft.
- Run `python -m unittest tools.test_translate` from the repository root. On Ubuntu 24.04 x86-64 with Python 3.12, `python -m tools.translate plan` compares the live export to any prior JSON files in `previous/` and writes work to `work/`. Run `python -m tools.translate es --model /tmp/uq-model` for a Spanish batch. The initial model download is about 2.75 GB. Simplified Chinese additionally requires the OpenCC package pinned in the workflow. Local output goes to `output/`.
