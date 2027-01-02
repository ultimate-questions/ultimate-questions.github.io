import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from tools.model import segments
from tools.quality import LANGUAGES, protect, restore, valid
from tools.translate import VERSION, curated_titles, plan, read, update


class TranslationTests(unittest.TestCase):
    def setUp(self):
        self.data = dict(questions={'q-test': dict(title='First?', resolution='Why?', path='private.md')},
                         standing={}, tasks=[], items=[], sessions=[dict(found='First?', next='', by='handle')])
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.output = Path(tmp.name)
        self.calls = []

    def fake(self, batch, language, model):
        self.calls.append(batch)
        return [(s, 'Traducido ' + s) for s in batch]

    def run_batch(self, budget=32000, retry=False, curated=()):
        work = plan(self.data, 'es', read(self.output / 'es.json'),
                    read(self.output / 'es.state.json'), curated, retry)
        if work:
            update(work, 'es', self.output, None, self.fake, budget)
        return work

    def test_reuse_and_change(self):
        self.run_batch()
        self.assertIsNone(self.run_batch())
        self.data['questions']['q-test']['resolution'] = 'Updated?'
        self.run_batch()
        self.assertEqual(self.calls, [['First?', 'Why?'], ['Updated?']])
        self.assertNotIn('Why?', read(self.output / 'es.json'))

    def test_resume_and_prioritize_new_research(self):
        (self.output / 'es.json').write_text(json.dumps({'First?':'Primero', 'Why?':None}))
        self.run_batch(budget=1)
        self.data['items'].append(dict(title='New evidence'))
        self.run_batch(budget=1)
        self.run_batch()
        self.assertIsNone(self.run_batch())
        self.assertEqual(self.calls, [['First?'], ['New evidence'], ['Why?']])
        self.assertEqual(read(self.output / 'es.state.json'), dict(version=VERSION, pending=[]))

    def test_manual_override_and_retry(self):
        self.run_batch()
        self.run_batch(curated={'Why?'})
        self.assertEqual(len(self.calls), 1)
        self.assertNotIn('Why?', read(self.output / 'es.json'))
        (self.output / 'es.json').write_text('{"First?":null}')
        self.assertIsNone(self.run_batch(curated={'Why?'}))
        self.run_batch(curated={'Why?'}, retry=True)
        self.assertEqual(self.calls[-1], ['First?'])

    def test_filter_invalid_legacy(self):
        self.data['items'].append(dict(title='Dementia'))
        work = plan(self.data, 'fa', {'Dementia':'افسردگی'}, {}, {})
        self.assertIsNone(work['result']['Dementia'])
        self.assertIn('Dementia', work['todo'])

    def test_glossary(self):
        self.assertFalse(valid('Do mediums know?', 'آیا رسانه‌ها می‌دانند؟', 'fa'))
        self.assertFalse(valid('advanced dementia', 'افسردگی پیشرفته', 'fa'))
        self.assertTrue(valid('advanced dementia', 'زوال عقل پیشرفته', 'fa'))
        self.assertFalse(valid('without improvement', '发生了改善', 'zh-Hans'))
        self.assertTrue(valid('without improvement', '没有改善', 'zh-Hans'))
        self.assertFalse(valid('Not enough evidence', 'Hay suficiente evidencia', 'es'))
        self.assertFalse(valid('Hello', 'Hello again', 'hi'))
        for lang in LANGUAGES:
            titles = curated_titles(lang)
            for term in ['advanced dementia', 'telepathy with the living']:
                title = next(k for k in titles if term in k)
                self.assertTrue(valid(title, titles[title], lang), (title, lang))

    def test_protected_text(self):
        self.assertTrue(valid('28 people', '۲۸ نفر', 'fa'))
        self.assertTrue(valid('14.5%', 'درصد ۱۴٫۵٪', 'fa'))
        self.assertTrue(valid('14.5% of people', 'El 14,5 % de las personas', 'es'))
        self.assertFalse(valid('1.000', '1,000 personas', 'es'))
        self.assertFalse(valid('28 people', '۲۰ نفر'))
        self.assertFalse(valid('See q-death', 'Ver q-mind'))
        self.assertFalse(valid('20% of 10', '20 de 10'))
        self.assertFalse(valid('Testing', ''))
        self.assertFalse(valid('A difference of -3.4', 'Una diferencia de 3.4', 'es'))

    def test_protected_retry(self):
        source = 'See q-death for 23 people (14.5%).'
        masked, mapping = protect(source)
        self.assertEqual(restore(masked, mapping), source)
        self.assertEqual(restore(masked.replace('[[UQAB]]', ''), mapping), '')
        self.assertEqual(restore(masked.replace('[[UQAB]]', '[[UQAC]]'), mapping), '')
        self.assertTrue(valid('14.5% of participants', '۱۴٫۵ درصد از افراد', 'fa'))
        self.assertFalse(valid('14.5% of participants', '۱۴٫۶ درصد از افراد', 'fa'))
        self.assertFalse(valid('14.5% of participants', '۱۴٫۵ نفر', 'fa'))

    def test_long_text(self):
        text = 'This is a sentence. ' * 120
        self.assertEqual(' '.join(segments(text)), text.strip())
        self.assertTrue(all(len(s) <= 900 for s in segments(text)))

    def test_failure_does_not_publish(self):
        work = plan(self.data, 'es', {}, {}, {})
        with self.assertRaises(RuntimeError):
            update(work, 'es', self.output, None, lambda *args: [])
        self.assertFalse((self.output / 'es.json').exists())


if __name__ == '__main__':
    unittest.main()
