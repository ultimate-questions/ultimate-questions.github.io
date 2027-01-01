// Read the public dashboard export. No GitHub credentials or private sources.
const dashboard = 'https://ultimate-questions.surechaff32.chatgpt.site/';
const issueForm = 'https://github.com/ultimate-questions/ultimate-questions.github.io/issues/new';

// Keep the original English nodes as the fallback, including links and formatting.
const picker = document.querySelector('#language');
const root = document.documentElement;
const description = document.querySelector('meta[name="description"]');
const english = {title: document.title, description: description.content};
const originals = new Map();
for (const node of document.querySelectorAll('[data-i18n]')) {
  originals.set(node, [...node.childNodes]);
}
let language = 'en';
// The feed must also work when the optional translations file is unavailable.
const translations = typeof homepageTranslations === 'undefined' ? {} : homepageTranslations;
translations.en = {
  "language": "Language",
  "copy": "Copy",
  "copied": "Copied",
  "selected": "Selected",
  "empty": "No open tasks listed here. Suggest a test or a source that could help answer this question.",
  "share": "Or share a source without an agent →",
  "record": "Open the session record",
  "count": "{n} sessions",
  "one": "{n} session"
};
let messages = translations.en;

function preferredLanguage() {
  const supported = [...picker.options].map(option => option.value);
  try {
    const saved = localStorage.getItem('homepageLanguage');
    if (supported.includes(saved)) return saved;
  } catch { /* Storage may be disabled. */ }
  for (const locale of navigator.languages || [navigator.language]) {
    const base = locale.split('-')[0];
    const match = base === 'zh' ? 'zh-Hans' : base;
    if (supported.includes(match)) return match;
  }
  return 'en';
}

// A translation may move a link or emphasis, but cannot supply HTML or URLs.
function translate(node, children) {
  const text = messages[node.dataset.i18n];
  if (!text) {
    node.replaceChildren(...children);
    return;
  }
  const parts = [];
  let start = 0;
  for (const match of text.matchAll(/\{(a|b|em|q):([^{}]+)\}/g)) {
    const original = children.find(child => child.localName === match[1]);
    if (!original) {
      node.replaceChildren(...children);
      return;
    }
    const inline = original.cloneNode(false);
    inline.textContent = match[2];
    parts.push(text.slice(start, match.index), inline);
    start = match.index + match[0].length;
  }
  node.replaceChildren(...parts, text.slice(start));
}

function setLanguage(locale) {
  language = picker.value = root.lang = locale;
  root.dir = ['fa', 'ar'].includes(locale) ? 'rtl' : 'ltr';
  messages = translations[locale];
  picker.setAttribute('aria-label', messages.language);
  document.title = messages.title ? 'Ultimate Questions · ' + messages.title : english.title;
  description.content = messages.description || english.description;
  originals.forEach((children, node) => translate(node, children));
  if (latest) displaySnapshot(latest);
}

function sourceText(tag, text) {
  const node = element(tag, text);
  node.lang = 'en';
  node.dir = 'auto';
  return node;
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function disclosure(label, count, translated = false) {
  const details = element('details');
  const summary = element('summary');
  summary.append(translated ? element('strong', label) : sourceText('strong', label));
  if (count) summary.append(element('small', count));
  details.append(summary);
  return details;
}

function renderTopics({focus, questions, tasks}) {
  return focus.map(id => {
    const title = questions[id].title;
    const localized = messages.questions && Object.hasOwn(messages.questions, title)
      ? messages.questions[title] : undefined;
    const panel = disclosure(localized || title, undefined, !!localized);
    if (localized) panel.append(sourceText('p', title));
    const list = element('ul');
    for (const task of tasks) {
      if (task.status === 'open' && task.questions.includes(id)) {
        list.append(sourceText('li', task.title));
      }
    }
    if (list.childElementCount) panel.append(list);
    else panel.append(element('p', messages.empty));
    // Runs inside a copy made with one of the commands in the Contribute section.
    for (const agent of ['claude --model fable', 'codex -m gpt-6.3-astra']) {
      const run = element('div');
      run.className = 'command';
      run.append(element('code', agent + ' "Continue on ' + id + '"'), element('button', messages.copy));
      panel.append(run);
    }
    const link = element('a', messages.share);
    const query = new URLSearchParams({template: 'source.yml', title: 'Evidence for ' + title});
    link.href = issueForm + '?' + query;
    panel.append(link);
    return panel;
  });
}

function renderCredits(sessions) {
  const groups = new Map();
  for (const session of sessions) {
    if (!session.by || !session.id) continue;
    // The research ledger keeps its original contributor IDs.
    const handle = session.by === 'founder' ? 'ardalan' : session.by;
    if (!groups.has(handle)) groups.set(handle, []);
    groups.get(handle).push(session);
  }
  return [...groups.keys()].sort((a, b) => a.localeCompare(b, 'en')).map(handle => {
    const entries = groups.get(handle);
    const pattern = entries.length === 1 && messages.one ? messages.one : messages.count;
    const panel = disclosure(handle, pattern.replace('{n}', entries.length.toLocaleString(language)));
    const list = element('ol');
    for (const session of entries) {
      const row = element('li');
      const link = element('a');
      link.href = dashboard + '#sessions/' + encodeURIComponent(session.id);
      const date = element('time', session.date + ' · ' + session.id.split('-').pop());
      date.dateTime = session.date;
      const finding = session.found || messages.record;
      // Only this excerpt uses the old handle in prose.
      const excerpt = session.id === '20261219-6dd6d1'
        ? finding.replace("the founder's", "ardalan's") : finding;
      link.append(date, session.found ? sourceText('span', excerpt) : element('span', excerpt));
      row.append(link);
      list.append(row);
    }
    panel.append(list);
    return panel;
  });
}

let latest;
function displaySnapshot(snapshot) {
  const topics = renderTopics(snapshot);
  const credits = renderCredits(snapshot.sessions);
  for (const [selector, panels] of [['#topics', topics], ['#credits', credits]]) {
    const container = document.querySelector(selector);
    if (!panels.length) continue;
    // Language switches reuse the same snapshot and preserve expanded panels.
    panels.forEach((panel, index) => panel.open = !!container.children[index]?.open);
    container.replaceChildren(...panels);
  }
  latest = snapshot;
}

async function loadCommunity() {
  // The signed export stays at the same URL when the repository moves.
  const endpoints = [dashboard, '/research/'];
  for (const url of endpoints) {
    try {
      const response = await fetch(url, {
        credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) continue;
      // Read only the embedded data, never execute the fetched HTML.
      const match = (await response.text()).match(/^const data = (\{.*\});$/m);
      if (!match) continue;
      displaySnapshot(JSON.parse(match[1]));
      return;
    } catch {
      // Try the next source. Direct links remain usable if both fail.
    }
  }
}

document.addEventListener('click', async event => {
  const button = event.target.closest('.command button');
  if (!button) return;
  const code = button.previousElementSibling;
  try {
    await navigator.clipboard.writeText(code.textContent);
    button.textContent = messages.copied;
  } catch {
    getSelection().selectAllChildren(code);
    button.textContent = messages.selected;
  }
  setTimeout(() => { button.textContent = messages.copy; }, 1800);
});

picker.addEventListener('change', () => {
  setLanguage(picker.value);
  try {
    localStorage.setItem('homepageLanguage', language);
  } catch { /* The choice still applies to this page. */ }
});
if (typeof homepageTranslations !== 'undefined') {
  setLanguage(preferredLanguage());
  picker.parentElement.hidden = false;
}
loadCommunity();
