/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  History, Search, Eye, Printer, FileSpreadsheet, FileJson, FileText, X,
  Microscope, Zap, HeartPulse, ShieldCheck, ClipboardList, CheckCircle2
} from 'lucide-react';
import { DiagnosticRecord, LabFacility, ChiefTechnician } from '../types';
import PrintReportDossier from './PrintReportDossier';
import {
  generateSurveillanceCsv,
  generateDatabaseBackupPackage,
  triggerFileDownload
} from '../lib/exportUtils';
import { downloadResultPdf } from '../lib/pdfUtils';

interface ResultHistoryProps {
  records: DiagnosticRecord[];
  activeFacility?: LabFacility;
  technician?: ChiefTechnician | null;
}

const formatDateTime = (iso: string) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export default function ResultHistory({ records, activeFacility, technician }: ResultHistoryProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState('ALL');
  const [facilityFilter, setFacilityFilter] = useState('ALL');
  const [viewRecord, setViewRecord] = useState<DiagnosticRecord | null>(null);
  const [printRecord, setPrintRecord] = useState<DiagnosticRecord | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const availableFacilities = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      const code = r.facility?.code || r.deviceId;
      if (code) set.add(code);
    });
    if (activeFacility?.code) set.add(activeFacility.code);
    return Array.from(set);
  }, [records, activeFacility?.code]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records.filter((r) => {
      const code = r.facility?.code || r.deviceId || '';
      const facilityName = r.facility?.name || r.patient.clinicId || '';
      const matchesSearch = !q || (
        r.id.toLowerCase().includes(q) ||
        r.patient.name.toLowerCase().includes(q) ||
        (r.patient.ninOrHospitalNo || '').toLowerCase().includes(q) ||
        facilityName.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q)
      );
      const matchesSpecies =
        speciesFilter === 'ALL' ||
        (speciesFilter === 'POSITIVE' && r.result.parasiteDetected) ||
        (speciesFilter === 'NEGATIVE' && !r.result.parasiteDetected) ||
        r.result.species.toLowerCase().includes(speciesFilter.toLowerCase());
      const matchesFacility =
        facilityFilter === 'ALL' ||
        code.toUpperCase() === facilityFilter.toUpperCase();
      return matchesSearch && matchesSpecies && matchesFacility;
    });
  }, [records, searchTerm, speciesFilter, facilityFilter]);

  const stats = useMemo(() => {
    const positive = records.filter((r) => r.result.parasiteDetected).length;
    const severe = records.filter((r) =>
      r.result.species === 'Plasmodium falciparum' &&
      (r.result.density >= 10000 || (r.hbResult && r.hbResult.hbValue < 7.0))
    ).length;
    return {
      total: records.length,
      positive,
      negative: records.length - positive,
      severe
    };
  }, [records]);

  const downloadRecord = (rec: DiagnosticRecord, format: 'csv' | 'json') => {
    const fac = rec.facility || activeFacility;
    const dateStr = new Date().toISOString().slice(0, 10);
    if (format === 'csv') {
      const csv = generateSurveillanceCsv([rec], fac);
      triggerFileDownload(csv, `AIMalScan_Result_${rec.id}_${dateStr}.csv`, 'text/csv;charset=utf-8;');
    } else {
      const pkg = generateDatabaseBackupPackage([rec], fac, technician ?? undefined);
      triggerFileDownload(JSON.stringify(pkg, null, 2), `AIMalScan_Result_${rec.id}_${dateStr}.json`, 'application/json');
    }
    flash(`Downloaded ${format.toUpperCase()} for ${rec.id}`);
  };

  const downloadAll = (format: 'csv' | 'json') => {
    const facCode = activeFacility?.code || 'AIMALSCAN';
    const dateStr = new Date().toISOString().slice(0, 10);
    if (format === 'csv') {
      const csv = generateSurveillanceCsv(filtered, activeFacility);
      triggerFileDownload(csv, `AIMalScan_ResultHistory_${facCode}_${dateStr}_${filtered.length}.csv`, 'text/csv;charset=utf-8;');
    } else {
      const pkg = generateDatabaseBackupPackage(filtered, activeFacility, technician ?? undefined);
      triggerFileDownload(JSON.stringify(pkg, null, 2), `AIMalScan_ResultHistory_${facCode}_${dateStr}_${filtered.length}.json`, 'application/json');
    }
    flash(`Exported ${filtered.length} result(s) as ${format.toUpperCase()}`);
  };

  const downloadRecordPdf = (rec: DiagnosticRecord) => {
    downloadResultPdf([rec], { facility: rec.facility || activeFacility, technician: rec.technician || technician });
    flash(`Downloaded PDF for ${rec.id}`);
  };

  const downloadAllPdf = () => {
    const facCode = activeFacility?.code || 'AIMALSCAN';
    const dateStr = new Date().toISOString().slice(0, 10);
    downloadResultPdf(filtered, { facility: activeFacility, technician, filename: `AIMalScan_ResultHistory_${facCode}_${dateStr}.pdf` });
    flash(`Exported ${filtered.length} result(s) as PDF`);
  };

  return (
    <div id="result-history-container" className="space-y-6 animate-fade-in">
{/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex items-center space-x-3.5">
          <div className="h-12 w-12 rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
            <History className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white uppercase tracking-tight">Result History Registry</h2>
            <p className="text-xs text-slate-400">View, download and reprint all previously performed &amp; authorized diagnostic tests</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center space-x-2 text-xs font-mono bg-slate-950 px-3 py-2 rounded-xl border border-slate-800">
            <span className="text-slate-500">ARCHIVED:</span>
            <span className="text-blue-400 font-bold">{records.length} CASES</span>
          </div>
          <button
            id="history-export-csv-btn"
            onClick={() => downloadAll('csv')}
            className="px-3 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-[10px] font-mono font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
          <button
            id="history-export-json-btn"
            onClick={() => downloadAll('json')}
            className="px-3 py-2 bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 border border-teal-500/30 rounded-lg text-[10px] font-mono font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
          >
            <FileJson className="h-4 w-4" />
            <span>Export JSON</span>
          </button>
          <button
            id="history-export-pdf-btn"
            onClick={downloadAllPdf}
            className="px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-lg text-[10px] font-mono font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
          >
            <FileText className="h-4 w-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <span className="text-[10px] font-mono text-slate-500 uppercase">Total Tests</span>
          <div className="text-2xl font-mono font-black text-white">{stats.total}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <span className="text-[10px] font-mono text-slate-500 uppercase">Positive</span>
          <div className="text-2xl font-mono font-black text-rose-400">{stats.positive}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <span className="text-[10px] font-mono text-slate-500 uppercase">Negative</span>
          <div className="text-2xl font-mono font-black text-emerald-400">{stats.negative}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <span className="text-[10px] font-mono text-slate-500 uppercase">Severe</span>
          <div className="text-2xl font-mono font-black text-amber-400">{stats.severe}</div>
        </div>
      </div>

{/* Filters & Ledger */}
      <div className="bg-white border border-slate-300 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Performed &amp; Authorized Test History</h3>
            <p className="text-[11px] text-slate-500">{filtered.length} of {records.length} result(s)</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search patient, Case ID, lab..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500"
              />
            </div>

            <select
              value={facilityFilter}
              onChange={(e) => setFacilityFilter(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none font-mono"
            >
              <option value="ALL">All Labs</option>
              {availableFacilities.map((code) => (
                <option key={code} value={code}>{code}</option>
              ))}
            </select>

            <select
              value={speciesFilter}
              onChange={(e) => setSpeciesFilter(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none"
            >
              <option value="ALL">All Results</option>
              <option value="POSITIVE">Positive Only</option>
              <option value="NEGATIVE">Negative Only</option>
              <option value="falciparum">P. falciparum</option>
              <option value="vivax">P. vivax</option>
              <option value="malariae">P. malariae</option>
            </select>
          </div>
        </div>

        {feedback && (
          <div className="px-5 py-2.5 bg-blue-50 border-b border-blue-200 text-blue-700 text-xs flex items-center space-x-2 animate-fade-in font-mono">
            <CheckCircle2 className="h-3.5 w-3.5 text-blue-500 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

<div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#cdd9e8] text-slate-800">
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase tracking-wide">Case ID / Date</th>
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase tracking-wide">Lab Node</th>
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase tracking-wide">Patient</th>
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase tracking-wide">Result</th>
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase tracking-wide">Severity</th>
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase tracking-wide">Signed By</th>
                <th className="border border-slate-300 px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="border border-slate-300 p-10 text-center text-slate-500">
                    <div className="flex flex-col items-center space-y-2">
                      <ClipboardList className="h-8 w-8 text-slate-300" />
                      <p className="text-xs text-slate-600">No test results have been recorded yet.</p>
                      <p className="text-[10px] text-slate-400">Run a scan on the 4-in-1 Hybrid Stage and authorize a case to save it here.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((rec) => {
                  const code = rec.facility?.code || rec.deviceId || '—';
                  const pos = rec.result.parasiteDetected;
                  const severe = rec.severityGrade.includes('Severe') || rec.severityGrade.includes('Emergency');
                  return (
                    <tr key={rec.id} className="even:bg-[#eef3f9] odd:bg-white hover:bg-[#dbe6f4] transition-colors">
                      <td className="border border-slate-300 px-3 py-2 align-top">
                        <div className="font-bold text-slate-900">{rec.id}</div>
                        <div className="text-[10px] text-slate-500">{formatDateTime(rec.timestamp)}</div>
                      </td>
                      <td className="border border-slate-300 px-3 py-2 align-top">
                        <div className="inline-flex items-center bg-blue-100 border border-blue-200 px-2 py-0.5 rounded text-[11px] font-bold text-blue-700">
                          {code}
                        </div>
                        <div className="text-[9px] text-slate-500 truncate max-w-[130px] mt-0.5">
                          {rec.facility?.name || rec.patient.clinicId || 'Diagnostic Lab'}
                        </div>
                      </td>
                      <td className="border border-slate-300 px-3 py-2 align-top">
                        <div className="font-bold text-slate-800">{rec.patient.name}</div>
                        <div className="text-[10px] text-slate-500">{rec.patient.age}y • {rec.patient.gender}</div>
                      </td>
                      <td className="border border-slate-300 px-3 py-2 align-top">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${pos ? 'bg-rose-100 text-rose-700 border-rose-200' : 'bg-emerald-100 text-emerald-700 border-emerald-200'}`}>
                          {pos ? rec.result.species.replace('Plasmodium ', 'P. ') : 'Negative'}
                        </span>
                        {pos && <div className="text-[10px] text-slate-600 mt-0.5">{rec.result.density.toLocaleString()} /µL</div>}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 align-top">
                        <span className={`text-[10px] px-2 py-0.5 rounded border ${severe ? 'bg-rose-100 text-rose-700 border-rose-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                          {rec.severityGrade}
                        </span>
                      </td>
                      <td className="border border-slate-300 px-3 py-2 align-top">
                        <div className="text-slate-700 text-[11px]">{rec.technician?.name || technician?.name || '—'}</div>
                        <div className="text-[9px] text-slate-400">{rec.technician?.licenseNumber || ''}</div>
                      </td>
                      <td className="border border-slate-300 px-3 py-2 align-top text-right whitespace-nowrap space-x-1">
                        <button onClick={() => setViewRecord(rec)} className="px-1.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-blue-600 rounded text-[10px] font-bold cursor-pointer" title="View full result">
                          <Eye className="h-3.5 w-3.5 inline" />
                        </button>
                        <button onClick={() => downloadRecord(rec, 'csv')} className="px-1.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-emerald-600 rounded text-[10px] font-bold cursor-pointer" title="Download CSV">
                          <FileSpreadsheet className="h-3.5 w-3.5 inline" />
                        </button>
                        <button onClick={() => downloadRecord(rec, 'json')} className="px-1.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-teal-600 rounded text-[10px] font-bold cursor-pointer" title="Download JSON">
                          <FileJson className="h-3.5 w-3.5 inline" />
                        </button>
                        <button onClick={() => downloadRecordPdf(rec)} className="px-1.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-rose-600 rounded text-[10px] font-bold cursor-pointer" title="Download PDF">
                          <FileText className="h-3.5 w-3.5 inline" />
                        </button>
                        <button onClick={() => setPrintRecord(rec)} className="px-1.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-amber-600 rounded text-[10px] font-bold cursor-pointer" title="Reprint A4 dossier">
                          <Printer className="h-3.5 w-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    {/* View Detail Modal */}
      {viewRecord && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/90 backdrop-blur-md p-4 flex items-start justify-center">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl my-6 shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-slate-800">
              <div>
                <span className="text-[10px] font-mono uppercase text-blue-400">Result Detail</span>
                <h3 className="text-sm font-bold text-white">{viewRecord.id}</h3>
              </div>
              <button onClick={() => setViewRecord(null)} className="p-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-400 hover:text-white cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-mono">Patient</span>
                  <div className="font-bold text-white">{viewRecord.patient.name}</div>
                  <div className="text-[10px] text-slate-400">{viewRecord.patient.age}y • {viewRecord.patient.gender} • {viewRecord.patient.weight}kg</div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-mono">Lab Facility</span>
                  <div className="font-bold text-white truncate">{viewRecord.facility?.name || 'Diagnostic Lab'}</div>
                  <div className="text-[10px] text-blue-300 font-mono">{viewRecord.facility?.code || viewRecord.deviceId}</div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-mono">Date / Time</span>
                  <div className="font-bold text-white">{formatDateTime(viewRecord.timestamp)}</div>
                  <div className="text-[10px] text-slate-400">{viewRecord.synced ? 'Synced to surveillance' : 'Local record'}</div>
                </div>
              </div>
<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="border border-slate-800 rounded-xl p-3.5 space-y-1.5 bg-slate-950/50">
                  <div className="flex items-center space-x-1.5 text-teal-400 text-xs font-bold"><Microscope className="h-4 w-4" /><span>AI Microscopy</span></div>
                  <div className="text-sm font-black text-white">{viewRecord.result.species}</div>
                  <div className="text-[11px] text-slate-400">Density: <span className="font-mono text-teal-300">{viewRecord.result.density > 0 ? viewRecord.result.density.toLocaleString() + ' /µL' : 'None'}</span> • Conf: {(viewRecord.result.confidenceScore * 100).toFixed(0)}%</div>
                </div>
                <div className="border border-slate-800 rounded-xl p-3.5 space-y-1.5 bg-slate-950/50">
                  <div className="flex items-center space-x-1.5 text-amber-400 text-xs font-bold"><Zap className="h-4 w-4" /><span>RDT Reader</span></div>
                  <div className="text-sm font-bold text-white">{viewRecord.rdtResult?.interpretation || 'Not performed'}</div>
                  <div className="text-[11px] text-slate-400">{viewRecord.rdtResult?.concordanceStatus || '—'}</div>
                </div>
                <div className="border border-slate-800 rounded-xl p-3.5 space-y-1.5 bg-slate-950/50">
                  <div className="flex items-center space-x-1.5 text-rose-400 text-xs font-bold"><HeartPulse className="h-4 w-4" /><span>Hb / Anemia</span></div>
                  <div className="text-sm font-bold text-white">{viewRecord.hbResult?.hbValue ?? '—'} g/dL</div>
                  <div className="text-[11px] text-slate-400">{viewRecord.hbResult?.anemiaSeverity || 'Not evaluated'}</div>
                </div>
                <div className="border border-slate-800 rounded-xl p-3.5 space-y-1.5 bg-slate-950/50">
                  <div className="flex items-center space-x-1.5 text-indigo-400 text-xs font-bold"><ShieldCheck className="h-4 w-4" /><span>G6PD Safety</span></div>
                  <div className="text-sm font-bold text-white">{viewRecord.g6pdResult?.status || 'Not tested'}</div>
                  <div className="text-[11px] text-slate-400">{viewRecord.g6pdResult?.primaquineSafe ? 'Primaquine Safe' : viewRecord.g6pdResult?.primaquineSafe === false ? 'Contraindicated' : '—'}</div>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="text-[10px] font-mono uppercase text-slate-500">Treatment Regimen</div>
                <div className="text-sm font-semibold text-teal-300">{viewRecord.treatmentRegimen || 'Standard supportive care'}</div>
                <div className="text-[10px] font-mono uppercase text-slate-500 pt-1">Clinical Notes</div>
                <div className="text-xs text-slate-300 leading-relaxed">{viewRecord.notes || viewRecord.result.clinicalNotes}</div>
              </div>

              <div className="flex items-center justify-between text-xs border-t border-slate-800 pt-3">
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5">
                  <CheckCircle2 className={`h-4 w-4 ${viewRecord.workerConfirmed ? 'text-emerald-400' : 'text-rose-400'}`} />
                  <span>{viewRecord.workerConfirmed ? 'Authorized & signed off' : 'Flagged for expert review'}</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  By: <span className="text-slate-200 font-bold">{viewRecord.technician?.name || technician?.name || '—'}</span>
                </div>
              </div>
            </div>
<div className="flex flex-wrap items-center justify-end gap-2 p-5 border-t border-slate-800">
              <button onClick={() => downloadRecord(viewRecord, 'csv')} className="px-3 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-[10px] font-mono font-bold flex items-center space-x-1.5 cursor-pointer">
                <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
              </button>
              <button onClick={() => downloadRecord(viewRecord, 'json')} className="px-3 py-2 bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 border border-teal-500/30 rounded-lg text-[10px] font-mono font-bold flex items-center space-x-1.5 cursor-pointer">
                <FileJson className="h-3.5 w-3.5" /> JSON
              </button>
              <button onClick={() => downloadRecordPdf(viewRecord)} className="px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-lg text-[10px] font-mono font-bold flex items-center space-x-1.5 cursor-pointer">
                <FileText className="h-3.5 w-3.5" /> PDF
              </button>
              <button onClick={() => { setPrintRecord(viewRecord); setViewRecord(null); }} className="px-3 py-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-lg text-[10px] font-mono font-bold flex items-center space-x-1.5 cursor-pointer">
                <Printer className="h-3.5 w-3.5" /> Print A4
              </button>
              <button onClick={() => setViewRecord(null)} className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[10px] font-mono font-bold cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
{/* Reprint modal */}
      {printRecord && (
        <PrintReportDossier
          record={printRecord}
          facility={printRecord.facility || activeFacility}
          technician={printRecord.technician ?? technician ?? undefined}
          onClose={() => setPrintRecord(null)}
        />
      )}
    </div>
  );
}