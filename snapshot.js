// Read the public dashboard export. No GitHub credentials or private sources.
const dashboard = 'https://ultimate-questions.surechaff32.chatgpt.site/';

async function loadSnapshot() {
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
      const data = JSON.parse(match[1]);
      if (data.repo !== 'ultimate-questions/research' || !/^[a-f0-9]{40}$/.test(data.sha)) continue;
      if (data.questions && data.standing && ['items','tasks','sessions','focus'].every(k => Array.isArray(data[k]))) return data;
    } catch {
      // Try the backup when the primary export is offline.
    }
  }
  throw new Error('Dashboard unavailable');
}
