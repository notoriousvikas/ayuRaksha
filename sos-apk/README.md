# AyuRaksha SOS – Android Emergency Response Application

AyuRaksha SOS is the standalone React Native (Expo + TypeScript) Android emergency companion application for the **MediVault – AyuRaksha** healthcare platform.

> **Backend Compatibility:** This application connects directly to the existing MediVault Express/MongoDB backend in `../server` without modifying any server files or duplicating the patient database.

---

## Key Features

- **Press-and-Hold SOS Trigger:** 1.5-second hold safeguard with haptics and smooth Reanimated progress feedback to prevent accidental alerts.
- **SOS Activation & GPS Preview:** Clear Android permission rationale modal before requesting GPS, coordinates + map preview, emergency type selection, and cancel confirmation.
- **Ambulance Dispatch & Live Tracking:** Socket.IO real-time updates, live pickup & ambulance markers, route polyline, ETA display, and full 7-step response timeline (`REQUESTED -> ACCEPTED -> DISPATCHED -> ON THE WAY -> ARRIVED -> PICKED UP -> COMPLETED`).
- **MediVault Emergency Medical ID:** Displays verified vs. patient-reported vs. unavailable medical fields honestly (never assuming missing data means none) plus a scannable **MediVault Emergency QR Code**.
- **Emergency Contacts:** Add, edit, remove, set primary, and quick-call contacts synced directly to the MediVault user record (`PATCH /api/users/:id`) or stored locally in Guest mode.
- **Direct 112 Helpline & Offline Resilience:** Network monitoring banner and 1-tap `112` calling across critical emergency flows.
- **Security & Privacy:** JWT stored via `expo-secure-store` (Android Keystore), passwords never stored locally, live GPS shared only during active consented emergencies, and sensitive state wiped on logout.

---

## Backend Integration

### Live MediVault Endpoints (Port 5000 Backend)
- `GET /api/health` – Server connectivity check
- `POST /api/users/login` – MediVault authentication (Bearer JWT)
- `POST /api/users/register` – MediVault patient registration
- `GET /api/users/me` – Authenticated patient profile & Emergency QR token
- `PATCH /api/users/:id` – Sync profile fields

### Integrated Ambulance, Emergency & Provider Endpoints (Port 5000 Backend)
- `POST /api/emergency/sos` – Create SOS with GeoJSON `[lng, lat]` & optional `manualAddress` (`source: 'MEDIVAULT_SOS_APK'`, `Idempotency-Key`)
- `GET /api/emergency/:emergencyId` – Fetch populated emergency, provider, ambulance, driver & timeline events
- `POST /api/emergency/:emergencyId/cancel` – Cancel an active emergency
- `POST /api/emergency/:emergencyId/location` – Live foreground GPS updates during active SOS
- `GET /api/emergency/history` – Persistent SOS & ambulance history
- `GET /api/emergency/me` – Emergency Medical ID, QR URL & active medications
- `GET/POST/PATCH/DELETE /api/emergency-contacts` – Family emergency contacts CRUD
- `GET /api/providers/me`, `PATCH /api/providers/availability`, `PATCH /api/providers/ambulances/:id`, `POST /api/providers/ambulances/:id/location`
- `GET /api/providers/emergency-requests`, `POST /api/providers/emergency-requests/:id/accept|reject`, `PATCH /api/providers/emergencies/:id/status`
- `POST /api/emergency/:emergencyId/verify-arrival`, `GET /api/emergency/:emergencyId/medical-handoff`
- Socket.IO events (port 5000): `emergency:join` (`{ emergencyId }`), `emergency:status_updated`, `emergency:ambulance_location`, `emergency:patient_location`, `provider:join` (`{ providerId }`), `provider:emergency_request`

In **production mode** (`EXPO_PUBLIC_USE_DEV_MOCKS=false`), if `/api/emergency/sos` is not yet deployed on the backend, the app honestly reports that dispatch is unavailable and surfaces the **Call 112** action — it never fabricates ambulance confirmations.

---

## Setup & Run (Android Emulator)

1. **Install dependencies:**
   ```bash
   cd sos-apk
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   For Android Emulator talking to the local `server` running on port `5000`:
   ```env
   EXPO_PUBLIC_API_URL=http://10.0.2.2:5000
   EXPO_PUBLIC_SOCKET_URL=http://10.0.2.2:5000
   EXPO_PUBLIC_MEDIVAULT_WEB_URL=https://ayuraksha.vercel.app
   EXPO_PUBLIC_USE_DEV_MOCKS=false
   ```
   *(Set `EXPO_PUBLIC_USE_DEV_MOCKS=true` only during local development if you want to test the isolated mock ambulance dispatch & live tracking simulation before the backend dispatch routes are deployed.)*

3. **Start the existing MediVault backend** (in a separate terminal):
   ```bash
   cd server
   npm run dev
   ```

4. **Run on Android Emulator:**
   - With Expo Go / Metro:
     ```bash
     cd sos-apk
     npx expo start --android
     ```
   - With Expo Development Build (recommended for full native Maps & foreground location):
     ```bash
     cd sos-apk
     npx expo run:android
     ```

5. **TypeScript Verification:**
   ```bash
   cd sos-apk
   npx tsc --noEmit
   ```
