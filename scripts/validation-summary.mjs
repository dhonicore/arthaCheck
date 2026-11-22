#!/usr/bin/env node
// Zero-dependency summary of the validation CSV. Reads docs/evaluation-template.csv by default,
// or the path given as the first argument. Prints only what the rows support; no data is invented.
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const csvPath = process.argv[2] ? resolve(process.argv[2]) : resolve(root, 'docs/evaluation-template.csv');

const BUDGET = ['always', 'sometimes', 'never'];
const SEEN = ['yes', 'no', 'unsure'];
const FEATURES = ['budget', 'kfs_review', 'emi_impact', 'scheme_checker', 'definitions'];
const TASKS = ['T1', 'T2', 'T3', 'T4'];

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((cell) => cell !== '')) rows.push(row);
  const [header = [], ...body] = rows;
  const names = header.map((name) => name.trim());
  return body.map((cells) =>
    Object.fromEntries(names.map((name, index) => [name, (cells[index] ?? '').trim()])),
  );
}

const inRange = (value, low, high) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= low && number <= high;
};

const share = (count, total) =>
  total === 0 ? 'n/a' : `${count}/${total} (${((count / total) * 100).toFixed(1)}%)`;

const verdict = (count, total, minimum) => {
  if (total === 0) return 'PENDING';
  return count / total >= minimum ? 'MET' : 'NOT MET';
};

const records = parseCsv(readFileSync(csvPath, 'utf8'));
const warnings = [];
const check = (ok, message) => {
  if (!ok) warnings.push(message);
};

records.forEach((row, index) => {
  const label = `record ${index + 1} (${row.record_type || 'no record_type'})`;
  if (row.record_type === 'survey') {
    check(['yes', 'no'].includes(row.consent_given), `${label}: consent_given must be yes or no`);
    if (row.consent_given === 'yes') {
      check(row.role !== '', `${label}: role is required when consent is yes`);
      check(row.budget_habit === '' || BUDGET.includes(row.budget_habit), `${label}: budget_habit invalid`);
      check(row.confidence_1_5 === '' || inRange(row.confidence_1_5, 1, 5), `${label}: confidence_1_5 must be 1-5`);
      check(row.seen_kfs === '' || SEEN.includes(row.seen_kfs), `${label}: seen_kfs invalid`);
      check(row.tool_rating_1_5 === '' || inRange(row.tool_rating_1_5, 1, 5), `${label}: tool_rating_1_5 must be 1-5`);
      check(row.first_feature === '' || FEATURES.includes(row.first_feature), `${label}: first_feature invalid`);
    }
  } else if (row.record_type === 'usability') {
    check(TASKS.includes(row.task_id), `${label}: task_id must be T1-T4`);
    check(['yes', 'no'].includes(row.completed_unassisted), `${label}: completed_unassisted must be yes or no`);
    check(row.time_seconds === '' || (Number.isFinite(Number(row.time_seconds)) && Number(row.time_seconds) >= 0), `${label}: time_seconds must be a number`);
  } else {
    warnings.push(`${label}: record_type must be survey or usability`);
  }
});

// Survey
const surveyRows = records.filter((row) => row.record_type === 'survey');
const valid = surveyRows.filter((row) => row.consent_given === 'yes' && row.role !== '');
const N = valid.length;
const count = (rows, test) => rows.filter(test).length;
const budgetOrConfidence = count(
  valid,
  (row) => ['sometimes', 'never'].includes(row.budget_habit) || (row.confidence_1_5 !== '' && Number(row.confidence_1_5) <= 3),
);
const seekers = valid.filter((row) => row.looked_for_scheme === 'yes');
const seekerDifficulty = count(seekers, (row) =>
  row.scheme_difficulty.split(';').map((item) => item.trim()).some((item) => item === 'discovery' || item === 'eligibility'),
);
const rated = valid.filter((row) => row.tool_rating_1_5 !== '');
const ratedHigh = count(rated, (row) => Number(row.tool_rating_1_5) >= 4);

const lines = [];
const out = (text = '') => lines.push(text);

out('ArthaCheck validation summary');
out(`Source: ${relative(root, csvPath) || csvPath}`);
out('Counts come only from rows entered in the CSV. Empty data means PENDING, not a result.');
out('');
out('SURVEY (plan §3.2)');
out(`  Rows entered: ${surveyRows.length}; excluded (no consent or no role): ${surveyRows.length - N}`);
out(`  Valid responses: ${N} of 12 needed -> ${N >= 12 ? 'MET' : N === 0 ? 'PENDING' : 'NOT YET (below 12)'}`);
out(`  Budgeting sometimes/never OR confidence <= 3: ${share(budgetOrConfidence, N)} -> ${verdict(budgetOrConfidence, N, 0.5)} (needs >= 50%)`);
out(`  KFS awareness: yes ${share(count(valid, (r) => r.seen_kfs === 'yes'), N)}; no ${share(count(valid, (r) => r.seen_kfs === 'no'), N)}; unsure ${share(count(valid, (r) => r.seen_kfs === 'unsure'), N)}`);
const kfsSeen = valid.filter((row) => row.seen_kfs === 'yes');
const hardTerms = {};
for (const row of kfsSeen) {
  for (const term of row.hard_terms.split(';').map((item) => item.trim()).filter(Boolean)) {
    hardTerms[term] = (hardTerms[term] ?? 0) + 1;
  }
}
out(`  Hard-to-understand terms (among KFS-aware respondents): ${Object.entries(hardTerms).map(([k, v]) => `${k} ${v}`).join(', ') || 'none recorded'}`);
out(`  Scheme seekers (Q6 = yes): ${seekers.length} of ${N} valid`);
out(`  Seekers reporting discovery/eligibility difficulty: ${share(seekerDifficulty, seekers.length)} -> ${verdict(seekerDifficulty, seekers.length, 0.5)} (needs >= 50%)`);
out(`  Tool rating 4 or 5: ${share(ratedHigh, rated.length)} -> ${verdict(ratedHigh, rated.length, 0.6)} (needs >= 60%)`);
const features = {};
for (const row of valid) if (row.first_feature) features[row.first_feature] = (features[row.first_feature] ?? 0) + 1;
out(`  First feature to try: ${Object.entries(features).map(([k, v]) => `${k} ${v}`).join(', ') || 'none recorded'}`);
out('');

// Usability
const usabilityRows = records.filter((row) => row.record_type === 'usability');
const participants = [...new Set(usabilityRows.map((row) => row.participant_code).filter(Boolean))];
const P = participants.length;
out('USABILITY (plan §3.3 — 5 participants)');
out(`  Participants recorded: ${P} of 5`);
for (const task of TASKS) {
  const rows = usabilityRows.filter((row) => row.task_id === task);
  const done = count(rows, (row) => row.completed_unassisted === 'yes');
  const times = rows.filter((row) => row.time_seconds !== '').map((row) => Number(row.time_seconds));
  const mean = times.length ? `${(times.reduce((a, b) => a + b, 0) / times.length).toFixed(0)} s` : 'n/a';
  const helped = count(rows, (row) => row.needed_help === 'yes');
  out(`  ${task}: completed unassisted ${share(done, P)}; mean time ${mean}; needed help ${helped}`);
}
const passed = participants.filter((code) => {
  const mine = usabilityRows.filter((row) => row.participant_code === code);
  const allTasks = TASKS.every((task) => mine.some((row) => row.task_id === task && row.completed_unassisted === 'yes'));
  const disclaimer = mine.some((row) => row.task_id === 'T4' && row.disclaimer_understood === 'yes');
  return allTasks && disclaimer;
}).length;
out(`  Participants passing all tasks + disclaimer: ${passed} of ${P}`);
out(`  Study result (>= 4 of 5 required): ${P < 5 ? 'PENDING (fewer than 5 participants)' : passed >= 4 ? 'MET' : 'NOT MET'}`);
out('');

// Observations
const observations = [
  ...usabilityRows.filter((row) => row.observation).map((row) => `  [${row.participant_code} ${row.task_id}] ${row.observation}`),
  ...valid.filter((row) => row.data_concern_text).map((row) => `  [${row.participant_code} Q10] ${row.data_concern_text}`),
];
out('KEY OBSERVATIONS');
out(observations.length ? observations.join('\n') : '  None recorded yet.');
out('');

if (warnings.length) {
  out('DATA WARNINGS (fix these before reporting)');
  for (const warning of warnings) out(`  - ${warning}`);
}

console.log(lines.join('\n'));
