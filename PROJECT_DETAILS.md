# 🎓 NEC AI Voice Assistant — Complete Project & Presentation Guide

> **Living Document:** This file tracks the full architecture, implemented features, API endpoints, database schema, run commands, demo script, and changelog of the **Narasaraopeta Engineering College (NEC) AI Voice Assistant**. Every time a new feature or phase is completed, this document is updated alongside the code.

---

## 1. Project Summary (For Presentation)

- **Project Name:** NEC AI Voice Assistant
- **Institution:** Narasaraopeta Engineering College (NEC), Narasaraopet, Andhra Pradesh *(AICTE Approved • Permanently Affiliated to JNTUK Kakinada • Autonomous • NAAC A+ Grade)*
- **Objective:** Provide prospective students and parents with an instant, 24/7, conversational **voice and text** admissions assistant capable of answering queries about courses, seat intake, eligibility, entrance exams, quotas, fees, scholarships, hostels, and contact details in **English, Telugu, Hindi, and Japanese** — backed by an admin-managed FAQ knowledge base and Google Gemini AI.

### Key Highlights to Mention to Faculty
1. **Three-Tier Microservice Architecture:** Decoupled Angular 18 UI, Spring Boot 3.3.5 core/auth/admin service, and Python FastAPI AI/voice service sharing a PostgreSQL database.
2. **Hybrid AI (Cost & Accuracy Optimization):** Answers verified FAQs locally in milliseconds (`LOCAL` badge) before falling back to **Database-Grounded Gemini AI (RAG)** (`GEMINI` badge), ensuring accurate seat counts, contacts, and college facts.
3. **True Multilingual Voice & Text (No Manual Language Switching):** Automatically detects **English, Telugu, Hindi, and Japanese** (including Romanized Tenglish/Hinglish/Romaji) in both text and microphone audio, replies in the same language, and speaks back using neural voices (`edge-tts` + `gTTS` fallback).
4. **Full Auditability & Admin Panel:** Every guest and admin chat/voice conversation is persisted to PostgreSQL (`chat_sessions`, `chat_messages` with `matched_faq_id`) and can be inspected by admins in real time.

---

## 2. System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    Angular 18 Frontend (:4200)                          │
│  Splash → Auth (NEC Gate UI) → Main Workspace (Voice, Chat, Contact,    │
│  Suggested FAQs) & Admin Panel (FAQ CRUD + Chat Sessions Viewer)        │
│  • Dark & Light Theme (ThemeService)                                    │
│  • Mic Capture + Silence Detection (MediaRecorder / Web Audio API)      │
│  • Live Service Status Polling (/actuator/health + /api/health)         │
└───────────────┬──────────────────────────────────┬──────────────────────┘
                │ JWT Auth, FAQ CRUD, Sessions     │ AI Chat, Voice-Chat, TTS, History
                ▼                                  ▼
┌───────────────────────────────┐  ┌──────────────────────────────────────┐
│  Spring Boot 3.3.5 (:8081)    │  │  FastAPI Python Service (:8000)      │
│  • Java 17, Spring Security   │  │  • 3-Tier Local FAQ Fuzzy Matcher    │
│  • JJWT Auth (Admin + Guest)  │  │  • DB FAQ Grounding (RAG) + Gemini   │
│  • Flyway Migrations          │  │  • Auto Language Detection (en/te/hi)│
│  • Actuator (/actuator/health)│  │  • Multimodal Voice STT + Neural TTS │
│  • DevTools Hot-Reload        │  │    (edge-tts + gTTS fallback)        │
└───────────────┬───────────────┘  └──────────────────┬───────────────────┘
                │                                     │
                └──────────────► PostgreSQL ◄─────────┘
                                 (nec_ai_db :5432)
```

---

## 3. Complete Tech Stack

| Layer | Technologies & Versions | Key Location |
|---|---|---|
| **Frontend** | Angular `^18.2.0`, TypeScript `~5.5.2`, RxJS `~7.8.0`, Web Audio / `MediaRecorder`, Web Speech API | `nec-frontend/` |
| **Auth & Admin Backend** | Spring Boot `3.3.5`, Java `17`, Spring Security + JJWT `0.12.6`, Spring Data JPA, Flyway, PostgreSQL Driver, Actuator, DevTools, Lombok | `nec-backend-spring/` |
| **AI & Voice Backend** | FastAPI `0.115.0`, Uvicorn `0.30.6`, SQLAlchemy `2.0.31`, Psycopg3 `3.2.4`, `google-generativeai 0.8.2`, `edge-tts >=7.0.0`, `gTTS >=2.5.0`, `python-multipart >=0.0.9` | `nec-backend-ai/` |
| **Database** | PostgreSQL (`nec_ai_db`), schema managed via Flyway (`V1__init_schema.sql`) | `nec-backend-spring/src/main/resources/db/migration/` |
| **Containerization** | Multi-stage Docker build (Maven + Eclipse Temurin 17 JRE Alpine) | `nec-backend-spring/Dockerfile` |

---

## 4. Database Schema (`nec_ai_db`)

Defined in `nec-backend-spring/src/main/resources/db/migration/V1__init_schema.sql` and `V2__admissions_inquiries.sql`:

1. **`users`** — `id`, `name`, `email` (unique), `password_hash` (BCrypt), `role` (`ADMIN`), `created_at`
2. **`faq_entries`** — `id`, `question`, `answer`, `category` (`Admissions`, `Courses`, `Quota & Fees`, `Campus & Support`), `created_at`, `updated_at`
3. **`faq_aliases`** — `id`, `faq_entry_id` (FK → `faq_entries.id` cascade), `alias_text`
4. **`chat_sessions`** — `id`, `user_id` (FK → `users.id` set null), `is_guest`, `started_at`
5. **`chat_messages`** — `id`, `session_id` (FK → `chat_sessions.id` cascade), `sender` (`USER` / `ASSISTANT`), `text`, `source` (`LOCAL` / `GEMINI` / `FALLBACK`), `matched_faq_id` (FK → `faq_entries.id` set null), `created_at`
6. **`admission_inquiries`** *(V2)* — `id`, `student_name`, `phone`, `email`, `program`, `preferred_branch`, `quota_interest`, `notes`, `status` (`NEW` / `CONTACTED` / `RESOLVED`), `created_at`

> **Default Seeded Data (`DataInitializer.java`):**
> - Admin User: `nrtec2k26@gmail.com` / Password: `2026` (role: `ADMIN`)
> - 33 NEC Admissions & Campus FAQ entries with aliases across 4 categories.

---

## 5. Features Implemented (Detailed Breakdown)

### A. Authentication, Security & Theme
- **Admin Login & Guest Access:** `AuthComponent` (`nec-frontend/src/app/features/auth/auth.component.ts`) features the HD NEC main gate backdrop (`/nec_gate_bg.jpg`) with a transparent frosted-glass login card positioned below the college gate arch.
- **JWT Lifecycle:**
  - `AuthService` (`auth.service.ts`) decodes JWT `exp` claims and clears expired tokens automatically.
  - `jwtInterceptor` (`jwt.interceptor.ts`) attaches `Bearer <token>` headers and automatically logs out / redirects to `/auth` on `401` responses.
- **Dark & Light Theme:** `ThemeService` (`theme.service.ts`) defaults to Dark Mode and supports toggling to Light Mode (persisted in `localStorage` under `nec_theme`), styled via CSS variables in `styles.css` and component `:host-context([data-theme="light"])` rules.
- **Mobile-Responsive Layout:** Uses `100dvh` viewport sizing, `viewport-fit=cover` safe-area support, a bottom mobile navigation bar in `MainLayoutComponent` (`<= 768px`), responsive Voice Dashboard/Chat/FAQ/Auth spacing with `16px` mobile inputs (preventing iOS zoom), and stacked scrollable panels/tables in `AdminComponent`.

### B. Hybrid AI & RAG Pipeline (`nec-backend-ai`)
1. **3-Tier Local FAQ Matcher (`services/faq_matcher.py`):**
   - Tier 1: Exact normalized match on `question` or `aliases`.
   - Tier 2: Substantial substring match (`length > 8`).
   - Tier 3: Token-overlap similarity (`score >= 0.5`).
2. **Database-Grounded Gemini RAG + Live Google Search Grounding (`services/faq_matcher.py` + `services/gemini_service.py`):**
   - When no local FAQ matches cleanly, `routers/chat.py` injects the relevant (or full, for non-English/compact DBs) PostgreSQL FAQ entries into Gemini's system instruction alongside verified NEC leadership/HOD reference context (Chairman/GEDS President, Secretary, Vice Chairman, Director, Principal, Vice Principal & Dean, and Department HODs) and enables live **Google Search Grounding** (`tools: [{"google_search": {}}]`, preferring `nrtec.in`) on `gemini-2.5-flash` / `gemini-flash-lite-latest` so the assistant can accurately answer open NEC college queries (leadership, faculty, labs, clubs, placements, events, buses, hostels) in English, Telugu, Hindi, or Japanese without inventing unverified fee numbers or seat counts.
   - Automatic fallback to `gemini-flash-lite-latest` / `gemma-4-26b-a4b-it` on rate/quota errors, plus localized fallback messages if offline.

### C. Multilingual Voice & Chat (`en`, `te`, `hi`, `ja`)
- **Zero-Selector Auto Language Detection:**
  - Text queries detect Telugu script (`\u0C00-\u0C7F`), Hindi Devanagari (`\u0900-\u097F`), Japanese (Hiragana/Katakana/Kanji), Romanized hints, and instruct Gemini to mirror the user's exact language.
  - Voice queries record microphone audio via `MediaRecorder` + Web Audio RMS silence detection (~1.4s auto-stop after speech) in `SpeechService` (`speech.service.ts`) and post to `POST /api/voice-chat`, where Gemini transcribes the speech and detects its language (`en`, `te`, `hi`, or `ja`).
- **Reliable Neural TTS (`services/tts_service.py`):**
  - `POST /api/tts` synthesizes MP3 speech across all 4 languages using `edge-tts` neural voices (`en-IN-NeerjaNeural`, `te-IN-ShrutiNeural`, `hi-IN-SwaraNeural`, `ja-JP-NanamiNeural`) with `gTTS` and browser `speechSynthesis` fallbacks.
- **Hands-Free Mode & Chat UX:**
  - **Voice Dashboard (`voice-dashboard.component.ts`):** Maintains multi-turn `chatHistory`, supports **Hands-Free: ON/OFF** (auto-restarts listening ~450ms after TTS ends for continuous phone-call-style conversation), mute toggle, reply preview, and **New Voice Chat** reset.
  - **Chat Transcript (`chat.component.ts`):** Includes **New Chat** reset, **Replay Voice** and **Copy** actions on assistant bubbles, clickable **Quick-Reply Chips**, and AI avatar (`/nec_ai_avatar.png`).

### D. Persistence, Health & Admin Dashboard
- **Refresh-Safe Session State (`session-state.service.ts`):** Uses `window.sessionStorage` so refreshing (`F5`) on any page preserves the active tab, Chat Transcript, Voice Dashboard history/Hands-Free state, Admissions Tools inputs, and Callback drafts — while closing the tab/browser or clicking **Sign Out** automatically clears all working state.
- **Database Session Persistence:** Both `ChatComponent` and `VoiceDashboardComponent` incrementally persist Q&A exchanges (including `user_id`, `is_guest`, `source`, and `matched_faq_id`) to `POST /api/chat/history` using local system timestamps (`datetime.datetime.now`).
- **Live Service Indicator:** `MainLayoutComponent` (`main-layout.component.ts`) polls `/api/health` and `/actuator/health` every 30s (`online` = green, `partial` = amber, `offline` = red).
- **Admin Panel (`admin.component.ts`):**
  - **FAQ Management Tab:** Search, create, edit, single/multi-select checkbox bulk delete (`POST /api/faqs/bulk-delete`) of FAQs + aliases, plus **Export JSON** & **Import JSON** bulk tools (`POST /api/faqs/import`, supporting both JSON arrays and `{ "faqs": [...] }` objects with `aliases`/`keywords`).
  - **Chat Sessions Tab:** View all guest and admin sessions (`GET /api/sessions`) and click any session to inspect its full message transcript (`GET /api/sessions/{id}/messages`).
  - **Callback Inquiries Tab:** Review student/parent callback requests (`GET /api/inquiries`), filter by status, and mark requests `NEW` → `CONTACTED` → `RESOLVED` (`PUT /api/inquiries/{id}/status`).
  - **Analytics Tab:** Displays KPI metrics and unanswered/AI-fallback user queries (`GET /api/sessions/analytics`) with a **1-click "+ Create FAQ"** button.
  - **Admin Users Tab:** Create additional admin accounts and reset passwords (`GET/POST /api/users`, `PUT /api/users/{id}/password`).
- **API Abuse Protection (`services/rate_limiter.py`):** Per-IP sliding-window rate limiter on `/api/chat`, `/api/voice-chat`, and `/api/tts` returning HTTP `429` with `Retry-After`.

### E. Student & Parent Admissions Tools (Phase 3)
- **Admissions Tools Tab (`admissions-tools.component.ts`):**
  - **Rank & Eligibility Predictor:** Validates qualifying exam marks & subject prerequisites (45% for B.Tech Physics+Math, 50% for PG) across `B.Tech`, `B.Tech Lateral`, `M.Tech`, `MBA`, `MCA`, lists all NEC branches with verified seat intakes (70% Convener / 30% Management split), and offers 1-click **Ask AI** and **Request Admissions Callback** actions.
  - **Fee & Scholarship Estimator:** Interactive breakdown by Program, Quota (`Convener`, `Management / B-Category`, `NRI`), Hostel option, and Scholarship (`Jagananna Vidya Deevena`, `Merit/Need-Based`, `None`), with a 1-click **Request Exact Fee Quote** pre-filling the callback form.
- **Admissions Callback Request Form (`contact-info.component.ts` + `inquiry.service.ts`):**
  - Publicly accessible form saving student/parent contact details and query notes to PostgreSQL via `POST /api/inquiries`.

---

## 6. API Endpoints Reference

### Spring Boot (`http://localhost:8081`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Authenticate admin, returns JWT + `userId` |
| `POST` | `/api/auth/guest` | Public | Issue guest JWT (`ROLE_GUEST`) |
| `GET` | `/api/auth/me` | JWT | Fetch current user profile + refreshed token |
| `GET` | `/api/faqs` | Public | List all FAQ entries ordered by category & ID |
| `GET` | `/api/faqs/{id}` | Public | Fetch single FAQ entry |
| `POST` | `/api/faqs` | `ADMIN` | Create FAQ entry + aliases |
| `POST` | `/api/faqs/import` | `ADMIN` | Bulk import FAQs (skips duplicates) |
| `POST` | `/api/faqs/bulk-delete` | `ADMIN` | Bulk delete selected FAQ entries by ID list |
| `PUT` | `/api/faqs/{id}` | `ADMIN` | Update FAQ entry + aliases |
| `DELETE` | `/api/faqs/{id}` | `ADMIN` | Delete FAQ entry |
| `GET` | `/api/sessions` | `ADMIN` | List all recorded chat sessions |
| `GET` | `/api/sessions/{id}/messages` | `ADMIN` | Get full ordered transcript for a session |
| `GET` | `/api/sessions/analytics` | `ADMIN` | KPI totals + unanswered/AI-fallback query analytics |
| `POST` | `/api/inquiries` | Public | Submit student/parent admissions callback request |
| `GET` | `/api/inquiries` | `ADMIN` | List all admissions callback inquiries |
| `PUT` | `/api/inquiries/{id}/status` | `ADMIN` | Update inquiry status (`NEW`, `CONTACTED`, `RESOLVED`) |
| `GET` | `/api/users` | `ADMIN` | List admin accounts |
| `POST` | `/api/users` | `ADMIN` | Create new admin account |
| `PUT` | `/api/users/{id}/password` | `ADMIN` | Reset/update admin password |
| `GET` | `/actuator/health` | Public | Spring Boot health status |

### FastAPI (`http://localhost:8000`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | FastAPI service health status |
| `GET` | `/api/predefined` | Return all FAQs for Suggested FAQs tab |
| `POST` | `/api/chat` | Auto-language FAQ matching + DB-grounded Gemini RAG |
| `POST` | `/api/voice-chat` | Multipart audio upload → Gemini STT + language detection + chat reply |
| `POST` | `/api/tts` | Neural MP3 TTS audio synthesis (`en`, `te`, `hi`) |
| `POST` | `/api/chat/history` | Create or append messages to a `chat_sessions` record |

---

## 7. Commands to Run the Application

### Prerequisites
- PostgreSQL running on port `5432` with database `nec_ai_db` (`CREATE DATABASE nec_ai_db;`)
- Java `17+`, Maven `3.9+`, Python `3.11+`, Node.js `18+`
- `nec-backend-ai/.env` configured with `DB_URL`, `GEMINI_API_KEY`, `CORS_ORIGINS=http://localhost:4200`

### Option A — One-Click Launcher (Recommended)
Run once from `d:\NEC_AI` in PowerShell (opens 3 auto-reloading terminal windows):
```powershell
cd d:\NEC_AI
.\start-dev.ps1
```

### Option B — Manual Commands (3 Terminals)
1. **Spring Boot (`:8081`):**
   ```powershell
   cd d:\NEC_AI\nec-backend-spring
   mvn spring-boot:run
   ```
2. **FastAPI (`:8000`):**
   ```powershell
   cd d:\NEC_AI\nec-backend-ai
   pip install -r requirements.txt
   uvicorn main:app --reload --port 8000
   ```
3. **Angular (`:4200`):**
   ```powershell
   cd d:\NEC_AI\nec-frontend
   npm install
   npm start
   ```

### Build / Verification Commands
- Angular dev build: `npx ng build --configuration development`
- Spring Boot compile/package: `mvn clean compile` / `mvn clean package`
- Python syntax check: `python -m py_compile main.py database.py models.py routers/chat.py routers/health.py services/faq_matcher.py services/gemini_service.py services/tts_service.py`
- Full-Stack Docker Compose (`docker-compose.yml` uniting PostgreSQL, Spring Boot, FastAPI, Nginx Angular):
  ```powershell
  cd d:\NEC_AI
  docker compose up --build
  ```
- **Free Cloud Deployment (Render + Neon PostgreSQL):** Configured via [`render.yaml`](render.yaml) and [`DEPLOY_RENDER_NEON.md`](DEPLOY_RENDER_NEON.md).

---

## 8. Live Demo Script (For Teacher Presentation Tomorrow)

1. **Splash & Login (`http://localhost:4200/`):**
   - Show the splash screen leading to the NEC Main Gate login page (toggle **☀️ Light / 🌙 Dark** mode briefly).
   - Click **Continue as Guest** to demonstrate student/parent access.
2. **Voice Dashboard:**
   - Show the green service health dot in the top bar.
   - Tap the mic and ask a question in **English** (e.g., *"What B.Tech courses are available at NEC?"*), then toggle **Hands-Free: ON** and ask a follow-up in **Telugu** (e.g., *"ఫీజు ఎంత ఉంటుంది?"* / *"Fees entha?"*) to show automatic language detection and Telugu voice playback.
3. **Admissions Tools, Contact Info & Suggested FAQs:**
   - Open **Admissions Tools** → test **Rank & Eligibility Predictor** (shows branch seat split + 1-click **Ask AI**) and **Fee & Scholarship Estimator** (shows Jagananna Vidya Deevena coverage + **Request Exact Fee Quote**).
   - Switch to **Suggested FAQs**, search `"scholarship"`, click the send icon to trigger instant chat answer (`✓ FAQ` badge).
   - Ask an open-ended comparison question in **Chat Transcript** (e.g., *"Compare CSE-AI and ECE seat intake at NEC"*) to show **DB-grounded Gemini RAG (`✦ AI` badge)** + **Replay Audio** + **Quick-Reply Chips**.
   - Switch to **Contact Info** to show the HD group banner, click-to-call/email/map links, live office hours, departments, and submit a test **Request an Admissions Callback** entry.
4. **Admin Panel & Database Proof:**
   - Sign out → log in as Admin (`nrtec2k26@gmail.com` / `2026`) → click **Admin**.
   - Show **FAQ Management**, **Chat Sessions** (live conversation transcript), and **Callback Inquiries** (update the submitted callback status from `NEW` → `CONTACTED`).
   - *(Optional)* Run in pgAdmin:
     ```sql
     SELECT s.id, s.is_guest, u.email, s.started_at FROM chat_sessions s LEFT JOIN users u ON s.user_id = u.id ORDER BY s.started_at DESC;
     SELECT id, session_id, sender, source, matched_faq_id, left(text, 80) AS preview, created_at FROM chat_messages ORDER BY created_at DESC;
     SELECT id, student_name, phone, program, quota_interest, status, created_at FROM admission_inquiries ORDER BY created_at DESC;
     ```

---

## 9. Implementation Roadmap & Changelog

- ✅ **Phase 1 — Core Wiring & Fixes (Completed 2026-11-26):**
  - Added `spring-boot-starter-actuator`, aligned Docker `SERVER_PORT=8080`, updated `README.md`.
  - Added JWT expiration checks (`AuthService`) + `401` auto-logout (`jwtInterceptor`) + live health polling (`MainLayoutComponent`).
  - Fixed SQLAlchemy `User` model (`models.py`), switched timestamps to local time (`datetime.datetime.now`), wired `matched_faq_id` & incremental `POST /api/chat/history` saving across Chat & Voice Dashboard.
  - Added `GET /api/sessions/{id}/messages` and Admin **Chat Sessions** transcript viewer.
  - Added `<base href="/">`, cropped HD AI avatar (`/nec_ai_avatar.png`), unified `/favicon.ico` logo (`NecLogoComponent`), HD NEC gate Auth screen (`nec_gate_bg.jpg`), and HD Contact Info group banner (`nec_contact_banner.jpg`).
- ✅ **Phase 2 — AI, Voice & Theme Upgrades (Completed 2026-11-26):**
  - Added DB FAQ RAG grounding (`retrieve_relevant_faqs`) + Gemini model fallback chain (`gemini-2.5-flash` → `gemini-flash-lite-latest` → `gemma-4-26b-a4b-it`).
  - Added auto language detection (`en` / `te` / `hi`), `MediaRecorder` silence detection + `POST /api/voice-chat` multimodal STT, and `POST /api/tts` neural voice synthesis (`edge-tts` + `gTTS`).
  - Added multi-turn & Hands-Free continuous mode in `VoiceDashboardComponent`, New Chat / Replay / Copy / Quick-Reply chips in `ChatComponent`, Light/Dark `ThemeService`, `spring-boot-devtools`, and `start-dev.ps1`.
- ✅ **Phase 3 — Student & Parent Admissions Tools (Completed 2026-11-26):**
  - Added Flyway migration `V2__admissions_inquiries.sql` + Spring Boot `com.nec.inquiry` (`POST /api/inquiries` public, `GET /api/inquiries` & `PUT /api/inquiries/{id}/status` admin-only).
  - Built **Admissions Tools** tab (`admissions-tools.component.ts`) featuring **Rank & Eligibility Predictor** and **Fee & Scholarship Estimator**.
  - Added **Request an Admissions Callback** form in `ContactInfoComponent` (with 1-click prefill from Admissions Tools) and **Callback Inquiries** tab in `AdminComponent`.
- ✅ **Phase 4 — Admin Analytics, Security, Refresh State & Production (Completed 2026-11-26):**
  - Added `SessionStateService` (`sessionStorage`) preserving active tabs, Chat Transcript, Voice Dashboard, Admissions Tools, and Callback drafts across browser refreshes (`F5`), clearing on browser/tab close or Sign Out.
  - Added Unanswered/Fallback Query Analytics (`GET /api/sessions/analytics` + Admin **Analytics** tab with 1-click **+ Create FAQ**).
  - Added Bulk FAQ Export/Import JSON (`POST /api/faqs/import`) and Multi-Admin User Management (`UserController` + Admin **Admin Users** tab).
  - Added FastAPI per-IP sliding-window rate limiter (`services/rate_limiter.py`).
  - Added `nec-backend-ai/Dockerfile`, `nec-frontend/Dockerfile`, `nec-frontend/nginx.conf`, and full-stack `docker-compose.yml`.

