// src/systems/scores.js
// The only file that talks to Supabase (brief §6): read the shared top five
// and insert one row per finished run. Plain fetch against the PostgREST
// endpoint, no client library. Every failure returns null/false so the game
// degrades to the offline line instead of an error.

import { CONFIG } from '../config.js';

const SB = CONFIG.supabase;
const REST = `${SB.url}/rest/v1/scores`;
const HEADERS = { apikey: SB.key, Authorization: `Bearer ${SB.key}` };
const TIMEOUT_MS = 6000; // a hung network must not hold the end card hostage

function request(url, options) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  return fetch(url, { ...options, signal: ctrl.signal })
    .finally(() => clearTimeout(timer));
}

// The top five as [{ n, s }], or null when the service is unreachable.
export async function top5() {
  try {
    const res = await request(`${REST}?select=initials,score&order=score.desc,created_at.asc&limit=5`, { headers: HEADERS });
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows)) return null;
    return rows.map((r) => ({ n: String(r.initials), s: r.score | 0 }));
  } catch {
    return null;
  }
}

// True when the row landed. Initials are sanitised here too, and a score of
// zero never goes out: a run with no deliveries leaves no trace.
export async function submit(initials, score) {
  const n = String(initials).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  const s = Math.floor(score);
  if (!n || s <= 0) return false;
  try {
    const res = await request(REST, {
      method: 'POST',
      headers: { ...HEADERS, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ initials: n, score: s }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
