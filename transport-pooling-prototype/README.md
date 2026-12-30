# Fieldfare transport pooling prototype

A responsive React and TypeScript sample app for farmers and transport
providers. It uses local sample data only; it has no backend or SMS service.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Use a 10-digit mobile number on the sign-in
page. The generated six-digit OTP is printed in the browser developer console.
On the OTP step, the optional auto-fill checkbox fills the generated code.

## Mobile app

The native Expo app is in [`mobile/`](./mobile/README.md). From that directory,
run `npm install` and `npm start`, then open it with Expo Go or a simulator.
It has its own local-only OTP flow and sample transport data.

## Pages

- Overview
- Find transport
- My loads
- Bookings and trips
- Provider journeys
- Vehicles
- Profile
- Live trip tracking

## Project structure

- `src/models.ts` defines the user, farmer, load request, journey, booking, and
  vehicle types.
- `src/data/mock-data.ts` contains the initial in-memory sample records.
- `src/data/PrototypeDataContext.tsx` provides local create and request actions.
- `src/pages/` contains the routed app pages, including sign-in.

Actions update React state for the current browser session. They do not send
requests to providers, reserve capacity, send SMS, or confirm real bookings.

The tracking view uses OpenStreetMap tiles and illustrative sample coordinates.
Follow the public tile service usage policy for local previews; use an approved
tile provider or self-hosted map service before a production deployment.

The floating Fieldfare assistant answers common app questions using local
keyword matching and the current sample records. It provides links to relevant
pages; it does not use an external language model, contact providers, create
confirmed bookings, or receive live location data.
