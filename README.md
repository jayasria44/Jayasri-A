# LegalMate — AI Legal Document Explainer & Legal Assistance Platform

LegalMate is a full-stack AI legal information assistant and plain-language document analysis platform built with React, TypeScript, Express.js, SQLite, PDF.js, Mammoth.js, and the Google Gemini API (`@google/genai`).

## Core Features

1. **AI Legal Assistant (`/chat`)**: Multi-turn legal Q&A powered by Gemini (`gemini-4-hydrogen`) via SSE streaming, jurisdiction awareness (defaulting to Indian law with multi-jurisdiction switching), English and Indian regional language support, conversation search, copy, and response regeneration.
2. **Document Analyzer (`/documents`)**: Drag-and-drop upload for PDF, DOCX, and TXT files (up to 10 MB), page-by-page text extraction, structured plain-language summaries, important clause breakdowns, legal terminology glossary, risk attention highlights, deadlines/obligations table, downloadable reports, and retrieval-augmented document Q&A citing exact page numbers.
3. **Legal Knowledge Base (`/resources`)**: Ten curated legal categories (Constitutional, Criminal, Civil, Family, Property, Consumer Protection, Labour & Employment, Cyber, Contract, and Intellectual Property Law) with live search, official government source links, and user bookmarking.
4. **Authentication & Dashboards (`/login`, `/register`, `/dashboard`, `/admin`)**: Scrypt password hashing, HMAC bearer token sessions, personal user workspace, and role-based administrator console with platform analytics, user role management, and knowledge base CRUD.

## Local Installation & Execution

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` or set via Secrets):
   - `GEMINI_API_KEY`: Your Gemini API key (required for AI chat and document analysis).
   - `ADMIN_PASSCODE` *(optional)*: Passcode required to claim administrator access if set; when unset, the `/admin` route offers a one-time first-run administrator setup form.
3. Run in development mode (Express API + Vite on port 3000):
   ```bash
   npm run dev
   ```
4. Build and run for production:
   ```bash
   npm run build
   npm start
   ```
