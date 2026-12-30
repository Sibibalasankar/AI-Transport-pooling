# Fieldfare mobile app

The Expo app uses the shared Fieldfare API for saved profile, journey,
booking, vehicle, load, and tracking records. Profile name, farm, phone, and
region edits are saved to the shared database. The API and database setup are
documented in [`../README.md`](../README.md).

## Start the app

Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL`. For a physical
device, use the computer's LAN IP address instead of `localhost`. Start the
API from the parent project before starting Expo:

```sh
npm install
npm start
```

OTP is still demo-only and no SMS is sent. Tracking coordinates are stored
illustrations, not live GPS. Do not use the unauthenticated starter API with
real user data or expose it as a production service.
