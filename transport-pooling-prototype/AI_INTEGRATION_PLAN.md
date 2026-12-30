# Fieldfare — AI Integration Plan & Architecture Justification

## 1. Overview
Fieldfare is a transport-pooling platform for farmers and transport drivers built with:
- **Frontend**: React (Web) & Expo React Native (Mobile)
- **Backend**: Express + TypeScript (`server/index.ts`)
- **Database**: MongoDB

This document outlines the planned AI features, the chosen integration architecture, why this approach fits the project, and how potential technical and operational issues are mitigated.

---

## 2. Planned AI Features

1. **Smart Load-to-Route Matching**: Automatically rank and match a farmer's posted load with the best open driver journeys using route overlap, remaining capacity, cargo compatibility, and departure time.
2. **AI Price / Fare Estimator**: Suggest fair transport contribution estimates based on route distance, cargo weight, vehicle type, and historical trip data.
3. **Route & Pooling Optimization**: Recommend multi-stop pickup and drop-off ordering so drivers can pool multiple farm loads and reduce empty return trips.
4. **Demand & Capacity Forecasting**: Highlight high-demand harvest corridors and peak days using historical load and booking trends.
5. **Bilingual Smart Assistant (English & Tamil)**: Upgrade the existing rule-based assistant (`AssistantChat.tsx` / `AssistantWidget.tsx`) to understand natural queries, summarize trips, and assist with load/booking actions in both English and Tamil.
6. **Voice Input (Tamil & English)**: Allow farmers to post loads or search transport using speech-to-text.
7. **Produce & Vehicle Photo Inspection**: Auto-classify cargo categories from produce photos and verify vehicle type/details from uploaded vehicle images.
8. **Smart ETA & Delay Alerts**: Predict delivery times and notify farmers/drivers of potential route delays.

---

## 3. Recommended Integration Architecture

### Backend AI Gateway (`server/ai.ts`) + Hybrid Model Strategy

```
React Web / Expo Mobile
        │
        ▼  POST /api/ai/* (chat, match, suggest-price, inspect-photo)
Express API (server/ai.ts)
   ├── Deterministic Scoring (TypeScript + MongoDB)
   │      ↳ Route matching, capacity checks, fare estimation
   └── LLM + Function Calling (Gemini 2.5 Flash)
          ↳ Bilingual chat (EN/TA), intent parsing, image inspection
          ↳ Calls verified MongoDB read/write tools (never invents data)
```

### API Endpoints to Add
- `POST /api/ai/chat` — Bilingual assistant grounded in live user, load, booking, and journey data.
- `POST /api/ai/match` — Ranked journey recommendations for a given load request.
- `POST /api/ai/suggest-price` — Suggested transport contribution for a route and weight.
- `POST /api/ai/inspect-photo` — Extracts cargo category or vehicle metadata from uploaded images.

---

## 4. Why This Approach? (Design Justification)

1. **Single Backend AI Gateway for Web & Mobile**:
   - Both the React web app and Expo mobile app share the same `/api/ai/*` endpoints.
   - Keeps API keys (`GEMINI_API_KEY`) strictly on the server and avoids duplicating prompt or matching logic across clients.
2. **Hybrid Architecture (Deterministic Logic + LLM)**:
   - **Deterministic algorithms** handle numerical tasks (route matching, capacity filtering, fare calculation) with zero API cost, `<50ms` latency, and 100% predictability.
   - **LLM (Gemini 2.5 Flash)** is reserved for tasks that genuinely require language or vision understanding (Tamil/English chat, unstructured text parsing, photo inspection).
3. **Function/Tool Calling Grounded in MongoDB**:
   - Rather than generating free-form guesses, the LLM invokes verified backend functions (`getJourneys`, `getBookings`, `getLoadRequests`) so every answer reflects actual database state.

---

## 5. Potential Issues & Mitigation Plan

| Issue / Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **API Cost & Rate Limits** | High token usage or 429 errors under load | Use `gemini-2.5-flash` (low cost/high speed), keep matching & pricing non-LLM, and cache repeated queries. |
| **AI Hallucinations** | Inventing fake routes, prices, or booking statuses | Ground all responses via MongoDB tool calls; validate all structured outputs with TypeScript schemas. |
| **Unintended Database Writes** | AI creating or cancelling records by mistake | Require explicit user confirmation (preview card + Confirm button) before executing any mutating action. |
| **API Downtime / Offline Mode** | Assistant stops working if external AI API fails | Keep the existing local rule-based assistant as an automatic fallback when `/api/ai/*` times out or fails. |
| **Tamil Language Accuracy** | Mixed or inaccurate regional translations | Pass the active app locale (`en` / `ta`) in the system prompt and enforce structured JSON responses for UI fields. |
| **Mobile Network Latency** | Slow responses on 3G/4G rural connections | Enforce an 8-second timeout, display typing indicators, and send compact context summaries rather than full DB dumps. |
| **Security & Privacy** | Key exposure or cross-user data leaks | Store API keys only in server `.env`, validate all request payloads in Express, and scope AI data access to the authenticated `userId`. |

---

## 6. How It Works: RAG, LangChain, LangGraph & Domain-Specific Algorithms

### A. How RAG (Retrieval-Augmented Generation) Fits
Instead of relying on static LLM memory, we use **Database-Grounded RAG**:
1. **Retrieve**: When a user asks a question (e.g., *"Any refrigerated truck from Thanjavur to Chennai tomorrow?"* in English or Tamil), the backend queries **MongoDB** for matching open `journeys`, `vehicles`, `loadRequests`, and `bookings`, plus agricultural cargo handling rules (e.g., perishability, cold-chain needs).
2. **Augment**: Those retrieved records are injected into the LLM prompt as structured JSON context.
3. **Generate**: The LLM generates an accurate, bilingual response citing only real routes, weights, and prices from MongoDB.

### B. Where LangChain & LangGraph Fit
- **LangChain (Tooling & Structured Pipelines)**:
  - Wraps the Gemini model with structured prompt templates, Zod/TypeScript output schemas, and **MongoDB Tools** (`findMatchingJourneys`, `calculateFare`, `getUserBookings`).
- **LangGraph (Stateful Multi-Step Workflows)**:
  - Models complex booking/dispatch flows as a state graph:
    `Parse Intent (EN/TA) → Retrieve MongoDB Matches → Rank & Estimate Price → Human-in-the-Loop Confirmation → Create Booking & Trigger Notifications`.
  - Prevents accidental database writes by pausing at the confirmation node until the user approves.

### C. Domain-Specific Algorithms (Agri-Transport Pooling)
To make the system genuinely specialized for **agricultural logistics** (and not a generic chatbot wrapper), we combine AI with domain-specific scoring:

1. **Route-Overlap & Capacity Matching Score**:
   - Verifies directional stop order (`pickupIndex < destinationIndex` along `journey.route`).
   - Enforces `journey.remainingCapacityKg >= load.weightKg` and cargo category compatibility (`vegetables`, `grains`, `fruit`, `mixed`).
   - Boosts score for **perishable produce** (`vegetables`, `fruit`) when a vehicle has `"Refrigerated van"` or `"Covered cargo"` features.
2. **Proportional Cost-Sharing Algorithm**:
   - Splits transport cost fairly by weight share: `Math.round((journey.priceEstimate * weightKg) / journey.capacityKg)` so small farmers only pay for the capacity they use.
3. **Domain Guardrails & Bilingual Vocabulary**:
   - System prompts and schemas are strictly scoped to agricultural produce, mandi routes, vehicle payload limits, and Tamil/English farming terms—rejecting off-topic queries.

