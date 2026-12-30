# Fieldfare — AI Integration Plan & Implementation Architecture

## 1. Overview
Fieldfare is an agricultural transport-pooling platform for farmers and transport drivers built with:
- **Frontend**: React + TypeScript (Web) & Expo React Native (Mobile)
- **Backend**: Express + TypeScript (`server/index.ts`, `server/ai.ts`)
- **Database**: MongoDB

This document outlines the implemented AI features, the hybrid integration architecture, why this approach fits the project, and how technical and operational issues are mitigated.

---

## 2. Implemented AI Features

1. **Smart Load-to-Route Matching** (`POST /api/ai/match`, `FindTransportPage.tsx`): Automatically ranks and matches a farmer's posted load with open driver journeys using route direction overlap, remaining capacity, cargo compatibility, and perishability fit (`✨ % AI match` badges).
2. **AI Price / Fare Estimator** (`POST /api/ai/suggest-price`, `LoadsPage.tsx`): Suggests fair transport contribution estimates using Haversine route distance between Tamil Nadu agricultural hubs, cargo weight, perishability multiplier, and live route rates (`✨ AI Suggest`).
3. **Multi-Stop Route Pooling Optimization** (`POST /api/ai/pooling-plan`, `ProviderJourneysPage.tsx`): Clusters open farmer loads along shared destination corridors and greedily packs them up to remaining vehicle capacity to maximize fill % and driver earnings.
4. **Demand & Capacity Forecasting** (`GET /api/ai/insights`, `DashboardPage.tsx`): Summarizes open load weights, available pooled space, busiest corridors, and role-specific recommendations in English and Tamil.
5. **Bilingual RAG Assistant with Persistent Chat History & Actionable Cards** (`POST /api/ai/chat`, `DELETE /api/ai/chats/:conversationId`, `AssistantChat.tsx`, `AssistantWidget.tsx`):
   - Grounded in live MongoDB `users`, `vehicles`, `loadRequests`, `journeys`, `bookings`, and `trackingUpdates`.
   - Saves multi-turn conversations in MongoDB (`aiChats`) with history drawer, new chat (`+`), delete, optimistic messages, and typing indicator.
   - Parses natural-language requests (e.g., *"Post 300 kg tomatoes from Thanjavur to Chennai"*) into human-in-the-loop `draftAction` confirmation cards (`Confirm & Post Load` / `Confirm Booking`) before writing to the database.
6. **Voice Input (Tamil & English)** (`AssistantChat.tsx`): Browser Web Speech API (`en-IN` / `ta-IN`) microphone input for hands-free bilingual queries.
7. **Produce & Vehicle Photo Inspection** (`POST /api/ai/inspect-photo`, `VehiclesPage.tsx`, `LoadsPage.tsx`): Uses Gemini Vision (`inlineData`) to auto-fill vehicle type/features on vehicle upload and produce name/category (`kind: "produce"`) when posting a load.
8. **Smart ETA & Delay Risk Alerts** (`GET /api/ai/delay-alerts`, `DashboardPage.tsx`, `TrackingPage.tsx`): Evaluates `in_transit` trips against progress checkpoints and scheduled arrival windows to surface `low` / `medium` / `high` delay risk badges.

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

### Implemented API Endpoints
- `POST /api/ai/chat` — Bilingual RAG assistant grounded in live user, load, booking, and journey data; persists chat history in MongoDB `aiChats` and returns optional `draftAction` confirmation payloads.
- `DELETE /api/ai/chats/:conversationId` — Deletes a saved conversation from MongoDB `aiChats`.
- `POST /api/ai/match` — Ranked journey recommendations for a given load request.
- `POST /api/ai/suggest-price` — Suggested transport contribution for a route, category, and weight.
- `POST /api/ai/inspect-photo` — Extracts vehicle metadata (`kind: "vehicle"`) or produce label/category (`kind: "produce"`) from uploaded images.
- `POST /api/ai/pooling-plan` — Generates multi-stop load pooling plans for drivers based on open loads and remaining vehicle capacity.
- `GET /api/ai/insights` — Role-aware (`farmer` / `driver`) and language-aware (`en` / `ta`) demand and capacity insights.
- `GET /api/ai/delay-alerts` — Computes delay risk levels (`low` / `medium` / `high`) for active `in_transit` trips.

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

