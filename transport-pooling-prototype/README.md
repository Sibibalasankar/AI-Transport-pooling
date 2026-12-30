# Fieldfare transport pooling

Fieldfare is a React web app and Expo mobile app backed by a shared Express API
and MongoDB Atlas database. The AI assistant remains a local prototype. OTP
sign-in is still demo-only, and stored tracking coordinates are illustrative,
not live GPS.

## Local setup

The API reads `MONGODB_URI` from the process environment or the ignored
`../atlas-credentials.env` file. It also supports the Atlas-generated
`<db_username>` and `<db_password>` placeholders when those variables are set.
You can override the credentials path with `ATLAS_CREDENTIALS_FILE`.

Seed the current starter records once; this command only inserts missing IDs
and never overwrites existing records:

```sh
npm install
npm run seed:db
```

Run the API and web app in separate terminals:

```sh
npm run api
npm run dev
```

The web app uses Vite's `/api` proxy to the local API. The database name
defaults to `fieldfare` and can be changed with `MONGODB_DB_NAME`.

## Mobile app

Copy `mobile/.env.example` to `mobile/.env` and set
`EXPO_PUBLIC_API_URL` to the API's reachable address. For a physical device,
use your computer's LAN IP instead of `localhost`. Start the API first, then
run the app:

```sh
cd mobile
npm install
npm start
```

The mobile app and web app read shared journeys, booking requests, vehicles,
load requests, profiles, and stored tracking updates through the same API.
Profile name, farm, phone, and region edits are saved for both clients.

## Render deployment

Deploy the API as a separate Render **Web Service**:

- Root directory: `transport-pooling-prototype`
- Build command: `npm ci && npm run build:api`
- Start command: `npm run api`
- Environment: `MONGODB_URI`, `MONGODB_DB_NAME=fieldfare`, and
  `CORS_ORIGINS=https://<your-static-site>.onrender.com`

In the existing Render **Static Site**, set the build environment variable
`VITE_API_BASE_URL=https://<your-api-service>.onrender.com/api`. Use build
command `npm ci && npm run build` and publish directory `dist`.
Set `EXPO_PUBLIC_API_URL` to that same API URL when building the mobile app.

## Important safety and scope

The existing OTP is generated locally and printed in the development console;
it does not authenticate a real phone number. The API currently uses one shared
starter farmer and has no server-side authentication or authorization. Do not
put real users' private data on this API or expose it as a production service
until server-side authentication, per-user access checks, and rate limiting are
added. Configure Atlas Network Access to allow only the API host where possible.

The seeded records are the prototype's synthetic examples, now stored in
MongoDB; they are not real farmer or provider records. Tracking reads stored
illustrative coordinates and is not connected to a GPS device or location
provider. The AI assistant is unchanged and is not a real booking or dispatch
service.
