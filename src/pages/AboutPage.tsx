import { useState } from 'react';
import { ArrowRight, BookOpen, Cpu, Scale, ShieldCheck } from 'lucide-react';
import { useRouter } from '../context/RouterContext';

const LIBRARY_IMAGE = '/src/assets/images/about_legal_library_1797568994464.jpg';

export function AboutPage() {
  const { navigate } = useRouter();
  const [imgError, setImgError] = useState(false);

  return (
    <div className="page-enter mx-auto max-w-[1280px] px-4 sm:px-8 py-12 lg:py-16 space-y-16">
      {/* Intro Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 space-y-5 flex flex-col justify-center">
          <p className="text-xs font-medium text-[#6E6B66]">About LegalMate</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#22211F] leading-[1.1]">
            Making Legal Literacy Accessible Without Compromising Rigor
          </h1>
          <p className="text-base text-[#6E6B66] leading-relaxed">
            Legal documents and statutory procedures shape everyday decisions—from signing a residential lease or reviewing an employment offer to filing a consumer complaint. Yet legal language often creates unnecessary barriers for citizens.
          </p>
          <p className="text-base text-[#6E6B66] leading-relaxed">
            LegalMate pairs structured document parsing with grounded AI language models so anyone can read agreements in plain language, inspect key clauses with page citations, and prepare informed questions before consulting a qualified advocate.
          </p>
        </div>

        <div className="lg:col-span-6">
          <div className="h-full min-h-[300px] rounded-2xl overflow-hidden border border-[#E2DFDA] bg-[#ECEAE6]">
            {!imgError ? (
              <img
                src={LIBRARY_IMAGE}
                alt="Minimalist architectural law library with neutral linen-bound volumes"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center">
                <Scale className="w-10 h-10 text-[#3F3D3A] mb-3" />
                <p className="font-display text-xl text-[#22211F]">LegalMate Research &amp; Engineering</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Architecture & Key Features */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-7 space-y-3">
          <Cpu className="w-5 h-5 text-[#3F3D3A]" />
          <h2 className="font-display text-xl font-semibold text-[#22211F]">
            How AI Assists Access to Law
          </h2>
          <p className="text-sm text-[#6E6B66] leading-relaxed">
            Server-side Gemini models follow strict legal-assistant instructions: explain concepts simply, ask for jurisdiction when ambiguous, avoid fabricated statutes or case names, and support English alongside Indian regional languages.
          </p>
        </div>

        <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-7 space-y-3">
          <BookOpen className="w-5 h-5 text-[#3F3D3A]" />
          <h2 className="font-display text-xl font-semibold text-[#22211F]">
            Retrieval-Augmented Document Q&amp;A
          </h2>
          <p className="text-sm text-[#6E6B66] leading-relaxed">
            Uploaded PDF, DOCX, and TXT files are extracted page-by-page, segmented into indexed chunks, and retrieved dynamically so every answer distinguishes what your document says from general legal context.
          </p>
        </div>

        <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2DFDA] p-7 space-y-3">
          <ShieldCheck className="w-5 h-5 text-[#3F3D3A]" />
          <h2 className="font-display text-xl font-semibold text-[#22211F]">
            Technology &amp; Security Stack
          </h2>
          <p className="text-sm text-[#6E6B66] leading-relaxed">
            Built with React, TypeScript, Express.js, SQLite persistent storage, PDF.js and Mammoth.js parsers, scrypt password hashing, rate-limited API endpoints, and strict server-side AI credential isolation.
          </p>
        </div>
      </section>

      {/* Legal Disclaimer */}
      <section className="rounded-2xl bg-[#ECEAE6] border border-[#E2DFDA] p-8 sm:p-10 space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#22211F]">
          Important Legal Disclaimer
        </h2>
        <p className="text-sm sm:text-[15px] text-[#22211F] leading-relaxed">
          LegalMate is an automated legal information and educational platform. Nothing presented by the AI Legal Assistant, Document Analyzer, or Legal Knowledge Base constitutes formal legal advice, creates an advocate-client or attorney-client relationship, or guarantees any legal outcome.
        </p>
        <p className="text-sm sm:text-[15px] text-[#6E6B66] leading-relaxed">
          AI document analysis cannot independently determine whether an agreement is legally valid, enforceable, or compliant with local stamp duty and registration statutes. For active disputes, litigation, or binding commercial contracts, always consult a qualified advocate or licensed legal practitioner in your jurisdiction.
        </p>
        <div className="pt-2 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate('/chat')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3F3D3A] text-[#FFFFFF] text-sm font-medium hover:bg-[#2B2927] transition-colors cursor-pointer"
          >
            Open AI Legal Assistant
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/documents')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#E2DFDA] text-[#22211F] text-sm font-medium hover:bg-[#F9F8F6] transition-colors cursor-pointer"
          >
            Try Document Analyzer
          </button>
        </div>
      </section>
    </div>
  );
}
