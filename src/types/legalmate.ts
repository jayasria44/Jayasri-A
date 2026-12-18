export interface UserProfile {
  userId: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ConversationItem {
  conversationId: string;
  title: string;
  jurisdiction: string;
  language: string;
  messageCount?: number;
  preview?: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ExtractedPage {
  pageNumber: number;
  text: string;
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

export interface DocumentChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citedPages?: number[];
  timestamp: string;
}

export interface AnalyzedDocument {
  documentId: string;
  filename: string;
  fileType: 'pdf' | 'docx' | 'txt';
  fileSize: number;
  pageCount: number;
  pages: ExtractedPage[];
  extractedText: string;
  analysis: DocumentAnalysisResult;
  chatHistory: DocumentChatMessage[];
  uploadedAt: string;
  persistedToAccount?: boolean;
}

export interface LegalResource {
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
  bookmarked?: boolean;
}

export interface ToastItem {
  id: string;
  message: string;
  kind: 'info' | 'error' | 'success';
}
