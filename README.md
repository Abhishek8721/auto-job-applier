# RemoteApply AI — Automated Remote Job Applier

A personal-use AI-powered remote job discovery, evaluation, and authorized application automation platform built with **Node.js**, **Express.js**, **React**, **Tailwind CSS**, **OpenAI API**, and **browser `localStorage`**.

Designed specifically for **Render Free Tier** deployment with stateless backend services, no PostgreSQL/MongoDB required, and strict compliance guardrails.

---

## Key Capabilities

- **One-Click Automation Pipeline**: Start, Pause, Resume, or Stop automation from the dashboard header.
- **Default Filters**:
  - Roles: `Full-Stack Developer`, `React Developer`, `Node.js Developer`, `Full-Stack Engineer`, `Software Engineer`
  - Location: `Remote ONLY`
  - Posted Window: `Last 24 hours`
  - Excludes internships and unpaid positions
  - Automatic duplicate prevention across runs using `dedupeHash`, `source::externalId`, and URL matching
- **Authorized LinkedIn & Naukri Sources Only**:
  - **LinkedIn (`linkedin.com`)** & **Naukri (`naukri.com`)** ONLY via authorized API channels:
    - **JSearch RapidAPI** (`JSEARCH_RAPIDAPI_KEY`) filtered strictly to `linkedin.com` and `naukri.com`
    - **SerpApi Google Jobs** (`SERPAPI_API_KEY`) filtered strictly to `linkedin.com` and `naukri.com`
    - Optional official Partner endpoints (`LINKEDIN_PARTNER_TOKEN` / `NAUKRI_PARTNER_TOKEN`)
  - Never scrapes LinkedIn/Naukri or bypasses login/CAPTCHA protections; jobs without official Partner write authorization are marked **`prepared`** with their direct LinkedIn/Naukri apply link and tailored cover letter
- **Truthful AI Evaluation & Drafting**:
  - Evaluates job descriptions against your saved profile/resume using **Azure OpenAI** (`AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_DEPLOYMENT`, `AZURE_OPENAI_API_VERSION`, `AZURE_OPENAI_API_KEY`) or standard **OpenAI API** (`OPENAI_API_KEY`), with a deterministic local keyword matcher fallback if neither key is set
  - Customizes cover letters and answers strictly from your saved profile
  - **Never invents qualifications** and **never guesses legal, work authorization, visa sponsorship, or demographic questions**
  - Jobs on platforms that do not authorize automated submission (or require unanswered sensitive fields) are marked **Prepared** with their direct application link and tailored cover letter ready to copy
- **Stateless Backend + Browser `localStorage`**:
  - Personal profile, uploaded/parsed resume, application history, daily limits, duplicate tracking, and error logs persist in the browser
  - Built-in Render free-tier wake/cold-start detection with automatic retries if the backend sleeps after inactivity

---

## Project Structure

```text
├── package.json              # Root scripts (dev, build, start)
├── render.yaml               # Render Blueprint for single-service free deployment
├── .env.example              # Environment variable template
├── server/
│   ├── package.json
│   └── src/
│       ├── index.js          # Express server + production static client hosting
│       ├── config/defaults.js
│       ├── routes/           # /api/health, /api/jobs/*, /api/profile/*, /api/authorized-ats/*
│       └── services/         # jobSources, jobFilter, aiService, validator, submissionService, resumeParser
└── client/
    ├── package.json
    └── src/
        ├── context/AutomationContext.jsx  # Client-side active run loop & localStorage sync
        ├── services/         # api.js (cold-start retries), storage.js
        ├── components/       # Linear/Vercel/Apollo-inspired UI components
        └── pages/            # Dashboard, Jobs, History, Profile, Settings, Logs
```

---

## Local Installation & Running

### 1. Prerequisites
- Node.js **20+** (verified on Node 24)
- npm **10+**

### 2. Install Dependencies
```bash
npm install
npm run install:all
```

### 3. Configure Environment
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Edit `.env` and add your `OPENAI_API_KEY` if you want OpenAI-powered evaluation and cover letter drafting. (If `OPENAI_API_KEY` is left empty, the backend automatically uses the built-in deterministic matcher and template generator.)

### 4. Start Development Servers
```bash
npm run dev
```
- Frontend (Vite + React + Tailwind): `http://localhost:5173`
- Backend (Stateless Express API): `http://localhost:4000`

### 5. Production Build & Run (Single Process)
```bash
npm run build
npm start
```
Express serves both `/api/*` and the built React app from `client/dist` on `http://localhost:4000`.

---

## Deploying to Render (Free Tier)

1. Push this repository to GitHub or GitLab.
2. In Render, click **New + → Blueprint** (or **Web Service**) and connect your repository.
3. Render automatically reads `render.yaml`:
   - **Plan**: `free`
   - **Build Command**: `npm install --include=dev && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
4. Add your secret environment variables in the Render Dashboard (`OPENAI_API_KEY`, and optionally `AUTHORIZED_ATS_ENDPOINT`, `AUTHORIZED_ATS_API_KEY`, `LINKEDIN_PARTNER_TOKEN`, `GREENHOUSE_BOARDS`, `LEVER_SITES`).
5. **Free-Tier Sleep Behavior**:
   - Render free services sleep after 15 minutes of inactivity and take ~15–40 seconds to wake.
   - Automation runs while your browser tab is active rather than relying on an always-on background worker.
   - If the server is waking up, the UI displays a **Waking backend service** banner and retries requests automatically while keeping all personal data and queue progress safe in `localStorage`.
