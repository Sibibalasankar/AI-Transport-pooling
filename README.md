# Fieldfare — Running the Project

Fieldfare is a transport-pooling prototype for farmers and transport providers, backed by a shared Express API and MongoDB Atlas database. It includes:

- **Web app** (`transport-pooling-prototype/`): React + TypeScript + Vite
- **API server** (`transport-pooling-prototype/server/`): Express + MongoDB
- **Mobile app** (`transport-pooling-prototype/mobile/`): Expo + React Native

> **Note:** OTP sign-in is demo-only (printed to the console), stored tracking coordinates are illustrative (not live GPS), and the AI assistant uses local keyword matching. For Docker backend notes, see [docker-backend-setup.md](./docker-backend-setup.md).

---

## Prerequisites

- **Node.js** and **npm**
- **MongoDB Atlas** connection string (`MONGODB_URI`)
- *(Optional, for mobile)* **Expo Go** on iOS/Android, or an Android Emulator / iOS Simulator

---

## 1. Environment Configuration

1. **`atlas-credentials.env`** (at repo root, gitignored):
   Add your MongoDB Atlas connection string:
   ```env
   MONGODB_URI=mongodb+srv://<db_username>:<db_password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   MONGODB_USERNAME=your_username
   MONGODB_PASSWORD=your_password
   ```
   *(Alternatively, set `MONGODB_URI` directly in `transport-pooling-prototype/.env` or your shell environment.)*

2. **`transport-pooling-prototype/.env`** (copied from `.env.example`):
   ```env
   MONGODB_DB_NAME=fieldfare
   API_PORT=3001
   VITE_API_BASE_URL=/api
   EXPO_PUBLIC_API_URL=http://localhost:3001/api
   CORS_ORIGINS=http://localhost:5173,http://localhost:8081
   ```

3. **`transport-pooling-prototype/mobile/.env`** (copied from `mobile/.env.example`):
   ```env
   EXPO_PUBLIC_API_URL=http://localhost:3001/api
   ```
   *(When testing on a physical device, replace `localhost` with your computer's LAN IP.)*

---

## 2. Install & Seed the Database

```sh
cd transport-pooling-prototype
npm install
npm run seed:db
```

`npm run seed:db` inserts starter records only if their IDs are missing and never overwrites existing records.

---

## 3. Run the API & Web App

Start the API and web dev server in separate terminals from `transport-pooling-prototype/`:

```sh
# Terminal 1 — Express API (port 3001)
npm run api

# Terminal 2 — Vite Web App (port 5173, proxies /api to localhost:3001)
npm run dev
```

### Signing In (Web)
- Enter any **10-digit mobile number** on the sign-in page.
- The generated **6-digit OTP** is printed in the browser developer console.
- On the OTP step, you can also use the optional **auto-fill** checkbox to fill the generated code.

### Other Web & API Scripts
| Command | Description |
| :--- | :--- |
| `npm run build` | Type-check (`tsc --noEmit`) and build the web app (`vite build`) |
| `npm run build:api` | Type-check the Express API (`tsc --noEmit -p tsconfig.server.json`) |
| `npm run preview` | Preview the production web build locally (`vite preview`) |

---

## 4. Run the Mobile App

Ensure the API server (`npm run api`) is running first, then:

```sh
cd transport-pooling-prototype/mobile
npm install
npm start
```

Scan the terminal QR code with **Expo Go**, or launch directly on a target platform:
- **Android:** `npm run android`
- **iOS:** `npm run ios`
- **Web preview:** `npm run web`

### Signing In (Mobile)
- Uses a local-only mobile/OTP flow; the generated OTP is printed in the development console (no SMS is sent).
