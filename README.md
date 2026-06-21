# 🧠 DocMind

**AI-Powered RAG Document Intelligence Platform**

DocMind lets you upload PDFs, ask AI-powered questions against them using hybrid vector + keyword search, and track query performance metrics — all in a sleek, real-time interface.

![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![pgvector](https://img.shields.io/badge/pgvector-Vector_Search-FF6F00)
![Gemini](https://img.shields.io/badge/Gemini_AI-2.5_Flash-8E75B2?logo=google&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

---

## ✨ Features

- **📄 PDF Upload & Processing** — Drag-and-drop PDFs that are automatically parsed, chunked, and embedded in the background
- **💬 AI Chat with Streaming** — Ask questions about your documents with real-time streaming responses (SSE) powered by Gemini 2.5 Flash
- **🔍 Hybrid Search (RAG)** — Combines vector similarity (70%) + keyword matching (30%) for superior retrieval relevance
- **🏢 Multi-Tenant Workspaces** — Organize documents into isolated workspaces with full data separation
- **📊 Metrics Dashboard** — Track retrieval latency, generation latency, and token usage per query
- **🔎 Retrieval Inspector** — Visualize per-chunk vector, keyword, and final scores for search transparency
- **🔐 JWT Authentication** — Secure, stateless auth with bcrypt password hashing
- **⚡ Fully Async** — Non-blocking I/O throughout (async SQLAlchemy, async Gemini API, background tasks)

---

## 🏗️ Architecture

```
┌─────────────────┐     HTTP / SSE      ┌──────────────────────────────────┐
│    Frontend      │◄──────────────────►│         FastAPI Backend           │
│  React + Vite    │                    │                                  │
│  TailwindCSS     │                    │  Endpoints:                      │
│  React Query     │                    │    auth, workspaces, documents,  │
└─────────────────┘                    │    chat (SSE), metrics           │
                                        │                                  │
                                        │  Services:                       │
                                        │    ingestion.py (background)     │
                                        │    chat_service.py (RAG + SSE)   │
                                        └──────────┬───────────────────────┘
                                                   │
                                        ┌──────────▼───────────────────────┐
                                        │  PostgreSQL 16 + pgvector         │
                                        │  Tables: users, workspaces,       │
                                        │  documents, chunks, query_logs    │
                                        │  Indexes: vector (768d), tsvector │
                                        └──────────┬───────────────────────┘
                                                   │
                                        ┌──────────▼───────────────────────┐
                                        │  Google Gemini API                │
                                        │  • gemini-embedding-2 (embed)     │
                                        │  • gemini-2.5-flash (generate)    │
                                        └──────────────────────────────────┘
```

### RAG Pipeline

```
User Question
    │
    ▼
Embed question (Gemini Embedding-2, 768-dim)
    │
    ▼
Hybrid Search (single SQL query with CTEs)
    ├── Vector: cosine similarity on pgvector embeddings → top 10
    ├── Keyword: ts_rank on tsvector index → top 10
    └── Combined: 0.7 × vector + 0.3 × keyword → top 5 chunks
    │
    ▼
Stream response (Gemini 2.5 Flash → SSE → React UI)
    │
    ▼
Log metrics (latency, tokens, retrieved chunks)
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, Vite, TailwindCSS, TanStack React Query, Recharts |
| Backend | FastAPI, Python 3.11, Uvicorn, SQLAlchemy 2.0 (async) |
| Database | PostgreSQL 16, pgvector (vector search), tsvector (full-text search) |
| AI | Google Gemini Embedding-2 (768-dim), Gemini 2.5 Flash (generation) |
| Auth | JWT (python-jose), bcrypt (passlib) |
| PDF Processing | PyMuPDF (fitz) |
| Streaming | Server-Sent Events (sse-starlette) |
| Infrastructure | Docker, Docker Compose |

---

## 📁 Project Structure

```
DocMind/
├── .env                        # Environment variables
├── .gitignore                  # Git ignore rules
├── docker-compose.yml          # PostgreSQL + Backend services
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── alembic/                # Database migrations
│   ├── uploads/                # Uploaded PDF files
│   └── app/
│       ├── main.py             # FastAPI entry point
│       ├── api/
│       │   ├── deps.py         # Auth dependency (JWT → User)
│       │   └── endpoints/
│       │       ├── auth.py     # Register, login, profile
│       │       ├── workspaces.py
│       │       ├── documents.py
│       │       ├── chat.py     # RAG chat + rate limiting
│       │       └── metrics.py  # Query analytics
│       ├── core/
│       │   ├── config.py       # Pydantic Settings
│       │   └── security.py     # bcrypt + JWT
│       ├── db/
│       │   ├── database.py     # Async engine + session
│       │   └── init_db.py      # pgvector extension + table creation
│       ├── models/             # SQLAlchemy ORM (5 tables)
│       ├── schemas/            # Pydantic request/response schemas
│       └── services/
│           ├── ingestion.py    # PDF → chunks → embeddings
│           └── chat_service.py # Hybrid search → LLM → SSE
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    └── src/
        ├── App.tsx             # Routes + ProtectedRoute
        ├── lib/
        │   ├── api.ts          # API client
        │   ├── AuthContext.tsx  # Auth state (React Context)
        │   └── utils.ts        # Tailwind merge utility
        └── pages/
            ├── Login.tsx
            ├── Register.tsx
            ├── Workspaces.tsx
            ├── WorkspaceDetail.tsx  # Chat + Inspector + Upload
            └── Metrics.tsx
```

---

## 🚀 Getting Started

### Prerequisites

- [Python 3.11+](https://www.python.org/downloads/)
- [Node.js 18+](https://nodejs.org/)
- [Docker & Docker Compose](https://docs.docker.com/get-docker/)
- [Google Gemini API Key](https://aistudio.google.com/apikey)

### 1. Clone the repository

```bash
git clone https://github.com/TanmayKQ/DocMind.git
cd DocMind
```

### 2. Set up environment variables

Create a `.env` file in the project root:

```env
# Database
DATABASE_URL=postgresql+asyncpg://docmind:docmindpassword@localhost:5433/docmind

# Authentication
JWT_SECRET=your-super-secret-key-change-this
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440

# AI
GEMINI_API_KEY=your-gemini-api-key-here
```

### 3. Start PostgreSQL (with pgvector)

```bash
docker compose up db -d
```

This starts PostgreSQL 16 with the pgvector extension on port `5433`.

### 4. Start the Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The API will be available at `http://localhost:8000` with docs at `http://localhost:8000/docs`.

### 5. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

The app will be available at `http://localhost:5173`.

---

## 🐳 Docker (Full Stack)

To run everything with Docker Compose:

```bash
docker compose up --build
```

| Service | URL |
|---------|-----|
| Frontend | `http://localhost:5173` |
| Backend API | `http://localhost:8000` |
| API Docs (Swagger) | `http://localhost:8000/docs` |
| PostgreSQL | `localhost:5433` |

---

## 📡 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|:----:|-------------|
| GET | `/health` | ❌ | Health check |
| POST | `/auth/register` | ❌ | Register new user |
| POST | `/auth/login` | ❌ | Login, returns JWT |
| GET | `/auth/me` | ✅ | Current user profile |
| POST | `/workspaces` | ✅ | Create workspace |
| GET | `/workspaces` | ✅ | List workspaces |
| GET | `/workspaces/{id}` | ✅ | Get workspace |
| DELETE | `/workspaces/{id}` | ✅ | Delete workspace (cascades) |
| POST | `/workspaces/{id}/documents` | ✅ | Upload PDF/TXT (async) |
| GET | `/workspaces/{id}/documents` | ✅ | List documents |
| POST | `/workspaces/{id}/chat` | ✅ | RAG chat (SSE streaming) |
| GET | `/metrics` | ✅ | Query performance metrics |

---

## 🗄️ Database Schema

| Table | Description |
|-------|-------------|
| `users` | User accounts (UUID PK, email, bcrypt hash) |
| `workspaces` | Project containers (FK → users, cascade delete) |
| `documents` | Uploaded files with status tracking (pending → processing → ready) |
| `chunks` | Text segments with 768-dim pgvector embeddings + tsvector index |
| `query_logs` | Chat interaction logs with retrieval/generation latency metrics |

---

## 🔑 Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| **Hybrid search (70/30)** | Vector catches semantics; keywords catch exact terms, names, acronyms |
| **pgvector over Pinecone** | Single PostgreSQL instance, ACID guarantees, JOINs, zero extra cost |
| **SSE over WebSockets** | Unidirectional streaming is simpler and sufficient for AI responses |
| **Background processing** | HTTP 202 + polling provides instant upload feedback for large PDFs |
| **JWT auth** | Stateless, horizontally scalable, frontend-friendly |
| **React Query** | Built-in caching, polling, and mutation invalidation |

---

## 🔮 Future Improvements

- [ ] HNSW index on pgvector for faster vector search at scale
- [ ] Celery + Redis for reliable background task processing
- [ ] Multi-turn conversational memory in chat
- [ ] Support for Word docs, images (OCR), and plain text files
- [ ] Refresh token rotation for better security
- [ ] Redis-backed rate limiting (survives restarts)
- [ ] Unit and integration tests (pytest + Playwright)
- [ ] CI/CD pipeline with GitHub Actions

---

## 📄 License

This project is for educational and portfolio purposes.

---

<p align="center">
  Built with ❤️ using FastAPI, React, PostgreSQL, and Google Gemini AI
</p>
