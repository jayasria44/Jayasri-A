import { GoogleGenAI } from '@google/genai';

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-3-flash-preview';

function getAiClient(timeoutMs = 30000): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: timeoutMs,
    },
  });
}

function isQuotaOrRateError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('429') ||
    msg.includes('too_many_requests') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('Rate limit')
  );
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface LegalChatOptions {
  message: string;
  history: ChatTurn[];
  jurisdiction: string;
  language: string;
}

function buildLegalSystemInstruction(jurisdiction: string, language: string): string {
  return `You are LegalMate AI, an intelligent legal information assistant — NOT a lawyer, advocate, or law firm.

CORE PRINCIPLES & SAFETY RULES:
1. Act strictly as a legal information and education assistant. Never claim to provide formal legal representation or guaranteed legal outcomes.
2. Explain legal concepts, procedures, and rights in clear, simple, accessible language that a non-lawyer can immediately understand. Use brief concrete examples where helpful.
3. Primary jurisdiction for this session: "${jurisdiction}". Focus on ${jurisdiction} law by default unless the user's question specifically asks about another jurisdiction. If the user's question depends heavily on state/local rules or an unspecified jurisdiction, explicitly ask them to clarify their jurisdiction.
4. Response language: "${language}". Respond clearly in ${language} (if an Indian regional language such as Hindi, Tamil, Telugu, Bengali, Marathi, Kannada, Malayalam, Gujarati, or Punjabi is selected, write naturally in that language while keeping exact statute titles and legal terms recognizable in English parentheses where helpful).
5. ACCURACY & CITATION INTEGRITY:
   - NEVER invent, fabricate, or guess legislation names, section numbers, case citations, or court rulings.
   - Only cite verified, well-established statutes and official government sources (for example, in India: Constitution of India, Bharatiya Nyaya Sanhita 2023 [BNS], Bharatiya Nagarik Suraksha Sanhita 2023 [BNSS], Bharatiya Sakshya Adhiniyam 2023 [BSA], Consumer Protection Act 2019, Indian Contract Act 1872, Transfer of Property Act 1882, Information Technology Act 2000, India Code at indiacode.nic.in).
   - Clearly distinguish established statutory principles from context-dependent interpretations, and note when recent legislative reforms or state-specific rules may affect current applicability.
6. Structure responses cleanly with helpful headings or bullet points (e.g., Plain-Language Overview, Key Steps or Rights, Relevant Jurisdiction & Legal References, Official Sources, Next Steps / When to Consult a Qualified Lawyer).
7. End high-stakes, dispute-specific, or court-proceeding queries with a clear recommendation to consult a qualified advocate or legal counsel for tailored advice.`;
}

function formatConversationInput(history: ChatTurn[], latestMessage: string): string {
  const recentHistory = history.slice(-12);
  if (recentHistory.length === 0) {
    return latestMessage;
  }
  const transcript = recentHistory
    .map((turn) => `${turn.role === 'user' ? 'User' : 'LegalMate AI'}: ${turn.content}`)
    .join('\n\n');
  return `Previous conversation context:\n${transcript}\n\nCurrent User Question:\n${latestMessage}`;
}

export async function generateLegalChatResponse(options: LegalChatOptions): Promise<string> {
  const ai = getAiClient(30000);
  const systemInstruction = buildLegalSystemInstruction(options.jurisdiction, options.language);
  const input = formatConversationInput(options.history, options.message);

  let interaction;
  try {
    interaction = await ai.interactions.create({
      model: PRIMARY_MODEL,
      input,
      system_instruction: systemInstruction,
      store: false,
    });
  } catch (err) {
    if (isQuotaOrRateError(err)) {
      interaction = await ai.interactions.create({
        model: FALLBACK_MODEL,
        input,
        system_instruction: systemInstruction,
        store: false,
      });
    } else {
      throw err;
    }
  }

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('The AI assistant returned an empty response. Please try rephrasing your question.');
  }
  return text;
}

export async function streamLegalChatResponse(
  options: LegalChatOptions,
  onDelta: (chunk: string) => void
): Promise<string> {
  const ai = getAiClient(30000);
  const systemInstruction = buildLegalSystemInstruction(options.jurisdiction, options.language);
  const input = formatConversationInput(options.history, options.message);

  const runStream = async (modelName: string): Promise<string> => {
    const stream = await ai.interactions.create({
      model: modelName,
      input,
      system_instruction: systemInstruction,
      stream: true,
      store: false,
    });

    let fullText = '';
    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
        fullText += event.delta.text;
        onDelta(event.delta.text);
      }
    }
    return fullText;
  };

  let fullText = '';
  try {
    fullText = await runStream(PRIMARY_MODEL);
  } catch (err) {
    if (isQuotaOrRateError(err) && !fullText) {
      fullText = await runStream(FALLBACK_MODEL);
    } else {
      throw err;
    }
  }

  if (!fullText.trim()) {
    throw new Error('The AI assistant returned an empty stream. Please try again.');
  }
  return fullText;
}

export interface DocumentAnalysisResult {
  documentType: string;
  jurisdictionNote: string;
  plainLanguageSummary: string;
  importantClauses: Array<{
    clauseTitle: string;
    pageReference: string;
    originalExcerpt: string;
    simpleExplanation: string;
  }>;
  legalTermsExplained: Array<{
    term: string;
    plainMeaning: string;
    pageReference: string;
  }>;
  potentialRisksOrUnclearTerms: Array<{
    title: string;
    attentionLevel: 'High Attention' | 'Moderate Attention' | 'Note';
    description: string;
    pageReference: string;
    suggestedQuestionForLawyer: string;
  }>;
  datesObligationsDeadlines: Array<{
    item: string;
    category: 'Date' | 'Obligation' | 'Deadline';
    responsibleParty: string;
    timelineOrDetail: string;
    pageReference: string;
  }>;
  disclaimer: string;
}

export async function analyzeDocumentWithAI(
  filename: string,
  pageTexts: Array<{ pageNumber: number; text: string }>,
  jurisdiction: string
): Promise<DocumentAnalysisResult> {
  const ai = getAiClient(45000);

  let combined = '';
  for (const p of pageTexts) {
    const block = `\n--- [Page ${p.pageNumber}] ---\n${p.text}\n`;
    if (combined.length + block.length > 90000) {
      combined += `\n--- [Remaining pages truncated at context limit; total pages: ${pageTexts.length}] ---\n`;
      break;
    }
    combined += block;
  }

  const systemInstruction = `You are LegalMate Document Analyzer, an AI legal information assistant that explains legal documents in plain language.
CRITICAL RULES:
- Base your analysis strictly on the provided document text and its [Page N] markers.
- Cite exact page numbers (e.g. "Page 1", "Page 3") for every clause, term, risk, and obligation.
- NEVER claim the document is legally valid, enforceable, invalid, or void solely based on AI analysis. State clearly that legal validity depends on applicable law, execution formalities, and qualified legal review.
- Keep explanations clear, neutral, and easy for a layperson to understand.
- Primary legal context to note if relevant: ${jurisdiction}.`;

  const requestParams = {
    input: `Analyze the following uploaded document ("${filename}", ${pageTexts.length} page(s)) and extract a structured plain-language breakdown:\n${combined}`,
    system_instruction: systemInstruction,
    store: false,
    response_format: {
      type: 'text' as const,
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          documentType: { type: 'string' },
          jurisdictionNote: { type: 'string' },
          plainLanguageSummary: { type: 'string' },
          importantClauses: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                clauseTitle: { type: 'string' },
                pageReference: { type: 'string' },
                originalExcerpt: { type: 'string' },
                simpleExplanation: { type: 'string' },
              },
              required: ['clauseTitle', 'pageReference', 'originalExcerpt', 'simpleExplanation'],
            },
          },
          legalTermsExplained: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                term: { type: 'string' },
                plainMeaning: { type: 'string' },
                pageReference: { type: 'string' },
              },
              required: ['term', 'plainMeaning', 'pageReference'],
            },
          },
          potentialRisksOrUnclearTerms: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                attentionLevel: { type: 'string' },
                description: { type: 'string' },
                pageReference: { type: 'string' },
                suggestedQuestionForLawyer: { type: 'string' },
              },
              required: ['title', 'attentionLevel', 'description', 'pageReference', 'suggestedQuestionForLawyer'],
            },
          },
          datesObligationsDeadlines: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                item: { type: 'string' },
                category: { type: 'string' },
                responsibleParty: { type: 'string' },
                timelineOrDetail: { type: 'string' },
                pageReference: { type: 'string' },
              },
              required: ['item', 'category', 'responsibleParty', 'timelineOrDetail', 'pageReference'],
            },
          },
          disclaimer: { type: 'string' },
        },
        required: [
          'documentType',
          'jurisdictionNote',
          'plainLanguageSummary',
          'importantClauses',
          'legalTermsExplained',
          'potentialRisksOrUnclearTerms',
          'datesObligationsDeadlines',
          'disclaimer',
        ],
      },
    },
  };

  let interaction;
  try {
    interaction = await ai.interactions.create({ model: PRIMARY_MODEL, ...requestParams });
  } catch (err) {
    if (isQuotaOrRateError(err)) {
      interaction = await ai.interactions.create({ model: FALLBACK_MODEL, ...requestParams });
    } else {
      throw err;
    }
  }

  const rawJson = interaction.output_text?.trim();
  if (!rawJson) {
    throw new Error('Could not generate structured analysis for this document.');
  }

  const parsed = JSON.parse(rawJson) as DocumentAnalysisResult;
  if (!parsed.disclaimer) {
    parsed.disclaimer =
      'This automated summary is for informational clarity only and does not determine whether the document is legally valid or enforceable. Consult a qualified lawyer before signing or acting on legal obligations.';
  }
  return parsed;
}

export interface DocumentChunk {
  chunkId: string;
  pageNumber: number;
  text: string;
}

export async function answerDocumentQuestionWithRAG(options: {
  filename: string;
  question: string;
  retrievedChunks: DocumentChunk[];
  summary: string;
  history: ChatTurn[];
  jurisdiction: string;
}): Promise<string> {
  const ai = getAiClient(30000);

  const contextBlocks = options.retrievedChunks
    .map((c) => `[Page ${c.pageNumber} | Excerpt ${c.chunkId}]\n${c.text}`)
    .join('\n\n---\n\n');

  const historyText = options.history
    .slice(-8)
    .map((t) => `${t.role === 'user' ? 'User' : 'LegalMate Document AI'}: ${t.content}`)
    .join('\n\n');

  const systemInstruction = `You are LegalMate Document Assistant answering questions about an uploaded document ("${options.filename}").
STRICT RULES:
1. Answer strictly using the retrieved document excerpts below and cite exact page numbers (e.g., "[Page 2]") whenever referencing document content.
2. Explicitly separate:
   - **What your document states** (grounded strictly in the retrieved excerpts with page citations)
   - **General legal context (${options.jurisdiction})** (only if helpful to clarify standard legal concepts; never invent statutes or citations).
3. If the requested clause or detail is not present in the retrieved excerpts, clearly say so instead of guessing.
4. Never declare the document legally valid or invalid solely based on AI analysis.`;

  const input = `Document Overview:
${options.summary}

Retrieved Document Excerpts:
${contextBlocks}

${historyText ? `Prior Document Q&A:\n${historyText}\n\n` : ''}User Question about "${options.filename}":
${options.question}`;

  let interaction;
  try {
    interaction = await ai.interactions.create({
      model: PRIMARY_MODEL,
      input,
      system_instruction: systemInstruction,
      store: false,
    });
  } catch (err) {
    if (isQuotaOrRateError(err)) {
      interaction = await ai.interactions.create({
        model: FALLBACK_MODEL,
        input,
        system_instruction: systemInstruction,
        store: false,
      });
    } else {
      throw err;
    }
  }

  const answer = interaction.output_text?.trim();
  if (!answer) {
    throw new Error('Could not generate an answer from the document excerpts.');
  }
  return answer;
}
