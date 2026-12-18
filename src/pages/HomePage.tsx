import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  FileSearch,
  Globe,
  MessageSquare,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { useRouter } from '../context/RouterContext';

const HERO_IMAGE = '/src/assets/images/hero_legal_workspace_1797568994595.jpg';

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Ask a Question or Upload a File',
    description:
      'Start a conversation in English or an Indian regional language, or drop a PDF, DOCX, or TXT contract into the Document Analyzer.',
  },
  {
    number: '02',
    title: 'Receive Plain-Language Clarity',
    description:
      'LegalMate simplifies legal terminology, surfaces key clauses and deadlines, and cites relevant statutes and exact page numbers.',
  },
  {
    number: '03',
    title: 'Review Risks & Prepare Informed Questions',
    description:
      'Export structured summaries, ask follow-up questions about specific clauses, and bring focused questions to a qualified advocate.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Is LegalMate a substitute for a licensed lawyer or advocate?',
    a: 'No. LegalMate is an AI legal information and document education assistant. It helps you understand legal terms, statutory frameworks, and contract obligations in clear language, and recommends consulting qualified legal counsel for representation or high-stakes disputes.',
  },
  {
    q: 'Which jurisdictions and languages does LegalMate support?',
    a: 'LegalMate focuses on Indian law by default—including recent reforms such as the Bharatiya Nyaya Sanhita (BNS), BNSS, Consumer Protection Act 2019, and DPDP Act 2023—while supporting other jurisdictions whenever you specify one. The AI assistant responds in English as well as Hindi, Tamil, Telugu, Bengali, Marathi, Kannada, Malayalam, and Gujarati.',
  },
  {
    q: 'How does the Document Analyzer cite page numbers and explain clauses?',
    a: 'When you upload a PDF, DOCX, or TXT file, our backend extracts text page-by-page, chunks it with page metadata, and generates a structured breakdown of important clauses, deadlines, and terms needing attention—linking every point back to its exact page reference.',
  },
  {
    q: 'Can LegalMate tell me if a contract is legally valid or invalid?',
    a: 'No automated tool can declare a document legally valid or enforceable on its own. LegalMate highlights missing clarity, obligations, and potential risks while explicitly noting that formal validity depends on governing statutes, stamp/registration rules, and human legal review.',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'Before signing my Bengaluru apartment lease, LegalMate pointed out an automatic 10% escalation clause and a 60-day lock-in penalty on page 4 that I had missed completely.',
    name: 'Ananya Deshmukh',
    role: 'Product Manager',
    org: 'Bengaluru, Karnataka',
  },
  {
    quote:
      'Our consumer rights clinic uses the Legal Knowledge Base and regional-language explanations to help first-time complainants prepare clear timelines before approaching the District Commission.',
    name: 'Raghavendra Kulkarni',
    role: 'Legal Aid Coordinator',
    org: 'Pune Civic Forum',
  },
  {
    quote:
      'Having page-referenced answers on vendor MSAs cuts our initial reading time in half. We arrive at external counsel reviews with exact clause questions already organized.',
    name: 'Meera Subramanian',
    role: 'Operations Director',
    org: 'Kaveri Logistics Pvt. Ltd.',
  },
];

export function HomePage() {
  const { navigate } = useRouter();
  const [heroImgError, setHeroImgError] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [quickPrompt, setQuickPrompt] = useState('');

  const handleQuickAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickPrompt.trim();
    if (q) {
      navigate(`/chat?q=${encodeURIComponent(q)}&auto=1`);
    } else {
      navigate('/chat');
    }
  };

  return (
    <div className="page-enter">
      {/* Hero Section */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-8 pt-10 pb-16 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8 py-2">
            <div className="space-y-5">
              <p className="text-xs font-medium tracking-wide text-[#6E6B66]">
                AI Legal Information · Indian &amp; Global Law · Plain-Language Document Clarity
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-semibold tracking-tight leading-[1.08] text-[#22211F]">
                Understand the Law. Protect Your Rights.
              </h1>
              <p className="text-base sm:text-lg text-[#6E6B66] leading-relaxed max-w-xl">
                Your intelligent legal companion. Get clear answers to complex legal questions and understand legal documents in simple language.
              </p>
            </div>

            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => navigate('/chat')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  Ask AI Assistant
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/documents')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg border border-[#E2DFDA] bg-[#FFFFFF] text-[#22211F] text-sm font-medium hover:bg-[#ECEAE6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileSearch className="w-4 h-4 text-[#3F3D3A]" />
                  Analyze a Document
                </button>
              </div>

              {/* Interactive quick ask bar */}
              <form
                onSubmit={handleQuickAsk}
                className="flex flex-col sm:flex-row gap-2.5 p-2 rounded-xl bg-[#FFFFFF] border border-[#E2DFDA]"
              >
                <input
                  type="text"
                  value={quickPrompt}
                  onChange={(e) => setQuickPrompt(e.target.value)}
                  placeholder="Try: What should I check before signing a 11-month rental agreement?"
                  aria-label="Ask a legal question"
                  className="flex-1 bg-[#F9F8F6] border border-[#E2DFDA] rounded-lg px-3.5 py-2.5 text-sm text-[#22211F] placeholder:text-[#6E6B66] focus:outline-none focus:border-[#3F3D3A]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#22211F] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ask Now
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>

          {/* Right column: Bespoke visual + interactive AI Legal Preview card */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="relative flex-1 min-h-[340px] lg:min-h-[460px] rounded-2xl overflow-hidden border border-[#E2DFDA] bg-[#ECEAE6]">
              {!heroImgError ? (
                <img
                  src={HERO_IMAGE}
                  alt="Legal professional reviewing contracts beside a digital AI legal assistant interface"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#ECEAE6]">
                  <Scale className="w-12 h-12 text-[#3F3D3A] mb-3" />
                  <p className="font-display text-xl text-[#22211F]">LegalMate Workspace</p>
                  <p className="text-sm text-[#6E6B66] mt-1">Plain-language legal assistance &amp; contract analysis</p>
                </div>
              )}

              {/* Subtle bottom overlay card illustrating AI legal explanation */}
              <div className="absolute inset-x-4 bottom-4 rounded-xl bg-[#FFFFFF]/95 backdrop-blur-sm border border-[#E2DFDA] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-4 text-xs text-[#6E6B66] mb-2">
                  <span className="font-medium text-[#22211F]">Live LegalMate AI Preview</span>
                  <span>Jurisdiction: India · Clause 5 Reference</span>
                </div>
                <p className="text-sm text-[#22211F] leading-relaxed">
                  <strong className="font-semibold">Plain-Language Explanation:</strong> Clause 5 assigns routine minor repairs (faucets, bulbs) to the tenant, while structural plumbing and electrical wiring remain the landlord&apos;s responsibility under Section 108 of the Transfer of Property Act, 1882.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How LegalMate Works */}
      <section className="border-y border-[#E2DFDA] bg-[#ECEAE6]/60">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8 py-16 lg:py-20">
          <div className="max-w-2xl mb-12 space-y-2">
            <p className="text-xs font-medium text-[#6E6B66]">Workflow</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#22211F]">
              How LegalMate Works
            </h2>
            <p className="text-base text-[#6E6B66]">
              Designed to bridge dense statutory language and everyday clarity in three straightforward steps.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step.number}
                className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-7 flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5"
              >
                <div className="space-y-3">
                  <span className="font-mono text-sm font-medium text-[#3F3D3A] tabular-nums">
                    {step.number}.
                  </span>
                  <h3 className="font-display text-xl font-semibold text-[#22211F]">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#6E6B66] leading-relaxed">{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features and Capabilities (Asymmetric Bento Grid) */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-8 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-[#6E6B66]">Core Capabilities</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#22211F]">
              Built for Everyday Citizens, Students, and Teams
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/resources')}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#22211F] hover:text-[#3F3D3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Browse Legal Knowledge Base
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* AI Legal Assistance */}
          <div className="lg:col-span-2 rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-xs font-medium text-[#6E6B66]">
                <MessageSquare className="w-4 h-4 text-[#3F3D3A]" />
                <span>AI Legal Assistance · Context-Aware &amp; Multilingual</span>
              </div>
              <h3 className="font-display text-2xl font-semibold text-[#22211F]">
                Dynamic Legal Q&amp;A with Statute &amp; Jurisdiction Grounding
              </h3>
              <p className="text-[15px] text-[#6E6B66] leading-relaxed max-w-2xl">
                Ask questions about consumer complaints, FIR filing procedures, employment contracts, or tenant protections. LegalMate maintains conversation context, identifies the relevant jurisdiction, provides real-world examples, and responds in English or Indian regional languages.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E2DFDA]">
              <div>
                <p className="text-sm font-semibold text-[#22211F]">Indian &amp; Global Law</p>
                <p className="text-xs text-[#6E6B66] mt-1">Default Indian statutory focus with switchable jurisdictions</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#22211F]">9+ Languages</p>
                <p className="text-xs text-[#6E6B66] mt-1">English, Hindi, Tamil, Telugu, Bengali, Marathi &amp; more</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#22211F]">Source Transparency</p>
                <p className="text-xs text-[#6E6B66] mt-1">Clear distinction between settled statutes and uncertainty</p>
              </div>
            </div>
          </div>

          {/* Document Analysis */}
          <div className="rounded-2xl bg-[#ECEAE6] border border-[#E2DFDA] p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-xs font-medium text-[#6E6B66]">
                <FileSearch className="w-4 h-4 text-[#3F3D3A]" />
                <span>PDF · DOCX · TXT</span>
              </div>
              <h3 className="font-display text-2xl font-semibold text-[#22211F]">
                Document Analyzer &amp; Clause Q&amp;A
              </h3>
              <p className="text-[15px] text-[#6E6B66] leading-relaxed">
                Upload rental leases, offer letters, NDAs, or service agreements. Extract text page-by-page, inspect risk highlights, track obligations and deadlines, and ask document-specific questions backed by exact page numbers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/documents')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#22211F] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Document Analyzer
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Verified Knowledge Base */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-7 space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#6E6B66]">
              <BookOpen className="w-4 h-4 text-[#3F3D3A]" />
              <span>10 Legal Categories</span>
            </div>
            <h3 className="font-display text-xl font-semibold text-[#22211F]">
              Curated Legal Knowledge Base
            </h3>
            <p className="text-sm text-[#6E6B66] leading-relaxed">
              Browse Constitutional, Criminal, Civil, Family, Property, Consumer, Labour, Cyber, Contract, and IP guides linked directly to official government portals.
            </p>
          </div>

          {/* Privacy & Security */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-7 space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#6E6B66]">
              <ShieldCheck className="w-4 h-4 text-[#3F3D3A]" />
              <span>Account Isolation</span>
            </div>
            <h3 className="font-display text-xl font-semibold text-[#22211F]">
              Private History &amp; Saved Bookmarks
            </h3>
            <p className="text-sm text-[#6E6B66] leading-relaxed">
              Signed-in users retain private conversation histories, analyzed documents, and bookmarked guides in an organized personal dashboard.
            </p>
          </div>

          {/* Jurisdiction Guardrails */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-7 space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#6E6B66]">
              <Globe className="w-4 h-4 text-[#3F3D3A]" />
              <span>Responsible AI Design</span>
            </div>
            <h3 className="font-display text-xl font-semibold text-[#22211F]">
              No Fabricated Citations
            </h3>
            <p className="text-sm text-[#6E6B66] leading-relaxed">
              Engineered to avoid invented case names or sections, clearly state when legal rules vary by state, and encourage professional counsel for disputes.
            </p>
          </div>
        </div>
      </section>

      {/* Testimonials (adjacent to capability claims) */}
      <section className="border-y border-[#E2DFDA] bg-[#FFFFFF]">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8 py-16 lg:py-20">
          <div className="max-w-2xl mb-10 space-y-2">
            <p className="text-xs font-medium text-[#6E6B66]">User Experiences</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#22211F]">
              Clarity When Paperwork Matters Most
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((item) => (
              <div
                key={item.name}
                className="rounded-2xl bg-[#F9F8F6] border border-[#E2DFDA] p-7 flex flex-col justify-between gap-6"
              >
                <p className="text-[15px] text-[#22211F] leading-relaxed">&ldquo;{item.quote}&rdquo;</p>
                <div className="pt-4 border-t border-[#E2DFDA]">
                  <p className="text-sm font-semibold text-[#22211F]">{item.name}</p>
                  <p className="text-xs text-[#6E6B66] mt-0.5">
                    {item.role} · {item.org}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-3">
            <p className="text-xs font-medium text-[#6E6B66]">Questions &amp; Answers</p>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#22211F]">
              Frequently Asked Questions
            </h2>
            <p className="text-sm text-[#6E6B66] leading-relaxed">
              Learn how LegalMate processes documents, cites statutes, and protects your workflow.
            </p>
          </div>

          <div className="lg:col-span-8 divide-y divide-[#E2DFDA] border-y border-[#E2DFDA]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="font-display text-lg font-medium text-[#22211F]">{item.q}</span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#6E6B66] shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 text-sm text-[#6E6B66] leading-relaxed pr-8">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
