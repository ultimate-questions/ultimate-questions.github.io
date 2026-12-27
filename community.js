// Read the public dashboard export. No GitHub credentials or private sources.
const dashboard = 'https://ultimate-questions.surechaff32.chatgpt.site/';
const issueForm = 'https://github.com/ultimate-questions/ultimate-questions.github.io/issues/new';

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function disclosure(label, count) {
  const details = element('details');
  const summary = element('summary');
  summary.append(element('strong', label));
  if (count) summary.append(element('small', count));
  details.append(summary);
  return details;
}

function renderTopics({focus, questions, tasks}) {
  return focus.map(id => {
    const title = questions[id].title;
    const panel = disclosure(title);
    const list = element('ul');
    for (const task of tasks) {
      if (task.status === 'open' && task.questions.includes(id)) {
        list.append(element('li', task.title));
      }
    }
    if (list.childElementCount) panel.append(list);
    else panel.append(element('p', 'No open tasks listed here. Suggest a test or a source that could help answer this question.'));
    const link = element('a', 'Contribute to this question →');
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
    if (!groups.has(session.by)) groups.set(session.by, []);
    groups.get(session.by).push(session);
  }
  return [...groups.keys()].sort((a, b) => a.localeCompare(b, 'en')).map(handle => {
    const entries = groups.get(handle);
    const panel = disclosure(handle, entries.length + (entries.length === 1 ? ' session' : ' sessions'));
    const list = element('ol');
    for (const session of entries) {
      const row = element('li');
      const link = element('a');
      link.href = dashboard + '#sessions/' + encodeURIComponent(session.id);
      const date = element('time', session.date + ' · ' + session.id.split('-').pop());
      date.dateTime = session.date;
      link.append(date, element('span', session.found || 'Open the session record'));
      row.append(link);
      list.append(row);
    }
    panel.append(list);
    return panel;
  });
}

async function loadCommunity() {
  // GitHub Pages permits cross-origin reads. Parse only the embedded JSON,
  // never the surrounding markup or scripts. Keep the links if the format changes.
  const response = await fetch('https://ardalan.github.io/ultimate-questions/', {
    credentials: 'omit', referrerPolicy: 'no-referrer',
  });
  if (!response.ok) return;
  const match = (await response.text()).match(/^const data = (\{.*\});$/m);
  if (!match) return;
  const snapshot = JSON.parse(match[1]);
  const topics = renderTopics(snapshot);
  const credits = renderCredits(snapshot.sessions);
  if (topics.length) document.querySelector('#topics').replaceChildren(...topics);
  if (credits.length) document.querySelector('#credits').replaceChildren(...credits);
}

loadCommunity().catch(() => {
  // Direct links remain usable if the live summary is unavailable.
});
