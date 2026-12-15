#!/usr/bin/env node
/**
 * AI-MalScan — Accuracy Test Harness
 * Runs the LIVE /api/diagnose engine (Gemini when a key is set, else the on-device
 * engine) on the bundled sample blood-smear slides and compares the AI's result to
 * each slide's known ground-truth species / detection. Prints a per-slide table and
 * overall accuracy.
 *
 * Usage:  node scripts/accuracyTest.mjs [baseURL]
 * Example: node scripts/accuracyTest.mjs http://localhost:3000
 */

const BASE = process.argv[2] || process.env.BASE_URL || 'http://localhost:3000';

// Ground-truth set: bundled sample slides with their expected diagnosis.
const CASES = [
  { key: 'falciparum',        film: 'thin',  detected: true,  species: 'Plasmodium falciparum', label: 'P. falciparum (thin)' },
  { key: 'vivax',             film: 'thin',  detected: true,  species: 'Plasmodium vivax',      label: 'P. vivax (thin)' },
  { key: 'malariae',          film: 'thin',  detected: true,  species: 'Plasmodium malariae',   label: 'P. malariae (thin)' },
  { key: 'thick_falciparum',  film: 'thick', detected: true,  species: 'Plasmodium falciparum', label: 'P. falciparum (thick)' },
  { key: 'scanty_falciparum', film: 'thick', detected: true,  species: 'Plasmodium falciparum', label: 'P. falciparum (scanty)' },
  { key: 'healthy',           film: 'thin',  detected: false, species: 'None',                  label: 'Healthy (negative)' }
];

async function diagnose(imageKey, filmType) {
  const res = await fetch(`${BASE}/api/diagnose`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageKey, filmType })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const pad = (s, n) => String(s).padEnd(n);

(async () => {
  console.log(`\n AI-MalScan Suite V1.0 — Accuracy Test`);
  console.log(` Target: ${BASE}\n`);

  let correct = 0, total = 0, geminiCount = 0;
  const rows = [];

  for (const c of CASES) {
    try {
      const t0 = Date.now();
      const data = await diagnose(c.key, c.film);
      const ms = Date.now() - t0;
      const r = data.result || {};
      const predSpecies = (r.species || '').trim();
      const speciesMatch = predSpecies.toLowerCase() === c.species.toLowerCase();
      const detectMatch = !!r.parasiteDetected === c.detected;
      const pass = speciesMatch && detectMatch;
      total++; if (pass) correct++;
      if (String(data.source || '').startsWith('gemini')) geminiCount++;
      rows.push({ label: c.label, expected: c.species, predicted: predSpecies, conf: r.confidenceScore ?? 0, src: data.source || '-', ms, pass });
    } catch (e) {
      total++;
      rows.push({ label: c.label, expected: c.species, predicted: 'ERROR: ' + e.message, conf: 0, src: '-', ms: 0, pass: false });
    }
  }

  console.log(pad('SLIDE', 24) + pad('EXPECTED', 20) + pad('PREDICTED', 20) + pad('CONF', 7) + pad('SOURCE', 30) + 'RESULT');
  console.log('-'.repeat(110));
  for (const r of rows) {
    const short = (s) => String(s).replace('Plasmodium ', '');
    console.log(
      pad(r.label, 24) +
      pad(short(r.expected), 20) +
      pad(short(r.predicted), 20) +
      pad((r.conf * 100).toFixed(0) + '%', 7) +
      pad(r.src, 30) +
      (r.pass ? 'PASS' : 'FAIL')
    );
  }
  const acc = total ? (correct / total) * 100 : 0;
  console.log('-'.repeat(110));
  console.log(`\n RESULT: ${correct}/${total} correct  |  Accuracy = ${acc.toFixed(1)}%  |  Live-Gemini calls = ${geminiCount}/${total}\n`);
})();
