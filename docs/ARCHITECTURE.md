# Gen Z School LMS — System Architecture

## 1. High-Level Architecture

- **Frontend (`web/`)**: React 19 + TypeScript + Vite + Tailwind CSS. Uses Firebase Web SDK (`firebase/auth`, `firebase/firestore`, `firebase/app-check`) for authentication, real-time Firestore metadata subscriptions, and short-lived playback ticket retrieval.
- **Shared Domain Layer (`shared/`)**: Single source of truth for TypeScript domain models, RBAC permission matrix (`owner`, `admin`, `content_manager`, `media_contributor`, `learner`), MIME/extension upload validation, and Zod payload schemas.
- **Backend (`functions/`)**: Firebase Cloud Functions 2nd Gen (`us-central1`) running an Express API (`api`), scheduled publishing (`scheduledContentPublisher`), and scheduled Drive reconciliation (`scheduledDriveReconciliation`). Uses `firebase-admin` exclusively on the server.
- **Database (`firestore.rules`, `firestore.indexes.json`)**: Default-deny Firestore rules enforcing verified email, active account status, strict role boundaries, learner-owned `progress`/`bookmarks`, and server-only `privateSecrets`/`auditLogs`/`rateLimits`.
- **Centralized Media Repository (Google Drive)**: Private institutional Google Drive folder connected via server-side OAuth 2.0 (`https://www.googleapis.com/auth/drive`), storing refresh tokens and OAuth client secrets in Google Cloud Secret Manager.

## 2. Google Drive Least-Privilege Scope & Consent Screen Notes

- **Selected Scope**: `https://www.googleapis.com/auth/drive` alongside `userinfo.email` and `userinfo.profile`.
- **Why `drive` instead of `drive.file`**: The LMS requires (1) selecting an existing institutional root folder, (2) recursively discovering subfolders and files uploaded **directly in Google Drive** outside the app, and (3) downloading/streaming private files through authenticated endpoints. `drive.file` only grants access to files created by the app itself and cannot discover direct Drive uploads.
- **OAuth Consent Screen Verification**:
  - For **Google Workspace Internal** apps (institutional users within the same Workspace org), no external Google verification review is required.
  - For **External** OAuth apps, `https://www.googleapis.com/auth/drive` is a Google Restricted Scope and requires Google Trust & Safety verification (or adding the institutional Google account as a Test User while in Testing mode).

## 3. Authenticated Private Media Delivery & Video Seeking

1. Drive files stay **strictly private** (never set to "Anyone with the link").
2. Authenticated learners request a short-lived (15 min) HMAC-SHA256 signed playback ticket from `POST /api/media/:mediaId/ticket` using their Firebase ID token.
3. The HTML5 `<video>`, `<audio>`, `<img>`, or PDF `<iframe>` requests `/api/media/:mediaId/stream?ticket=...`.
4. The backend validates the HMAC signature, **re-checks Firestore** `users/{uid}` (`status === 'active' && emailVerified === true`), checks media availability, forwards any `Range: bytes=...` header to Google Drive's `alt=media` endpoint, and pipes the stream back with `206 Partial Content`, `Content-Range`, `Accept-Ranges: bytes`, and `Cache-Control: private, max-age=300`.

## 4. Limitations of Google Drive as a Video Origin & Future Migration Path

- **Limitations**:
  - Google Drive API enforces per-user/per-project rate limits and download quotas on high-concurrency traffic.
  - Drive does not provide native HLS/DASH adaptive bitrate transcoding; large unoptimized MP4s stream at fixed bitrate.
  - Cloud Functions 2nd Gen has request timeouts (up to 60 min for HTTP, currently set to 300s) and egress billing for relayed video bytes.
- **Future CDN / Dedicated Media Storage Migration Path**:
  - Because `media/{id}` abstracts storage metadata behind `mediaRoutes.ts` (`POST /ticket`, `GET /stream`), the backend can transparently migrate or mirror large/popular videos to **Cloud Storage + Cloud CDN** or **Mux / Cloudflare Stream** while keeping Google Drive as the archival master source.
