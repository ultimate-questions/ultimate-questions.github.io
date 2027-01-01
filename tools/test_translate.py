import unittest
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from tools.translate import update, valid


class TranslationTests(unittest.TestCase):
    def test_reuse_and_change(self):
        data = dict(questions={'q-test': dict(title='First?', resolution='Why?', path='private.md')},
                    standing={}, tasks=[], items=[], sessions=[dict(found='First?', next='', by='handle')])
        calls = []

        def fake(batch, language, model):
            calls.append(batch)
            return [(s, 'Translated ' + s) for s in batch]

        with TemporaryDirectory() as temp:
            cache = Path(temp) / 'test.json'
            update(data, 'fa', cache, None, fake)
            update(data, 'fa', cache, None, fake)
            data['questions']['q-test']['resolution'] = 'Updated?'
            update(data, 'fa', cache, None, fake)
            self.assertEqual(calls, [['First?', 'Why?'], ['Updated?']])
            self.assertNotIn('Why?', json.loads(cache.read_text()))

    def test_protected_text(self):
        self.assertTrue(valid('28 people', '۲۸ نفر'))
        self.assertFalse(valid('28 people', '۲۰ نفر'))
        self.assertFalse(valid('See q-death', 'Ver q-mind'))
        self.assertFalse(valid('20% of 10', '20 de 10'))
        self.assertFalse(valid('Testing', ''))


if __name__ == '__main__':
    unittest.main()
