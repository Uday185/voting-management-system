const opts = { headers: { 'Content-Type': 'application/json' }, credentials: 'include' };

async function getJson(url) {
  const res = await fetch(url, { method: 'GET', credentials: 'include' });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Request failed.');
  }
  return data;
}

export async function getCurrentUser() {
  return getJson('/api/user/me');
}

export async function logout() {
  const res = await fetch('/api/logout', { method: 'POST', credentials: 'include' });
  return res.json();
}

export async function login(voter_id, password) {
  const res = await fetch('/api/login', {
    method: 'POST',
    ...opts,
    body: JSON.stringify({ voter_id, password })
  });
  return res;
}

export async function getVoterVotes() {
  return getJson('/api/voter/votes');
}

export async function getElections() {
  return getJson('/api/elections');
}

export async function getCandidates(election_id) {
  return getJson(`/api/candidates?election_id=${encodeURIComponent(election_id)}`);
}

export async function vote(election_id, candidate_id) {
  const res = await fetch('/api/vote', {
    method: 'POST',
    ...opts,
    body: JSON.stringify({ election_id, candidate_id })
  });
  return res;
}

export async function getResults(election_id) {
  const url = election_id ? `/api/results?election_id=${encodeURIComponent(election_id)}` : '/api/results';
  return getJson(url);
}

export async function adminLogin(username, password) {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    ...opts,
    body: JSON.stringify({ username, password })
  });
  return res;
}

export async function getVoters() {
  return getJson('/api/admin/voters');
}

export async function getAuditLogs() {
  return getJson('/api/admin/audit-log');
}

export async function getElectionTurnout() {
  return getJson('/api/admin/turnout');
}
