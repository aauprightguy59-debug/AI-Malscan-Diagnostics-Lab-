/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState } from 'react';
import { FlaskConical, Play, CheckCircle2, XCircle, Loader2, Activity } from 'lucide-react';
import { SAMPLE_SLIDES } from '../types';

interface TestRow {
  key: string;
  label: string;
  expected: string;
  predicted: string;
  confidence: number;
  source: string;
  pass: boolean;
}

const TESTABLE = SAMPLE_SLIDES.filter(s => s.key !== 'poor_smear');

export default function AccuracyTestPanel() {
  const [running, setRunning] = useState(false);
  const [rows, setRows] = useState<TestRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const runTest = async () => {
    setRunning(true);
    setError(null);
    setRows([]);
    const out: TestRow[] = [];
    for (const slide of TESTABLE) {
      try {
        const res = await fetch('/api/diagnose', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageKey: slide.key, filmType: slide.filmType })
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        const r = data.result || {};
        const expectedSp = slide.expectedResult.species;
        const expectedDet = slide.expectedResult.parasiteDetected;
        const predSp = (r.species || 'None').trim();
        const pass = predSp.toLowerCase() === expectedSp.toLowerCase() && (!!r.parasiteDetected === expectedDet);
        out.push({ key: slide.key, label: slide.name, expected: expectedSp.replace('Plasmodium ', ''), predicted: predSp.replace('Plasmodium ', ''), confidence: r.confidenceScore ?? 0, source: data.source || '-', pass });
      } catch (e: any) {
        out.push({ key: slide.key, label: slide.name, expected: slide.expectedResult.species.replace('Plasmodium ', ''), predicted: 'ERR: ' + (e?.message || 'failed'), confidence: 0, source: '-', pass: false });
      }
      setRows([...out]);
    }
    setRunning(false);
  };

  const total = rows.length;
  const correct = rows.filter(r => r.pass).length;
  const accuracy = total ? (correct / total) * 100 : 0;
  const geminiCalls = rows.filter(r => r.source.startsWith('gemini')).length;

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="h-11 w-11 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400"><FlaskConical className="h-5 w-5" /></div>
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-tight">AI Accuracy Test (Validation)</h3>
            <p className="text-[11px] text-slate-400">Runs the live AI on the bundled sample smears and scores results against the known ground-truth species.</p>
          </div>
        </div>
        <button
          onClick={runTest}
          disabled={running}
          className="px-4 py-2.5 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-black rounded-xl text-xs uppercase tracking-wider flex items-center space-x-2 cursor-pointer disabled:opacity-50 shadow-lg shadow-teal-500/20"
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          <span>{running ? `Running ${rows.length}/${TESTABLE.length}...` : 'Run Accuracy Test'}</span>
        </button>
      </div>

      {error && <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs rounded-xl p-3">{error}</div>}

      {total > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4"><span className="text-[10px] font-mono text-slate-500 uppercase">Accuracy</span><div className="text-2xl font-mono font-black text-teal-300">{accuracy.toFixed(1)}%</div></div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4"><span className="text-[10px] font-mono text-slate-500 uppercase">Correct</span><div className="text-2xl font-mono font-black text-emerald-400">{correct}/{total}</div></div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4"><span className="text-[10px] font-mono text-slate-500 uppercase">Incorrect</span><div className="text-2xl font-mono font-black text-rose-400">{total - correct}</div></div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4"><span className="text-[10px] font-mono text-slate-500 uppercase">Live-Gemini</span><div className="text-2xl font-mono font-black text-sky-300">{geminiCalls}/{total}</div></div>
        </div>
      )}
      {total > 0 && (
        <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#cdd9e8] text-slate-800">
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase">Sample Slide</th>
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase">Expected</th>
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase">AI Predicted</th>
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase">Conf</th>
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase">Source</th>
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase text-right">Result</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.key} className="even:bg-[#eef3f9] odd:bg-white">
                  <td className="border border-slate-300 px-3 py-2 text-slate-800 font-semibold">{r.label}</td>
                  <td className="border border-slate-300 px-3 py-2 text-slate-600">{r.expected}</td>
                  <td className="border border-slate-300 px-3 py-2 text-slate-800 font-semibold">{r.predicted}</td>
                  <td className="border border-slate-300 px-3 py-2 font-mono text-slate-600">{(r.confidence * 100).toFixed(0)}%</td>
                  <td className="border border-slate-300 px-3 py-2 font-mono text-[10px] text-slate-500">{r.source}</td>
                  <td className="border border-slate-300 px-3 py-2 text-right">
                    {r.pass
                      ? <span className="text-emerald-600 font-bold inline-flex items-center"><CheckCircle2 className="h-3.5 w-3.5 mr-1" />PASS</span>
                      : <span className="text-rose-600 font-bold inline-flex items-center"><XCircle className="h-3.5 w-3.5 mr-1" />FAIL</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total === 0 && !running && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-500 text-xs">
          <Activity className="h-8 w-8 mx-auto mb-2 text-slate-700" />
          <p>Click <strong className="text-slate-300">Run Accuracy Test</strong> to score the live AI against the known sample slides.</p>
          <p className="text-[10px] text-slate-600 mt-1">Live Gemini requires the Node server (localhost or a Node host). On static hosting it uses the on-device engine.</p>
        </div>
      )}
    </div>
  );
}
