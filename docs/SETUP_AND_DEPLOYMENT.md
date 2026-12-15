# Gen Z School LMS — Setup & Deployment Guide

## 1. Prerequisites

- Node.js 22+ and npm 10+
- Java 17+ (for local Firebase Emulators)
- Firebase CLI (`npm install -g firebase-tools`)
- Google Cloud project with billing enabled (required for Cloud Functions 2nd Gen, Secret Manager, and Cloud Scheduler)

## 2. Firebase Project Setup

1. Create or select a Firebase project in the Firebase Console.
2. Copy `.firebaserc.example` to `.firebaserc` and replace `YOUR_FIREBASE_PROJECT_ID` with your real Firebase Project ID.
3. Enable **Firebase Authentication**:
   - Sign-in providers: Enable **Email/Password**.
   - Under Authentication → Templates, verify the **Email verification** and **Password reset** templates.
4. Enable **Cloud Firestore**:
   - Create database in production mode (region e.g. `us-central1`).
   - Deploy rules and indexes:
     ```bash
     firebase deploy --only firestore:rules,firestore:indexes
     ```
5. Configure **Firebase App Check** (recommended for production):
   - Register your Web App in Firebase Console → App Check with **reCAPTCHA v3** (or Enterprise).
   - Set `VITE_FIREBASE_APP_CHECK_SITE_KEY` in `web/.env.local`.
   - Set `ENFORCE_APP_CHECK=true` in `functions/.env` once verified.

## 3. Google Drive API & OAuth 2.0 Setup

1. Open Google Cloud Console for your Firebase project → **APIs & Services → Library**.
2. Enable **Google Drive API**.
3. Configure **OAuth consent screen**:
   - Choose **Internal** (if using Google Workspace for Gen Z School) or **External** (add institutional account under Test Users during setup, or submit for restricted scope verification).
   - Add scopes:
     - `https://www.googleapis.com/auth/drive`
     - `https://www.googleapis.com/auth/userinfo.email`
     - `https://www.googleapis.com/auth/userinfo.profile`
4. Create **OAuth 2.0 Client ID** (`Web application`):
   - Authorized JavaScript origins: `https://YOUR_PROJECT_ID.web.app` (and `http://localhost:5173` for dev)
   - Authorized redirect URIs:
     - `https://YOUR_PROJECT_ID.web.app/api/drive/oauth/callback`
     - `http://localhost:5173/api/drive/oauth/callback` (for local dev)
5. Save the **Client ID** and **Client Secret**.

## 4. Secret Manager & Environment Configuration

Never commit `.env`, `.env.local`, or secret files.

### Production Secrets (Google Cloud Secret Manager)

Enable the **Secret Manager API** and create these secrets:

```bash
# 1. Google OAuth Client Secret
echo -n "YOUR_GOOGLE_OAUTH_CLIENT_SECRET" | gcloud secrets create genz-lms-google-oauth-client-secret --data-file=-

# 2. Media Ticket HMAC Secret (generate 32 random bytes hex)
openssl rand -hex 32 | tr -d '\n' | gcloud secrets create genz-lms-media-ticket-secret --data-file=-

# 3. Placeholder for OAuth Refresh Token (written automatically by the backend during Owner OAuth connection)
echo -n "" | gcloud secrets create genz-lms-google-oauth-refresh-token --data-file=-
```

Grant the Cloud Functions runtime service account (`YOUR_PROJECT_ID@appspot.gserviceaccount.com` or default Compute Engine service account) the **Secret Manager Secret Accessor** and **Secret Manager Secret Version Adder** IAM roles.

### Environment Files

1. Copy `.env.example` values into `web/.env.local` (frontend `VITE_*` variables only — NEVER secrets).
2. Create `functions/.env` with non-secret backend config:
   ```env
   GOOGLE_CLOUD_PROJECT=YOUR_PROJECT_ID
   APP_ORIGIN=https://YOUR_PROJECT_ID.web.app
   ALLOWED_ORIGINS=https://YOUR_PROJECT_ID.web.app,https://YOUR_PROJECT_ID.firebaseapp.com
   GOOGLE_OAUTH_CLIENT_ID=YOUR_CLIENT_ID.apps.googleusercontent.com
   GOOGLE_OAUTH_REDIRECT_URI=https://YOUR_PROJECT_ID.web.app/api/drive/oauth/callback
   BOOTSTRAP_OWNER_EMAIL=owner@genzschool.edu
   ENFORCE_APP_CHECK=true
   ```

## 5. Build & Deploy

```bash
npm install
npm run build
firebase deploy --only firestore,functions,hosting
```

## 6. Owner Onboarding & Drive Connection

1. Open `https://YOUR_PROJECT_ID.web.app/register` and register with `BOOTSTRAP_OWNER_EMAIL`.
2. Verify your email address via the verification email link, then click **"I've verified my email — Check status"**.
3. Your account is automatically promoted to **Owner** (only when zero other Owners exist and email matches `BOOTSTRAP_OWNER_EMAIL`).
4. Open **Admin Control Panel → Google Drive Integration**.
5. Click **Connect Institutional Google Account** and authorize Drive access.
6. Click **Browse & Select Root Folder** to pick your private `GEN Z SCHOOL LMS` folder (or any existing Drive folder).
7. Optionally click **Create Recommended Structure** to scaffold `Videos/`, `Images/`, `Documents/`, `Presentations/`, `Audio/`, `Assignments/`, `Certificates/`, and `Miscellaneous/`.
8. Click **Sync Now** to index existing files, then visit **Upload Manager** or **Content Management** to publish your first topic!

## 7. Local Development with Firebase Emulators

```bash
# Terminal 1: Start Auth, Firestore, Functions, Hosting emulators
npm run dev:emulators

# Terminal 2: Start Vite frontend dev server (with VITE_USE_FIREBASE_EMULATORS=true in web/.env.local)
npm run dev
```

## 8. Running Tests

```bash
npm run test:unit
npm run test:rules
npm run test:integration
```
