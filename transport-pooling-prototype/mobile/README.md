# Fieldfare mobile app

The native companion app is built with Expo and React Native. It includes a
welcome screen, a local-only mobile/OTP sign-in flow, and Home, Find, Trips,
and Profile tabs.

## Start the app

```sh
npm install
npm start
```

Use the Expo Go app to scan the terminal QR code, or run `npm run ios` /
`npm run android` when the corresponding simulator or device tooling is ready.
`npm run web` starts the optional browser preview.

The OTP is generated locally and printed in the development console. No SMS is
sent. Routes, prices, bookings, and profile details are sample data; requests
do not contact providers or create real bookings.
