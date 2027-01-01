"""Plan hourly work once and translate a bounded batch of public research per language."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
from urllib.request import urlopen

from tools.model import translate
from tools.quality import LANGUAGES, valid

ROOT = Path(__file__).resolve().parents[1]
# Increase when changing the model or validation rules. Existing usable drafts
# stay visible until their replacements have been checked.
VERSION = 'qwen3.5-4b-v1'
BUDGET = 32000


def load_snapshot():
    for url in ('https://ultimate-questions.surechaff32.chatgpt.site/',
                'https://ultimate-questions.github.io/research/'):
        try:
            with urlopen(url, timeout=30) as response:
                html = response.read(32_000_000).decode()
            match = re.search(r'^const data = (\{.*\});$', html, re.M)
            if match:
                data = json.loads(match[1])
                if (data.get('repo') == 'ultimate-questions/research'
                        and re.fullmatch('[0-9a-f]{40}', data.get('sha', ''))
                        and data.get('questions') and data.get('items')):
                    return data
        except (OSError, ValueError):
            continue
    raise RuntimeError('No public snapshot available')


def fields(data):
    # Structural fields, handles, commands, URLs and computed levels stay intact.
    for q in data['questions'].values():
        yield q['title']
    for entry in data['standing'].values():
        yield entry['soFar']
        yield entry['goal']
    for task in data['tasks']:
        yield task['title']
    for s in data['sessions']:
        yield s['found']
        yield s['next']
    for q in data['questions'].values():
        yield q['resolution']
    for item in data['items']:
        yield item['title']


def curated_titles(language):
    titles = json.loads((ROOT / 'map/questions.json').read_text())[language]
    home = (ROOT / 'translations.js').read_text()
    home_titles = json.loads(home.split('const homepageTranslations = ', 1)[1].strip().rstrip(';'))
    titles.update(home_titles[language]['questions'])
    return titles


def key(text):
    return hashlib.sha256(text.encode()).hexdigest()


def read(path):
    return json.loads(path.read_text()) if path.exists() else {}


def write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(content, ensure_ascii=False, indent=2, sort_keys=True) + '\n')


def plan(data, language, previous, state, curated, retry=False):
    current = dict.fromkeys(t for t in fields(data) if t and t.strip() and t not in curated)
    if not current:
        raise ValueError('Empty export, keeping the last published translations')
    migrating = state.get('version') != VERSION
    pending = set(state.get('pending', []))
    new, replace = [], []
    result = {}
    for text in current:
        if text not in previous:
            new.append(text)
            continue
        draft = previous[text]
        if migrating and draft and not valid(text, draft, language):
            draft = None
        result[text] = draft
        if migrating or key(text) in pending or (retry and not draft):
            replace.append(text)
    if not new and not replace and result == previous:
        return None
    # New research always precedes the old model backlog. Dict keys that no
    # longer occur in the snapshot are pruned even on a cleanup-only run.
    return dict(result=result, todo=new + replace)


def update(work, language, output, model, generate=translate, budget=BUDGET):
    result, todo = work['result'], work['todo']
    batch = []
    for text in todo:
        if budget <= 0:
            break
        batch.append(text)
        budget -= len(text) + 160  # Include prompt overhead for short fields.
    if batch:
        seen = set()
        for text, draft in generate(batch, language, model):
            if text not in batch or text in seen:
                raise ValueError('Unexpected translation key')
            seen.add(text)
            result[text] = draft if valid(text, draft, language) else None
        if len(seen) != len(batch) or not any(result[t] for t in batch) and len(batch) >= 10:
            raise RuntimeError('Translation batch failed, preserving previous cache')
    pending = [key(t) for t in todo[len(batch):]]
    print(language, len(batch), 'processed,', len(pending), 'pending,',
          sum(bool(v) for v in result.values()), 'translated,',
          list(result.values()).count(None), 'English fallbacks')
    write(output / (language + '.json'), result)
    write(output / (language + '.state.json'), {'version': VERSION, 'pending': pending})


def prepare(data, previous, output, retry=False):
    languages = []
    for lang in LANGUAGES:
        work = plan(data, lang, read(previous / (lang + '.json')),
                    read(previous / (lang + '.state.json')), curated_titles(lang), retry)
        if work:
            languages.append(lang)
            write(output / (lang + '.json'), work)
    print('Snapshot', data['sha'], 'languages needing updates:', languages)
    return languages


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('job', choices=['plan', *LANGUAGES])
    parser.add_argument('--retry', action='store_true')
    parser.add_argument('--model', type=Path, default=Path('.model'))
    args = parser.parse_args()
    if args.job == 'plan':
        languages = prepare(load_snapshot(), Path('previous'), Path('work'), args.retry)
        if os.getenv('GITHUB_OUTPUT'):
            with open(os.environ['GITHUB_OUTPUT'], 'a') as out:
                print('languages=' + json.dumps(languages), file=out)
    else:
        update(read(Path('work') / (args.job + '.json')), args.job, Path('output'), args.model)
