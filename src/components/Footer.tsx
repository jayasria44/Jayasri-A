import { useRouter } from '../context/RouterContext';

export function Footer() {
  const { navigate } = useRouter();

  return (
    <footer className="border-t border-[#E2DFDA] bg-[#ECEAE6] text-[#22211F]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2 space-y-3">
            <span className="font-display text-2xl font-semibold tracking-tight text-[#22211F]">
              LegalMate
            </span>
            <p className="text-sm text-[#6E6B66] max-w-md leading-relaxed">
              An AI-powered legal information assistant and plain-language document analyzer designed to make everyday legal rights, procedures, and agreements easier to understand.
            </p>
            <p className="text-xs text-[#6E6B66] pt-2 max-w-md leading-relaxed">
              Legal Information Notice: LegalMate provides general legal education and automated document explanations—not formal legal advice or attorney-client representation.
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-[#22211F]">Platform</h4>
            <ul className="space-y-2 text-sm text-[#6E6B66]">
              <li>
                <a
                  href="/chat"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/chat');
                  }}
                  className="hover:text-[#22211F] transition-colors"
                >
                  AI Legal Assistant
                </a>
              </li>
              <li>
                <a
                  href="/documents"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/documents');
                  }}
                  className="hover:text-[#22211F] transition-colors"
                >
                  Document Analyzer
                </a>
              </li>
              <li>
                <a
                  href="/resources"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/resources');
                  }}
                  className="hover:text-[#22211F] transition-colors"
                >
                  Legal Knowledge Base
                </a>
              </li>
              <li>
                <a
                  href="/about"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/about');
                  }}
                  className="hover:text-[#22211F] transition-colors"
                >
                  About & Methodology
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-[#22211F]">Account & Support</h4>
            <ul className="space-y-2 text-sm text-[#6E6B66]">
              <li>
                <a
                  href="/dashboard"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/dashboard');
                  }}
                  className="hover:text-[#22211F] transition-colors"
                >
                  User Dashboard
                </a>
              </li>
              <li>
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/admin');
                  }}
                  className="hover:text-[#22211F] transition-colors"
                >
                  Administrator Console
                </a>
              </li>
              <li>
                <a
                  href="mailto:support@legalmate-platform.org"
                  className="hover:text-[#22211F] transition-colors"
                >
                  support@legalmate-platform.org
                </a>
              </li>
              <li className="text-xs text-[#6E6B66] pt-1">
                Default Focus: Indian Law & Global Jurisdictions
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#E2DFDA] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#6E6B66]">
          <span>LegalMate — AI Legal Document Explainer & Legal Assistance Platform</span>
          <span>For educational & informational guidance only</span>
        </div>
      </div>
    </footer>
  );
}
