// Training records are saved automatically to the instructor's PC (server.mjs).
// If the server cannot be reached they wait on this device and are sent next time.
const KEY = 'scaffold-records-pending';

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
};
const store = (list) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage full or blocked: the upload below is still attempted.
  }
};

async function send(record) {
  const res = await fetch('./api/records', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(record),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export async function flushRecords() {
  for (const record of load()) {
    try {
      await send(record);
    } catch {
      return;
    }
    store(load().filter((r) => r.id !== record.id));
  }
}

// Resolves 'saved' (on the PC), 'pending' (kept on this device) or 'failed'.
export async function saveRecord(record) {
  store([...load(), record]);
  const kept = load().some((r) => r.id === record.id);
  try {
    await send(record);
  } catch {
    return kept ? 'pending' : 'failed';
  }
  store(load().filter((r) => r.id !== record.id));
  flushRecords();
  return 'saved';
}
