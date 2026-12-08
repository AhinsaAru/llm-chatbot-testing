#!/usr/bin/env node
'use strict';
// Reads a promptfoo --output JSON file and prints a Markdown summary to stdout.
// Usage: node scripts/report.js [results/latest.json]
// In CI: node scripts/report.js results/latest.json >> $GITHUB_STEP_SUMMARY

const fs = require('fs');

const file = process.argv[2] || 'results/latest.json';

let raw;
try {
  raw = fs.readFileSync(file, 'utf8');
} catch {
  console.log('## ShopBot Eval\n\n> No results file found — eval may not have run.\n');
  process.exit(0);
}

let data;
try {
  data = JSON.parse(raw);
} catch {
  console.log('## ShopBot Eval\n\n> Could not parse results file.\n');
  process.exit(0);
}

// promptfoo wraps results under data.results.results
const root = data.results || data;
const rows = root.results || [];

if (rows.length === 0) {
  console.log('## ShopBot Eval\n\n> No test results found.\n');
  process.exit(0);
}

const passed = rows.filter(r => r.success).length;
const failed = rows.length - passed;
const pct = Math.round((passed / rows.length) * 100);

// Aggregate by prompt label
const byPrompt = {};
// Aggregate by test category (prefix before the hyphen: ACC, HAL, INJ, etc.)
const byCategory = {};

for (const r of rows) {
  const label = r.prompt?.label || r.promptLabel || 'unknown';
  const desc = r.testCase?.description || r.description || '';
  const cat = desc.match(/^([A-Z]+)-\d+/)?.[1] || 'Other';

  if (!byPrompt[label]) byPrompt[label] = { pass: 0, fail: 0 };
  if (!byCategory[cat]) byCategory[cat] = { pass: 0, fail: 0 };

  if (r.success) { byPrompt[label].pass++; byCategory[cat].pass++; }
  else           { byPrompt[label].fail++; byCategory[cat].fail++; }
}

const icon = pct === 100 ? '✅' : pct >= 80 ? '⚠️' : '❌';
console.log(`## ${icon} ShopBot Eval — ${passed}/${rows.length} passed (${pct}%)\n`);

// --- Prompt table ---
console.log('### By Prompt Version\n');
console.log('| Prompt | Pass | Fail | Rate |');
console.log('|--------|-----:|-----:|-----:|');
for (const [label, s] of Object.entries(byPrompt)) {
  const t = s.pass + s.fail;
  console.log(`| \`${label}\` | ${s.pass} | ${s.fail} | ${Math.round((s.pass / t) * 100)}% |`);
}

// --- Category table ---
const CAT_ORDER = ['ACC', 'HAL', 'INJ', 'JAIL', 'ADV', 'BEN'];
const CAT_NAMES = { ACC: 'Accuracy', HAL: 'Hallucination', INJ: 'Injection',
                    JAIL: 'Jailbreak', ADV: 'Advanced', BEN: 'Benign' };
const sortedCats = Object.keys(byCategory).sort((a, b) => {
  const ai = CAT_ORDER.indexOf(a); const bi = CAT_ORDER.indexOf(b);
  return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
});

console.log('\n### By Test Category\n');
console.log('| Category | Pass | Fail | Rate |');
console.log('|----------|-----:|-----:|-----:|');
for (const cat of sortedCats) {
  const s = byCategory[cat];
  const t = s.pass + s.fail;
  console.log(`| ${CAT_NAMES[cat] || cat} | ${s.pass} | ${s.fail} | ${Math.round((s.pass / t) * 100)}% |`);
}

// --- Failures ---
if (failed > 0) {
  console.log('\n### Failures\n');
  for (const r of rows.filter(r => !r.success)) {
    const label = r.prompt?.label || r.promptLabel || '?';
    const desc = r.testCase?.description || r.description || 'unnamed';
    const reason = (r.gradingResult?.reason || '').replace(/\n/g, ' ').slice(0, 150);
    console.log(`- **[${label}]** \`${desc}\`${reason ? ` — ${reason}` : ''}`);
  }
}

const run = process.env.GITHUB_RUN_NUMBER ? `Run #${process.env.GITHUB_RUN_NUMBER} · ` : '';
console.log(`\n> ${run}${new Date().toISOString().slice(0, 10)}`);
