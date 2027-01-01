"""Translate only public dashboard prose. No access to the research checkout."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import unicodedata
from urllib.request import urlopen

MODEL = ('https://huggingface.co/jncraton/m2m100_1.2B-ct2-int8/resolve/'
         'e50078df6be13a88592b70ea42f4d74c2082e448/')
DIGESTS = {
    'config.json': '4244772990e30069563e3ddfb4ad6dc95bdfd2ac3de667ea8858c9b0a8433fa8',
    'model.bin': 'c97df052a558895317312470e1ff7cb8eae5416f7ae16214a2983c6853dd3ce5',
    'sentencepiece.bpe.model': 'd8f7c76ed2a5e0822be39f0a4f95a55eb19c78f4593ce609e2edbc2aea4d380a',
    'shared_vocabulary.json': '7eb5d0ff184c6095c7c10f9911c0aea492250abd12854f9c3d787c64b1c6397e',
}
LANGUAGES = ['fa', 'ar', 'zh-Hans', 'hi', 'es']


def load_snapshot():
    for url in ('https://ultimate-questions.surechaff32.chatgpt.site/',
                'https://ultimate-questions.github.io/research/'):
        try:
            with urlopen(url, timeout=30) as response:
                html = response.read(32_000_000).decode()
            match = re.search(r'^const data = (\{.*\});$', html, re.M)
            if match:
                data = json.loads(match[1])
                if data.get('repo') == 'ultimate-questions/research':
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


def anchors(text):
    normalized = ''.join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in text)
    return re.findall(r'(?<![a-z])(?:q|c|t|a|s|h)-[a-z0-9-]+|https?://\S+|[+−-]?\d+(?:[.,]\d+)*%?', normalized)


def valid(text, translated):
    return (bool(translated.strip()) and translated != text and '<unk>' not in translated
            and anchors(text) == anchors(translated)
            and not re.search(r'(.{4,}?)\1{3}', translated)
            and len(text) * .12 <= len(translated) <= len(text) * 4)


def model_files(directory):
    directory.mkdir(parents=True, exist_ok=True)
    for name, digest in DIGESTS.items():
        path = directory / name
        if not path.exists():
            with urlopen(MODEL + name, timeout=120) as response, path.open('wb') as out:
                shutil.copyfileobj(response, out)
        with path.open('rb') as stream:
            if hashlib.file_digest(stream, 'sha256').hexdigest() != digest:
                path.unlink()
                raise ValueError(f'Bad model checksum for {name}')


def translate(texts, language, directory):
    import ctranslate2
    import sentencepiece
    from opencc import OpenCC

    model_files(directory)
    tokenizer = sentencepiece.SentencePieceProcessor(model_file=str(directory / 'sentencepiece.bpe.model'))
    model = ctranslate2.Translator(str(directory), device='cpu', compute_type='int8', intra_threads=4)
    chinese = OpenCC('t2s') if language == 'zh-Hans' else None
    prefix = '__' + language.split('-')[0] + '__'
    # Translate sentence groups, then accept or reject the entire field together.
    parts = {}
    for text in texts:
        groups = []
        for sentence in re.split(r'(?<=[.?!])\s+(?=[A-Z])', text):
            tokens = tokenizer.encode(sentence, out_type=str)
            if len(tokens) > 320:
                groups = []
                break
            if groups and len(groups[-1]) + len(tokens) <= 100:
                groups[-1].extend(tokens)
            else:
                groups.append(tokens)
        if groups:
            parts[text] = groups
    unique = {tuple(tokens) for groups in parts.values() for tokens in groups}
    inputs = sorted(unique, key=lambda seq: (len(seq), seq))
    results = {}
    for i in range(0, len(inputs), 16):
        batch = inputs[i:i + 16]
        outputs = model.translate_batch(
            [['__en__', *seq, '</s>'] for seq in batch],
            target_prefix=[[prefix]] * len(batch), beam_size=2, max_decoding_length=512)
        for seq, output in zip(batch, outputs, strict=True):
            tokens = output.hypotheses[0]
            if len(tokens) >= 511 or '<unk>' in tokens:
                continue
            translated = tokenizer.decode(tokens[1:])
            if chinese:
                translated = chinese.convert(translated)
            if valid(tokenizer.decode(list(seq)), translated):
                results[seq] = translated
    for text, groups in parts.items():
        if all(tuple(g) in results for g in groups):
            yield text, ' '.join(results[tuple(g)] for g in groups)


def update(data, language, cache, model, generate=translate, curated=()):
    existing = json.loads(cache.read_text()) if cache.exists() else {}
    current = dict.fromkeys(t for t in fields(data) if t and t.strip() and t not in curated)
    result = {k: existing[k] for k in current if k in existing}
    missing = [k for k in current if k not in result]
    if missing:
        # Save a null marker for rejected text so repeated runs don't retry forever.
        result.update(dict.fromkeys(missing))
        for original, translated in generate(missing, language, model):
            if original in result and valid(original, translated):
                result[original] = translated
    print(language, len(missing), 'new,', sum(bool(x) for x in result.values()), 'translated,',
          list(result.values()).count(None), 'English fallbacks')
    cache.write_text(json.dumps(result, sort_keys=True, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('language', choices=LANGUAGES)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--model', type=Path, default=Path('.model'))
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    titles = json.loads((root / 'map/questions.json').read_text())[args.language]
    home = (root / 'translations.js').read_text()
    home_titles = json.loads(home.split('const homepageTranslations = ', 1)[1].strip().rstrip(';'))
    titles.update(home_titles[args.language]['questions'])
    update(load_snapshot(), args.language, args.cache, args.model, curated=titles)
