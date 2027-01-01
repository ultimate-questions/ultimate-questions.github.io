'use strict';
const $ = selector => document.querySelector(selector);
const root = document.documentElement;
const picker = $('#language');
const repo = 'https://github.com/ultimate-questions/research';
const palette = ['#82b9ff','#c09aff','#6cdcca','#ff987c','#f8c06e','#8dd5ff','#f3a2c4','#a9c1ff','#90dbac'];
let locale, ui, data, words = {}, stopDrawing, trail = [];
const branches = new Map();
let layout = [];

function element(tag, text) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  return node;
}

function link(label, url) {
  const a = element('a', label);
  a.href = url;
  return a;
}

function source(path, label) {
  const safePath = path.split('/').map(encodeURIComponent).join('/');
  const a = link(label, repo + '/blob/' + data.sha + '/' + safePath);
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

function initialLocale() {
  try {
    const saved = localStorage.getItem('homepageLanguage');
    if (Object.hasOwn(labels, saved)) return saved;
  } catch { /* Private browsing can disable storage. */ }
  for (const language of navigator.languages) {
    const base = language.split('-')[0];
    if (base === 'zh') return 'zh-Hans';
    if (Object.hasOwn(labels, base)) return base;
  }
  return 'en';
}

function copyFor(text) {
  if (!text || locale === 'en') return text;
  if (Object.hasOwn(homepageTranslations[locale].questions, text)) return homepageTranslations[locale].questions[text];
  return Object.hasOwn(words, text) && typeof words[text] === 'string' ? words[text] : text;
}

// Never insert snapshot fields or machine translations as markup.
function research(tag, text) {
  const value = copyFor(text);
  const node = element(tag, value);
  node.dir = 'auto';
  if (value === text) node.lang = 'en';
  else node.title = text;
  return node;
}

function date(value) {
  return new Date(value + 'T00:00:00Z').toLocaleDateString(locale, {dateStyle:'medium', timeZone:'UTC'});
}
const number = n => n.toLocaleString(locale);
const color = id => palette[layout.indexOf(branches.get(id)?.root) % palette.length] || '#edcc94';
function nameOf(id) {
  return ui[id] || copyFor(data.questions[id]?.title) || ui.project;
}

function indexSnapshot() {
  const ids = Object.keys(data.questions);
  branches.clear();
  const children = id => ids.filter(key => data.questions[key].parent === id);
  const order = Object.keys(labels.en).filter(k => k.startsWith('q-'));
  const roots = children(null);
  layout = [...new Set([...order, ...roots])].filter(id => roots.includes(id));
  function visit(id, root) {
    const sub = children(id);
    const all = [id, ...sub.flatMap(child => visit(child, root))];
    const items = data.items.filter(i => all.includes(i.question));
    const tasks = data.tasks.filter(t => t.questions.some(q => all.includes(q)));
    branches.set(id, {root, sub, items, tasks, checked: items.filter(i => i.level >= 2).length});
    return all;
  }
  layout.forEach(id => visit(id, id));
}

function countLine(branch) {
  return ui.checked + ' · ' + number(branch.checked) + ' / ' + number(branch.items.length) +
    ' · ' + ui.tasks + ' ' + number(branch.tasks.length);
}

function addStanding(parent, id) {
  for (const field of ['soFar','goal']) {
    const text = data.standing[id]?.[field];
    if (!text) continue;
    const row = element('em');
    row.append(element('b',ui[field]),research('bdi',text));
    parent.append(row);
  }
}

function question(id, focus = false) {
  const q = data.questions[id], branch = branches.get(id);
  const button = element('button');
  button.className = 'question panel';
  button.dataset.q = id;
  button.style.setProperty('--tone',color(id));
  button.append(element('small',nameOf(focus ? id : branch.root) + ' · ' + (ui[q.status] || q.status)),
    research('strong',q.title));
  if (focus) addStanding(button,id);
  button.append(element('span',countLine(branch)));
  return button;
}

function search() {
  const term = $('input').value.trim().toLocaleLowerCase(locale);
  const results = [];
  for (const [id, branch] of branches) {
    const q = data.questions[id];
    if ([id,q.title,copyFor(q.title),nameOf(id),nameOf(branch.root),labels.en[branch.root]]
        .join(' ').toLocaleLowerCase(locale).includes(term)) results.push(question(id));
  }
  $('#results').replaceChildren(...(results.length ? results : [element('p',ui.none)]));
}

function sessionCard(s, compact = false) {
  const id = s.question;
  const card = compact ? link('', '#sessions/' + encodeURIComponent(s.id)) : element('article');
  card.className = compact ? 'entry' : 'entry panel';
  if (!compact) card.id = 's-' + s.id;
  card.style.setProperty('--tone',color(id));
  const header = element('small', nameOf(id));
  header.append(element('time',date(s.date)));
  card.append(header, s.found ? research('p',s.found) : element('p',ui.empty));
  if (compact) return card;
  if (s.next) {
    const p = element('p');
    p.append(element('b', ui.next + ' '), research('bdi',s.next));
    card.append(p);
  }
  if (branches.has(id)) {
    const button = element('button',ui.explore);
    button.dataset.q = id;
    card.append(button);
  }
  card.append(source('log/' + s.id + '.md',ui.log + ' · ' + s.by));
  return card;
}

function levels() {
  const list = element('ol');
  for (let n = 0; n <= 4; n++) list.append(element('li','L' + n + ' · ' + ui['L'+n]));
  return list;
}

function command(agent, id) {
  const row = element('div');
  row.className = 'command';
  const code = element('code',agent + ' "Continue on ' + id + '"');
  const button = element('button',ui.copy);
  button.className = 'copy';
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = ui.copied;
    } catch {
      getSelection().selectAllChildren(code);
      button.textContent = ui.selected;
    }
    setTimeout(() => button.textContent = ui.copy, 1800);
  };
  row.append(code,button);
  return row;
}

const dialog = $('dialog');
function inspect(id) {
  const q = data.questions[id], branch = branches.get(id);
  if (!branch) return;
  const detail = $('#detail');
  $('#back').hidden = !trail.length;
  const subject = research('h2',q.title);
  subject.id = 'subject';
  detail.replaceChildren(element('small',nameOf(branch.root)),subject,source(q.path,ui.file));
  if (copyFor(q.title) !== q.title) {
    const original = element('p', q.title);
    original.lang = 'en';
    original.dir = 'ltr';
    detail.append(original);
  }
  addStanding(detail,id);
  detail.append(element('p',countLine(branch)));
  const explanation = element('details');
  explanation.append(element('summary',ui.levels),element('p',ui.method),levels(),source('docs/validation.md',ui.guide));
  detail.append(explanation);
  if (q.resolution) {
    const more = element('details');
    more.append(element('summary',ui.resolve), research('p',q.resolution));
    detail.append(more);
  }
  detail.append(element('h3',ui.run), link(ui.setup,'/#join'));
  if (/^q-[a-z0-9-]+$/.test(id)) {
    for (const agent of Object.values(data.start)) {
      if (/^(claude --model|codex -m) [a-z0-9.-]+$/.test(agent)) detail.append(command(agent,id));
    }
  }
  function group(label, rows, render) {
    if (rows.length) detail.append(element('h3',label + ' · ' + number(rows.length)),...rows.map(render));
  }
  group(ui.children,branch.sub,child => question(child));
  group(ui.tasks,branch.tasks,task => {
    const p = element('p'), a = source(task.path);
    a.append(research('bdi',task.title));
    p.append(a,' · ',ui[task.status] || task.status);
    return p;
  });
  group(ui.claims,branch.items,item => {
    const p = element('p'), a = source(item.path);
    a.append(research('bdi',item.title));
    const level = 'L' + item.level;
    p.append(element('small',[level,ui[level],ui[item.kind] || item.kind].join(' · ')),element('br'),a);
    return p;
  });
  trail.push(id);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $('#close').focus();
}

function expand(active) {
  $('#map').classList.toggle('large',active);
  $('#expand').textContent = active ? '−' : '⛶';
  $('#expand').setAttribute('aria-label',active ? ui.collapse : ui.expand);
  for (const el of document.querySelectorAll('header,.heading,#notice,#latest,#stats,#method,.section,#focus,footer')) el.inert = active;
}

function route(scroll = true) {
  const [page,key] = location.hash.slice(1).split('/');
  const view = ['questions','sessions'].includes(page) ? page : 'overview';
  $('h1').textContent = view === 'overview' ? ui.title : ui[view];
  for (const el of document.querySelectorAll('section')) el.hidden = el.id !== view;
  for (const a of document.querySelectorAll('nav a')) a.setAttribute('aria-current',a.hash === '#'+view ? 'page' : 'false');
  $('#original').href = dashboard + location.hash;
  $('.selected')?.classList.remove('selected');
  const target = view === 'sessions' && document.getElementById('s-' + key);
  if (target) target.classList.add('selected');
  if (scroll) target ? target.scrollIntoView() : window.scrollTo(0,0);
}

function render() {
  $('#status').hidden = true;
  $('#revision').href = repo + '/commit/' + data.sha;
  $('#revision').replaceChildren(date(data.date),element('code',data.sha.slice(0,7)));
  $('#guide').href = source('docs/validation.md').href;
  $('#stats').replaceChildren(...[
    [ui.questions,branches.size],[ui.claims,data.items.length],
    [ui.checked,data.items.filter(i=>i.level>=2).length],[ui.sources,data.sources],[ui.sessions,data.sessions.length]
  ].map(([label,n]) => {
    const box = element('div'), text = element('div');
    text.append(element('b',number(n)),label);
    box.append(text);
    return box;
  }));
  $('#method ol').replaceWith(levels());
  $('#focus').replaceChildren(...data.focus.filter(id=>branches.has(id)).map(id=>question(id,true)));
  const findings = data.sessions.filter(s => s.found && s.question);
  $('#feed').replaceChildren(...(findings.length ? findings : data.sessions).slice(0,3).map(s=>sessionCard(s,true)));
  $('#sessions').replaceChildren(...data.sessions.map(s=>sessionCard(s)));
  search();
  stopDrawing?.();
  $('#nodes').replaceChildren();
  stopDrawing = drawOrbits({layout,branches:Object.fromEntries(branches),color,nameOf,formatCount:n=>ui.items+' · '+number(n)});
  expand(false);
  route();
}

// Keep the interface and curated titles available even on the first translation run.
const questionsFile = fetch('questions.json', {signal: AbortSignal.timeout(3000)}).then(r => r.json()).catch(() => ({}));
const dictionaries = new Map();
let lastTranslationCheck = 0;
async function dictionary(language) {
  if (language === 'en') return {};
  if (!dictionaries.has(language)) {
    const url = 'https://raw.githubusercontent.com/ultimate-questions/ultimate-questions.github.io/map-translations/' + language + '.json';
    const machine = fetch(url, {
      credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(3000)
    }).then(r => r.ok ? r.json() : null).catch(() => null);
    lastTranslationCheck = Date.now();
    dictionaries.set(language, machine);
  }
  const [titles, drafts] = await Promise.all([questionsFile, dictionaries.get(language)]);
  if (!drafts) dictionaries.delete(language);
  return {...drafts, ...titles[language]};
}

let request = 0;
async function choose(language) {
  const version = ++request;
  const [dictionaryForLanguage, snapshot] = await Promise.all([
    dictionary(language), data || loadSnapshot().catch(() => null)
  ]);
  if (version !== request) return;
  words = dictionaryForLanguage;
  locale = root.lang = picker.value = language;
  root.dir = ['ar','fa'].includes(locale) ? 'rtl' : 'ltr';
  ui = labels[locale];
  document.title = 'Ultimate Questions · ' + ui.title;
  picker.setAttribute('aria-label',ui.language);
  for (const node of document.querySelectorAll('[data-label]')) node.textContent = ui[node.dataset.label];
  $('input').placeholder = ui.search;
  $('input').setAttribute('aria-label',ui.search);
  $('#close').setAttribute('aria-label',ui.close);
  $('#notice').hidden = locale === 'en';
  $('#notice span').textContent = ui.notice;
  if (!snapshot) {
    $('#status').textContent = ui.failure;
    return;
  }
  if (!data) {
    data = snapshot;
    indexSnapshot();
  }
  const current = trail.at(-1);
  render();
  if (current && dialog.open) {
    trail.pop();
    inspect(current);
  }
}

picker.onchange = () => {
  try { localStorage.setItem('homepageLanguage',picker.value); } catch { /* No storage. */ }
  choose(picker.value);
};
$('#notice button').onclick = () => { picker.value = 'en'; picker.onchange(); };
$('input').oninput = search;
$('#expand').onclick = () => expand(!$('#map').classList.contains('large'));
$('#close').onclick = () => dialog.close();
$('#back').onclick = () => { trail.pop(); inspect(trail.pop()); };
dialog.onclose = () => { trail = []; };
dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
document.addEventListener('click',event => {
  const button = event.target.closest('[data-q]');
  if (button) inspect(button.dataset.q);
});
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && !dialog.open) expand(false);
});
window.onhashchange = () => {
  if (!data) return;
  dialog.close();
  expand(false);
  route();
};
choose(initialLocale());

// Revisit an idle overview after a new research publication. Leave a reader's
// open question, search, expanded map or session history alone.
const idle = () => data && !document.hidden && !$('#overview').hidden &&
  !dialog.open && !$('#method').open && !$('#map').classList.contains('large');
async function refresh() {
  if (!idle()) return;
  try {
    const snapshot = await loadSnapshot();
    if (idle() && snapshot.sha !== data.sha) {
      dictionaries.clear();
      data = snapshot;
      indexSnapshot();
      await choose(locale);
    } else if (idle() && locale !== 'en' && Date.now() - lastTranslationCheck > 900000) {
      // Translation can finish after the English snapshot was published.
      const version = request;
      dictionaries.delete(locale);
      const updated = await dictionary(locale);
      // A correction can replace an existing value or remove a rejected draft.
      // Preserve the last good dictionary during a failed request.
      if (!idle() || request !== version || !dictionaries.has(locale)) return;
      if (Object.keys(updated).length === Object.keys(words).length &&
          Object.keys(updated).every(key => updated[key] === words[key])) return;
      const scroll = window.scrollY;
      words = updated;
      render();
      window.scrollTo(0,scroll);
    }
  } catch { /* Keep showing the last successful snapshot while offline. */ }
}
setInterval(refresh, 120000);
document.addEventListener('visibilitychange', refresh);
