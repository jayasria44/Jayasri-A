import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Download,
  FileText,
  MessageSquare,
  Send,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import type { AnalyzedDocument } from '../types/legalmate';

const SAMPLE_RENTAL_TEXT = `RESIDENTIAL RENTAL AGREEMENT (11 MONTHS)

This Residential Rental Agreement is made on this 1st day of July, 2026 between Mr. Arvind Menon (hereinafter referred to as the "Landlord") and Ms. Priya Nair (hereinafter referred to as the "Tenant").

Clause 1. Premises and Term
The Landlord agrees to let out Flat No. 402, Indiranagar Residency, Bengaluru for a fixed term of eleven (11) months commencing on July 1, 2026 and ending on May 31, 2027.

Clause 2. Monthly Rent and Escalation
The Tenant shall pay a monthly rent of Rs. 32,000/- on or before the 5th day of every calendar month. Upon any renewal after 11 months, the rent shall escalate by 8% unless otherwise agreed in writing.

Clause 3. Security Deposit
The Tenant has paid an interest-free refundable security deposit of Rs. 1,50,000/-. The Landlord shall refund the deposit within 30 days of handing over vacant possession, after deducting unpaid utility bills or damages beyond normal wear and tear.

Clause 4. Lock-in Period and Notice
Both parties agree to a minimum lock-in period of 4 months. After the lock-in period, either party may terminate this Agreement by giving two (2) months' written notice.

Clause 5. Maintenance and Repairs
The Tenant shall bear the cost of day-to-day minor repairs such as replacing fused bulbs, leaking taps, and routine appliance servicing up to Rs. 2,000 per incident. Major structural repairs, waterproofing, and concealed plumbing or electrical faults shall be carried out solely by the Landlord within 7 days of written notice.

Clause 6. Subletting and Inspection
The Tenant shall not sublet or assign the premises without prior written consent from the Landlord. The Landlord may inspect the premises once per quarter with at least 24 hours' prior notice.
`;

type AnalysisTab = 'overview' | 'risks' | 'timeline' | 'text';

export function DocumentsPage() {
  const { user, apiFetch, notify } = useAuth();
  const { query } = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [jurisdiction, setJurisdiction] = useState('India');
  const [uploading, setUploading] = useState(false);
  const [progressStage, setProgressStage] = useState('');

  const [activeDoc, setActiveDoc] = useState<AnalyzedDocument | null>(null);
  const [docToken, setDocToken] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AnalysisTab>('overview');
  const [selectedPageNum, setSelectedPageNum] = useState(1);

  const [savedDocs, setSavedDocs] = useState<
    Array<{
      documentId: string;
      filename: string;
      fileType: string;
      pageCount: number;
      documentType: string;
      uploadedAt: string;
    }>
  >([]);

  const [docQuestion, setDocQuestion] = useState('');
  const [askingDoc, setAskingDoc] = useState(false);

  const loadUserDocuments = async () => {
    if (!user) return;
    try {
      const res = await apiFetch('/api/documents');
      const data = await res.json();
      if (res.ok) setSavedDocs(data.documents || []);
    } catch {
      // Ignore background list error
    }
  };

  useEffect(() => {
    if (user) {
      loadUserDocuments();
    } else {
      setSavedDocs([]);
    }
  }, [user]);

  useEffect(() => {
    const idParam = query.get('id');
    if (idParam && user) {
      loadDocumentById(idParam);
    }
  }, [query, user]);

  const loadDocumentById = async (documentId: string, tokenOverride?: string) => {
    try {
      const headers: Record<string, string> = {};
      if (tokenOverride) headers['X-Document-Token'] = tokenOverride;
      const res = await apiFetch(`/api/documents/${documentId}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load document');
      setActiveDoc(data.document);
      setSelectedPageNum(1);
      setActiveTab('overview');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to open document.', 'error');
    }
  };

  const analyzeFile = async (fileToUpload: File) => {
    const allowed = ['.pdf', '.docx', '.txt'];
    const lowerName = fileToUpload.name.toLowerCase();
    if (!allowed.some((ext) => lowerName.endsWith(ext))) {
      notify('Please upload a PDF, DOCX, or TXT file.', 'error');
      return;
    }
    if (fileToUpload.size > 10 * 1024 * 1024) {
      notify('File exceeds the 10 MB limit.', 'error');
      return;
    }

    setSelectedFile(fileToUpload);
    setUploading(true);
    setProgressStage('Extracting text & page structure...');

    const stageTimer1 = window.setTimeout(
      () => setProgressStage('Identifying clauses, terms & deadlines...'),
      1400
    );
    const stageTimer2 = window.setTimeout(
      () => setProgressStage('Preparing plain-language report...'),
      3200
    );

    try {
      const formData = new FormData();
      formData.append('file', fileToUpload);
      formData.append('jurisdiction', jurisdiction);

      const res = await apiFetch('/api/documents/analyze', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Document analysis failed.');
      }

      setActiveDoc(data.document);
      setDocToken(data.docToken || null);
      setSelectedPageNum(1);
      setActiveTab('overview');
      notify('Document analysis complete.', 'success');
      if (user) loadUserDocuments();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to analyze document.', 'error');
    } finally {
      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);
      setUploading(false);
      setProgressStage('');
    }
  };

  const handleSampleLease = () => {
    const sampleBlob = new Blob([SAMPLE_RENTAL_TEXT], { type: 'text/plain' });
    const sampleFile = new File([sampleBlob], 'sample_rental_agreement.txt', {
      type: 'text/plain',
    });
    analyzeFile(sampleFile);
  };

  const handleAskDocument = async (questionInput: string) => {
    const trimmed = questionInput.trim();
    if (!trimmed || !activeDoc || askingDoc) return;

    setAskingDoc(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (docToken) headers['X-Document-Token'] = docToken;

      const res = await apiFetch(`/api/documents/${activeDoc.documentId}/ask`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ question: trimmed, jurisdiction }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not answer document question.');

      setActiveDoc((prev) =>
        prev ? { ...prev, chatHistory: data.chatHistory || [] } : null
      );
      setDocQuestion('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Document Q&A failed.', 'error');
    } finally {
      setAskingDoc(false);
    }
  };

  const downloadReport = () => {
    if (!activeDoc) return;
    const { analysis } = activeDoc;
    const lines: string[] = [
      `LEGALMATE DOCUMENT ANALYSIS REPORT`,
      `File: ${activeDoc.filename} (${activeDoc.pageCount} page(s))`,
      `Document Type: ${analysis.documentType}`,
      `Generated: ${new Date().toLocaleString()}`,
      `------------------------------------------------------------`,
      ``,
      `1. PLAIN-LANGUAGE SUMMARY`,
      analysis.plainLanguageSummary,
      ``,
      `2. IMPORTANT CLAUSES`,
      ...analysis.importantClauses.map(
        (c) => `- ${c.clauseTitle} (${c.pageReference}): ${c.simpleExplanation}\n  Excerpt: "${c.originalExcerpt}"`
      ),
      ``,
      `3. LEGAL TERMS EXPLAINED`,
      ...analysis.legalTermsExplained.map(
        (t) => `- ${t.term} (${t.pageReference}): ${t.plainMeaning}`
      ),
      ``,
      `4. ITEMS NEEDING ATTENTION / UNCLEAR TERMS`,
      ...analysis.potentialRisksOrUnclearTerms.map(
        (r) =>
          `- [${r.attentionLevel}] ${r.title} (${r.pageReference}): ${r.description}\n  Question for Lawyer: ${r.suggestedQuestionForLawyer}`
      ),
      ``,
      `5. DATES, OBLIGATIONS & DEADLINES`,
      ...analysis.datesObligationsDeadlines.map(
        (d) => `- [${d.category}] ${d.item} (${d.responsibleParty}) — ${d.timelineOrDetail} (${d.pageReference})`
      ),
      ``,
      `DISCLAIMER`,
      analysis.disclaimer,
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeDoc.filename.replace(/\.[^.]+$/, '')}_legalmate_report.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('Analysis report downloaded.', 'success');
  };

  return (
    <div className="page-enter mx-auto max-w-[1280px] px-4 sm:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2DFDA]">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#6E6B66]">Document Analyzer · PDF, DOCX &amp; TXT</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#22211F]">
            Understand Any Contract Before You Sign
          </h1>
          <p className="text-sm sm:text-base text-[#6E6B66]">
            Upload legal agreements to extract text, simplify clauses, inspect deadlines and potential risks with page references, and ask document-specific questions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs text-[#6E6B66] flex items-center gap-2">
            <span>Jurisdiction:</span>
            <select
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              className="rounded-lg border border-[#E2DFDA] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#22211F] focus:outline-none focus:border-[#3F3D3A]"
            >
              <option value="India">India</option>
              <option value="United States">United States</option>
              <option value="United Kingdom">United Kingdom</option>
              <option value="European Union">European Union</option>
              <option value="Singapore">Singapore</option>
            </select>
          </label>
        </div>
      </div>

      {/* Upload Zone + Saved Docs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={savedDocs.length > 0 ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const f = e.dataTransfer.files?.[0];
              if (f) analyzeFile(f);
            }}
            className={`rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors ${
              dragActive
                ? 'border-[#3F3D3A] bg-[#ECEAE6]'
                : 'border-[#E2DFDA] bg-[#FFFFFF]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) analyzeFile(f);
                e.target.value = '';
              }}
            />

            {uploading ? (
              <div className="max-w-md mx-auto space-y-4 py-2">
                <div className="w-10 h-10 rounded-full border-2 border-[#B8B3AC] border-t-[#22211F] animate-spin mx-auto" />
                <div className="space-y-1">
                  <p className="font-display text-lg font-medium text-[#22211F]">
                    Analyzing {selectedFile?.name}
                  </p>
                  <p className="text-xs text-[#6E6B66]">{progressStage}</p>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#ECEAE6] overflow-hidden">
                  <div className="h-full w-2/3 bg-[#3F3D3A] rounded-full animate-pulse" />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-xl bg-[#F9F8F6] border border-[#E2DFDA] flex items-center justify-center mx-auto">
                  <Upload className="w-5 h-5 text-[#3F3D3A]" />
                </div>
                <div className="space-y-1">
                  <p className="font-display text-xl font-medium text-[#22211F]">
                    Drag and drop your legal document here
                  </p>
                  <p className="text-xs text-[#6E6B66]">
                    Supports PDF, DOCX, and TXT files up to 10 MB
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-5 py-2.5 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] transition-colors cursor-pointer"
                  >
                    Choose File
                  </button>
                  <button
                    type="button"
                    onClick={handleSampleLease}
                    className="px-5 py-2.5 rounded-lg border border-[#E2DFDA] bg-[#F9F8F6] text-sm font-medium text-[#22211F] hover:bg-[#ECEAE6] transition-colors cursor-pointer"
                  >
                    Try Sample Rental Agreement
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {savedDocs.length > 0 && (
          <div className="lg:col-span-4 rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#22211F]">
              Your Recent Documents
            </h2>
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {savedDocs.map((doc) => (
                <button
                  key={doc.documentId}
                  type="button"
                  onClick={() => loadDocumentById(doc.documentId)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    activeDoc?.documentId === doc.documentId
                      ? 'border-[#3F3D3A] bg-[#F9F8F6]'
                      : 'border-[#E2DFDA] bg-[#FFFFFF] hover:bg-[#F9F8F6]'
                  }`}
                >
                  <p className="text-xs font-medium text-[#22211F] truncate">{doc.filename}</p>
                  <p className="text-[11px] text-[#6E6B66] mt-0.5 tabular-nums">
                    {doc.documentType} · {doc.pageCount} page(s)
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Analysis Results + Document-Specific Chatbot */}
      {activeDoc && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 7 cols: Structured Analysis */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-6 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E2DFDA]">
                <div className="space-y-1">
                  <p className="text-xs text-[#6E6B66] tabular-nums">
                    {activeDoc.analysis.documentType} · {activeDoc.fileType.toUpperCase()} ·{' '}
                    {activeDoc.pageCount} page(s)
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-[#22211F]">
                    {activeDoc.filename}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={downloadReport}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E2DFDA] bg-[#F9F8F6] text-xs font-medium text-[#22211F] hover:bg-[#ECEAE6] transition-colors shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#3F3D3A]" />
                  Download Report
                </button>
              </div>

              {/* Segmented Tab Controls */}
              <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#F9F8F6] border border-[#E2DFDA]">
                {(
                  [
                    { id: 'overview', label: 'Summary & Clauses' },
                    { id: 'risks', label: 'Risks & Terms' },
                    { id: 'timeline', label: 'Dates & Obligations' },
                    { id: 'text', label: 'Extracted Preview' },
                  ] as Array<{ id: AnalysisTab; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'bg-[#FFFFFF] text-[#22211F] shadow-xs'
                        : 'text-[#6E6B66] hover:text-[#22211F]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab 1: Overview & Clauses */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-semibold text-[#22211F]">
                      Plain-Language Summary
                    </h3>
                    <p className="text-sm text-[#22211F] leading-relaxed">
                      {activeDoc.analysis.plainLanguageSummary}
                    </p>
                    <p className="text-xs text-[#6E6B66]">
                      Jurisdiction Note: {activeDoc.analysis.jurisdictionNote}
                    </p>
                  </div>

                  <div className="space-y-3 pt-4 border-t border-[#E2DFDA]">
                    <h3 className="font-display text-lg font-semibold text-[#22211F]">
                      Important Clauses Explained
                    </h3>
                    <div className="divide-y divide-[#E2DFDA]">
                      {activeDoc.analysis.importantClauses.map((clause, idx) => (
                        <div key={idx} className="py-4 first:pt-1 last:pb-1 space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <h4 className="text-sm font-semibold text-[#22211F]">
                              {clause.clauseTitle}
                            </h4>
                            <span className="font-mono text-xs text-[#6E6B66] tabular-nums shrink-0">
                              {clause.pageReference}
                            </span>
                          </div>
                          <p className="text-sm text-[#22211F] leading-relaxed">
                            {clause.simpleExplanation}
                          </p>
                          <p className="text-xs text-[#6E6B66] italic bg-[#F9F8F6] p-3 rounded-lg">
                            &ldquo;{clause.originalExcerpt}&rdquo;
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Risks & Terminology */}
              {activeTab === 'risks' && (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <h3 className="font-display text-lg font-semibold text-[#22211F]">
                      Potential Risks or Unclear Terms
                    </h3>
                    {activeDoc.analysis.potentialRisksOrUnclearTerms.length === 0 ? (
                      <p className="text-sm text-[#6E6B66]">
                        No unusual risks flagged in the automated pass. Review specific clauses carefully or ask questions in the Document Assistant.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {activeDoc.analysis.potentialRisksOrUnclearTerms.map((risk, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl bg-[#F9F8F6] border border-[#E2DFDA] p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-[#3F3D3A] shrink-0" />
                                <span className="text-sm font-semibold text-[#22211F]">
                                  {risk.title}
                                </span>
                              </div>
                              <span className="text-xs text-[#6E6B66] tabular-nums shrink-0">
                                {risk.attentionLevel} · {risk.pageReference}
                              </span>
                            </div>
                            <p className="text-sm text-[#22211F] leading-relaxed">
                              {risk.description}
                            </p>
                            <p className="text-xs text-[#6E6B66]">
                              Suggested Question for Counsel: {risk.suggestedQuestionForLawyer}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 pt-4 border-t border-[#E2DFDA]">
                    <h3 className="font-display text-lg font-semibold text-[#22211F]">
                      Legal Terminology Simplified
                    </h3>
                    <div className="divide-y divide-[#E2DFDA]">
                      {activeDoc.analysis.legalTermsExplained.map((term, idx) => (
                        <div key={idx} className="py-3 flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[#22211F]">{term.term}</span>
                            <span className="font-mono text-xs text-[#6E6B66] tabular-nums">
                              {term.pageReference}
                            </span>
                          </div>
                          <p className="text-sm text-[#6E6B66]">{term.plainMeaning}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 3: Dates, Obligations & Deadlines */}
              {activeTab === 'timeline' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-[#22211F]">
                    <CalendarClock className="w-4 h-4 text-[#3F3D3A]" />
                    <h3 className="font-display text-lg font-semibold">
                      Dates, Obligations &amp; Deadlines
                    </h3>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E2DFDA] text-xs text-[#6E6B66]">
                          <th className="py-2.5 pr-4 font-medium">Item</th>
                          <th className="py-2.5 px-3 font-medium">Type</th>
                          <th className="py-2.5 px-3 font-medium">Party</th>
                          <th className="py-2.5 px-3 font-medium">Timeline / Detail</th>
                          <th className="py-2.5 pl-3 font-medium text-right">Ref</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2DFDA] text-sm">
                        {activeDoc.analysis.datesObligationsDeadlines.map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-3 pr-4 font-medium text-[#22211F]">{row.item}</td>
                            <td className="py-3 px-3 text-xs text-[#6E6B66]">{row.category}</td>
                            <td className="py-3 px-3 text-xs text-[#22211F]">
                              {row.responsibleParty}
                            </td>
                            <td className="py-3 px-3 text-xs text-[#6E6B66]">
                              {row.timelineOrDetail}
                            </td>
                            <td className="py-3 pl-3 text-xs font-mono text-[#6E6B66] text-right tabular-nums whitespace-nowrap">
                              {row.pageReference}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Tab 4: Extracted Text Preview */}
              {activeTab === 'text' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#3F3D3A]" />
                      <h3 className="font-display text-lg font-semibold text-[#22211F]">
                        Extracted Page Text
                      </h3>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeDoc.pages.map((p) => (
                        <button
                          key={p.pageNumber}
                          type="button"
                          onClick={() => setSelectedPageNum(p.pageNumber)}
                          className={`px-2.5 py-1 rounded text-xs font-mono tabular-nums cursor-pointer ${
                            selectedPageNum === p.pageNumber
                              ? 'bg-[#22211F] text-[#FFFFFF]'
                              : 'bg-[#F9F8F6] border border-[#E2DFDA] text-[#6E6B66]'
                          }`}
                        >
                          Page {p.pageNumber}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F9F8F6] border border-[#E2DFDA] p-5 max-h-[420px] overflow-y-auto">
                    <p className="text-xs font-mono text-[#6E6B66] mb-2 tabular-nums">
                      Page {selectedPageNum} of {activeDoc.pageCount}
                    </p>
                    <pre className="whitespace-pre-wrap font-sans text-sm text-[#22211F] leading-relaxed">
                      {activeDoc.pages.find((p) => p.pageNumber === selectedPageNum)?.text || ''}
                    </pre>
                  </div>
                </div>
              )}

              {/* Disclaimer */}
              <div className="pt-4 border-t border-[#E2DFDA] text-xs text-[#6E6B66] leading-relaxed">
                <strong className="text-[#22211F]">Validity Notice:</strong>{' '}
                {activeDoc.analysis.disclaimer}
              </div>
            </div>
          </div>

          {/* Right 5 cols: Document-Specific RAG Chatbot */}
          <div className="lg:col-span-5 rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] flex flex-col h-[640px] sticky top-24 overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2DFDA] bg-[#F9F8F6]">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#3F3D3A]" />
                <h3 className="font-display text-lg font-semibold text-[#22211F]">
                  Ask About This Document
                </h3>
              </div>
              <p className="text-xs text-[#6E6B66] mt-0.5 truncate">
                Answers grounded in {activeDoc.filename} with page citations
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {activeDoc.chatHistory.length === 0 ? (
                <div className="space-y-4">
                  <p className="text-sm text-[#6E6B66] leading-relaxed">
                    Ask a question about any clause, obligation, penalty, or term inside your uploaded file. LegalMate retrieves the matching document pages and separates what your contract says from general legal context.
                  </p>
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#6E6B66]">Example questions</p>
                    {[
                      'Explain clause 5 of my agreement in simple language.',
                      'What are my notice period and termination obligations?',
                      'Are there any penalties, lock-in clauses, or deposit deductions?',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => handleAskDocument(prompt)}
                        className="w-full text-left p-3 rounded-xl border border-[#E2DFDA] bg-[#F9F8F6] hover:bg-[#ECEAE6] text-xs text-[#22211F] transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                activeDoc.chatHistory.map((item) => {
                  const isUser = item.role === 'user';
                  return (
                    <div
                      key={item.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[92%] rounded-2xl px-4 py-3 text-sm ${
                          isUser
                            ? 'bg-[#ECEAE6] text-[#22211F]'
                            : 'bg-[#F9F8F6] border border-[#E2DFDA] text-[#22211F]'
                        }`}
                      >
                        {isUser ? (
                          <p className="leading-relaxed">{item.content}</p>
                        ) : (
                          <>
                            <MarkdownRenderer content={item.content} />
                            {item.citedPages && item.citedPages.length > 0 && (
                              <p className="mt-2 pt-2 border-t border-[#E2DFDA] text-[11px] font-mono text-[#6E6B66] tabular-nums">
                                Source Pages Referenced: {item.citedPages.map((p) => `Page ${p}`).join(', ')}
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {askingDoc && (
                <div className="rounded-2xl px-4 py-3 bg-[#F9F8F6] border border-[#E2DFDA] inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#3F3D3A] typing-dot-1" />
                  <span className="w-2 h-2 rounded-full bg-[#3F3D3A] typing-dot-2" />
                  <span className="w-2 h-2 rounded-full bg-[#3F3D3A] typing-dot-3" />
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskDocument(docQuestion);
              }}
              className="p-3.5 border-t border-[#E2DFDA] bg-[#F9F8F6] flex gap-2"
            >
              <input
                type="text"
                value={docQuestion}
                onChange={(e) => setDocQuestion(e.target.value)}
                placeholder="Ask about a clause or page..."
                aria-label="Ask a question about this document"
                className="flex-1 rounded-lg bg-[#FFFFFF] border border-[#E2DFDA] px-3.5 py-2.5 text-sm text-[#22211F] placeholder:text-[#6E6B66] focus:outline-none focus:border-[#3F3D3A]"
              />
              <button
                type="submit"
                disabled={askingDoc || !docQuestion.trim()}
                aria-label="Submit document question"
                className="px-4 py-2.5 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
