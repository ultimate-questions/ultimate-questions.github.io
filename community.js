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
    // Runs inside a copy made with one of the commands in the Contribute section.
    for (const agent of ['claude --model fable', 'codex -m gpt-6.3-astra']) {
      const run = element('div');
      run.className = 'command';
      run.append(element('code', agent + ' "Continue on ' + id + '"'), element('button', 'Copy'));
      panel.append(run);
    }
    const link = element('a', 'Or share a source without an agent →');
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
    const panel = disclosure(handle, entries.length + (entries.length === 1 ? ' session' : ' sessions'));
    const list = element('ol');
    for (const session of entries) {
      const row = element('li');
      const link = element('a');
      link.href = dashboard + '#sessions/' + encodeURIComponent(session.id);
      const date = element('time', session.date + ' · ' + session.id.split('-').pop());
      date.dateTime = session.date;
      const finding = session.found || 'Open the session record';
      // Only this excerpt uses the old handle in prose.
      const excerpt = session.id === '20261219-6dd6d1'
        ? finding.replace("the founder's", "ardalan's") : finding;
      link.append(date, element('span', excerpt));
      row.append(link);
      list.append(row);
    }
    panel.append(list);
    return panel;
  });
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
      const snapshot = JSON.parse(match[1]);
      const topics = renderTopics(snapshot);
      const credits = renderCredits(snapshot.sessions);
      if (topics.length) document.querySelector('#topics').replaceChildren(...topics);
      if (credits.length) document.querySelector('#credits').replaceChildren(...credits);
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
    button.textContent = 'Copied';
  } catch {
    getSelection().selectAllChildren(code);
    button.textContent = 'Selected';
  }
  setTimeout(() => { button.textContent = 'Copy'; }, 1800);
});

loadCommunity();
