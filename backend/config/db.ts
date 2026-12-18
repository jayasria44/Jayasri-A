import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'legalmate.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    userId TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    passwordHash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS conversations (
    conversationId TEXT PRIMARY KEY,
    userId TEXT,
    title TEXT NOT NULL,
    jurisdiction TEXT NOT NULL DEFAULT 'India',
    language TEXT NOT NULL DEFAULT 'English',
    messages TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS documents (
    documentId TEXT PRIMARY KEY,
    userId TEXT,
    filename TEXT NOT NULL,
    fileType TEXT NOT NULL,
    fileSize INTEGER NOT NULL DEFAULT 0,
    pageCount INTEGER NOT NULL DEFAULT 1,
    extractedText TEXT NOT NULL,
    pagesJson TEXT NOT NULL,
    chunksJson TEXT NOT NULL,
    analysisJson TEXT NOT NULL,
    chatHistoryJson TEXT NOT NULL,
    uploadedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bookmarks (
    bookmarkId TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    resourceId TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    UNIQUE(userId, resourceId)
  );

  CREATE TABLE IF NOT EXISTS legal_resources (
    resourceId TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    summary TEXT NOT NULL,
    content TEXT NOT NULL,
    legislation TEXT NOT NULL,
    officialSourceTitle TEXT NOT NULL,
    officialSourceUrl TEXT NOT NULL,
    jurisdiction TEXT NOT NULL DEFAULT 'India',
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS query_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question TEXT NOT NULL,
    jurisdiction TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );
`);

export interface LegalResourceRecord {
  resourceId: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  legislation: string;
  officialSourceTitle: string;
  officialSourceUrl: string;
  jurisdiction: string;
  updatedAt: string;
}

const initialLegalResources: LegalResourceRecord[] = [
  {
    resourceId: 'res-constitutional-fundamental-rights',
    title: 'Fundamental Rights and Constitutional Remedies (Articles 14–32)',
    category: 'Constitutional Law',
    summary: 'Overview of equality, personal liberty, freedom of speech, and writ remedies before the Supreme Court and High Courts.',
    content:
      'Part III of the Constitution of India guarantees six broad categories of Fundamental Rights to individuals, including the Right to Equality (Articles 14–18), Right to Freedom (Articles 19–22), Right against Exploitation (Articles 23–24), Right to Freedom of Religion (Articles 25–28), Cultural and Educational Rights (Articles 29–30), and the Right to Constitutional Remedies (Article 32). When a fundamental right is infringed by state action, citizens may approach the Supreme Court under Article 32 or a High Court under Article 226 for writs such as Habeas Corpus, Mandamus, Prohibition, Quo Warranto, and Certiorari.',
    legislation: 'Constitution of India, Part III (Articles 12–35) & Article 226',
    officialSourceTitle: 'India Code — Constitution of India',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    jurisdiction: 'India',
    updatedAt: '2026-06-15T10:00:00.000Z',
  },
  {
    resourceId: 'res-criminal-fir-arrest-rights',
    title: 'Filing an FIR, Zero FIR, and Arrest Safeguards under BNSS 2023',
    category: 'Criminal Law',
    summary: 'Practical guide to First Information Reports, electronic FIRs, Zero FIRs, and rights of an arrested person.',
    content:
      'Under the Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS), which replaced the CrPC, police are required to record information relating to a cognizable offence regardless of territorial jurisdiction (Zero FIR) and transfer it to the appropriate station. Electronic communication (e-FIR) can also be filed and signed within three days. Anyone arrested has the right to be informed of the grounds of arrest immediately, the right to consult a legal practitioner of their choice, the right to inform a relative or friend, and the right to be produced before a Magistrate within 24 hours of arrest excluding travel time.',
    legislation: 'Bharatiya Nagarik Suraksha Sanhita, 2023 (Section 173, Section 35, Section 58)',
    officialSourceTitle: 'Legislative Department, Ministry of Law and Justice',
    officialSourceUrl: 'https://legislative.gov.in/',
    jurisdiction: 'India',
    updatedAt: '2026-07-01T10:00:00.000Z',
  },
  {
    resourceId: 'res-civil-vs-criminal-procedure',
    title: 'Civil Litigation Basics: Suits, Limitation Periods, and Injunctions',
    category: 'Civil Law',
    summary: 'Understanding how civil disputes differ from criminal cases, statutory filing deadlines, and temporary relief.',
    content:
      'Civil law addresses private disputes between individuals or organizations concerning property, contracts, recovery of money, or civil wrongs (torts), aiming for compensation or specific performance rather than criminal punishment. Suits are governed by the Code of Civil Procedure, 1908 (CPC) and must be filed within strict statutory limitation windows under the Limitation Act, 1963 (for example, three years for most contract and money-recovery claims). Courts may grant temporary injunctions under Order 39 CPC to preserve status quo while a matter is heard.',
    legislation: 'Code of Civil Procedure, 1908; Limitation Act, 1963',
    officialSourceTitle: 'Department of Justice, Government of India',
    officialSourceUrl: 'https://doj.gov.in/',
    jurisdiction: 'India',
    updatedAt: '2026-05-20T10:00:00.000Z',
  },
  {
    resourceId: 'res-family-marriage-maintenance',
    title: 'Marriage Registration, Mutual Divorce, and Maintenance Rights',
    category: 'Family Law',
    summary: 'Key statutory provisions governing marriage, child custody welfare principles, and spousal maintenance.',
    content:
      'Family law in India operates through personal laws as well as secular enactments such as the Special Marriage Act, 1954. Spouses unable to continue cohabitation may seek divorce by mutual consent after living separately for the statutory period, or on contested grounds specified in the applicable statute. Irrespective of personal law, Section 144 of the Bharatiya Nagarik Suraksha Sanhita, 2023 (formerly Section 125 CrPC) provides a uniform mechanism for wives, minor children, and dependent parents unable to maintain themselves to claim monthly maintenance.',
    legislation: 'Special Marriage Act, 1954; Hindu Marriage Act, 1955; BNSS 2023 Section 144',
    officialSourceTitle: 'India Code — Central Acts Repository',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    jurisdiction: 'India',
    updatedAt: '2026-06-10T10:00:00.000Z',
  },
  {
    resourceId: 'res-property-lease-tenancy',
    title: 'Rental Agreements, Security Deposits, and Registration Rules',
    category: 'Property Law',
    summary: 'What tenants and landlords should verify before signing a lease, including 11-month leases vs. registered leases.',
    content:
      'Under Section 107 of the Transfer of Property Act, 1882 and Section 17 of the Registration Act, 1908, any lease of immovable property from year to year, or for any term exceeding one year, must be made by a registered instrument. This is why standard residential leases are often drafted for 11 months. Before signing, verify the owner’s title or authority to let, itemized security deposit refund timelines, notice periods for termination, responsibility for structural vs. routine repairs, and escalation clauses.',
    legislation: 'Transfer of Property Act, 1882 (Sections 105–108); Registration Act, 1908 (Section 17)',
    officialSourceTitle: 'India Code — Property & Registration Statutes',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    jurisdiction: 'India',
    updatedAt: '2026-06-22T10:00:00.000Z',
  },
  {
    resourceId: 'res-consumer-protection-edaakhil',
    title: 'Consumer Rights & Filing a Complaint via E-Daakhil',
    category: 'Consumer Protection',
    summary: 'Six core consumer rights, unfair trade practices, e-commerce accountability, and online dispute filing.',
    content:
      'The Consumer Protection Act, 2019 protects buyers of goods and services against defective products, deficient services, misleading advertisements, and unfair contract terms. Consumers have six core rights: safety, information, choice, representation, redressal, and consumer education. Complaints can be filed online through the E-Daakhil portal before the District Commission (for claims up to Rs. 50 lakh), State Commission (Rs. 50 lakh to Rs. 2 crore), or National Commission (above Rs. 2 crore), generally within two years from the cause of action.',
    legislation: 'Consumer Protection Act, 2019; Consumer Protection (E-Commerce) Rules, 2020',
    officialSourceTitle: 'National Consumer Helpline & Department of Consumer Affairs',
    officialSourceUrl: 'https://consumerhelpline.gov.in/',
    jurisdiction: 'India',
    updatedAt: '2026-07-05T10:00:00.000Z',
  },
  {
    resourceId: 'res-labour-employee-rights',
    title: 'Employee Rights: Wages, Gratuity, Notice Periods, and Workplace Safety',
    category: 'Labour and Employment Law',
    summary: 'Essential workplace protections covering timely wage payment, POSH Act safeguards, and statutory benefits.',
    content:
      'Employment protections in India combine statutory enactments with written employment contract terms. Employers must pay earned wages within statutory timelines, adhere to the Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013 (POSH Act) by constituting an Internal Committee where 10 or more employees work, and provide statutory benefits such as Provident Fund, ESI, and Maternity Benefit where thresholds apply. Under the Payment of Gratuity Act, 1972, employees completing five years of continuous service in covered establishments are entitled to gratuity on separation.',
    legislation: 'Payment of Gratuity Act, 1972; POSH Act, 2013; Code on Wages, 2019',
    officialSourceTitle: 'Ministry of Labour and Employment, Government of India',
    officialSourceUrl: 'https://labour.gov.in/',
    jurisdiction: 'India',
    updatedAt: '2026-06-18T10:00:00.000Z',
  },
  {
    resourceId: 'res-cyber-dpdp-online-fraud',
    title: 'Cyber Crime Reporting, Data Privacy (DPDP Act), and Digital Signatures',
    category: 'Cyber Law',
    summary: 'Legal framework for reporting financial cyber fraud, identity theft, and personal data consent obligations.',
    content:
      'The Information Technology Act, 2000 criminalizes unauthorized computer access, identity theft (Section 66C), cheating by personation using computer resources (Section 66D), and privacy violations (Section 66E), while granting legal recognition to electronic records and digital signatures. Additionally, the Digital Personal Data Protection Act, 2023 establishes consent-based processing rules for personal digital data and grants individuals rights to access, correct, and erase their data. Victims of online financial fraud can call the national helpline 1930 or report immediately on the National Cyber Crime Reporting Portal.',
    legislation: 'Information Technology Act, 2000; Digital Personal Data Protection Act, 2023',
    officialSourceTitle: 'Ministry of Electronics & Information Technology (MeitY)',
    officialSourceUrl: 'https://www.meity.gov.in/',
    jurisdiction: 'India',
    updatedAt: '2026-07-08T10:00:00.000Z',
  },
  {
    resourceId: 'res-contract-essentials-breach',
    title: 'Essentials of a Valid Contract, Non-Competes, and Breach Remedies',
    category: 'Contract Law',
    summary: 'What makes an agreement legally enforceable in India and why post-employment non-compete clauses are restricted.',
    content:
      'Under Section 10 of the Indian Contract Act, 1872, an agreement becomes an enforceable contract only when made with the free consent of competent parties, for a lawful consideration and with a lawful object, and is not expressly declared void. Notably, Section 27 of the Act renders agreements in restraint of trade void—meaning post-termination non-compete clauses restricting an employee from practicing a lawful profession are generally unenforceable in India, though confidentiality obligations remain valid. Remedies for breach include compensatory damages under Section 73 and liquidated damages under Section 74.',
    legislation: 'Indian Contract Act, 1872 (Sections 10, 27, 73, 74)',
    officialSourceTitle: 'India Code — Indian Contract Act, 1872',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    jurisdiction: 'India',
    updatedAt: '2026-05-30T10:00:00.000Z',
  },
  {
    resourceId: 'res-ip-copyright-trademark',
    title: 'Copyright, Trademarks, and Fair Dealing Protections',
    category: 'Intellectual Property Law',
    summary: 'How original creative works, software code, and brand names are protected without mandatory copyright registration.',
    content:
      'In India, copyright under the Copyright Act, 1957 automatically subsists in original literary (including computer software), dramatic, musical, and artistic works upon creation, though registration creates valuable prima facie evidence of ownership. Fair dealing exceptions under Section 52 permit limited use for private study, research, criticism, or news reporting. Brand names, logos, and slogans are protected under the Trade Marks Act, 1999 through registration with the Controller General of Patents, Designs and Trade Marks for renewable 10-year terms.',
    legislation: 'Copyright Act, 1957; Trade Marks Act, 1999',
    officialSourceTitle: 'Office of the Controller General of Patents, Designs & Trade Marks',
    officialSourceUrl: 'https://ipindia.gov.in/',
    jurisdiction: 'India',
    updatedAt: '2026-06-28T10:00:00.000Z',
  },
];

function seedLegalResources() {
  const countRow = db.prepare('SELECT COUNT(*) as count FROM legal_resources').get() as { count: number };
  if (countRow.count === 0) {
    const insert = db.prepare(`
      INSERT INTO legal_resources (
        resourceId, title, category, summary, content, legislation,
        officialSourceTitle, officialSourceUrl, jurisdiction, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of initialLegalResources) {
      insert.run(
        item.resourceId,
        item.title,
        item.category,
        item.summary,
        item.content,
        item.legislation,
        item.officialSourceTitle,
        item.officialSourceUrl,
        item.jurisdiction,
        item.updatedAt
      );
    }
  }
}

seedLegalResources();

export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}
