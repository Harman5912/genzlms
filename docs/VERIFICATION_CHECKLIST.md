# Gen Z School LMS — Production Verification Checklist

Complete each item before launching to students and staff:

## Infrastructure & Security
- [ ] `firebase.json` rewrites `/api/**` to 2nd Gen Cloud Function `api` (`us-central1`)
- [ ] `firestore.rules` and `firestore.indexes.json` deployed cleanly
- [ ] `privateSecrets/` and `rateLimits/` return permission-denied to all client SDK reads/writes
- [ ] Google OAuth Client Secret, OAuth Refresh Token, and Media Ticket HMAC Secret stored in Google Cloud Secret Manager (not `.env` or Firestore)
- [ ] `ENFORCE_APP_CHECK=true` enabled after registering reCAPTCHA v3 App Check provider
- [ ] `ALLOWED_ORIGINS` restricted strictly to production domain(s)

## Authentication & RBAC
- [ ] Bootstrap Owner account created, email verified, and active
- [ ] Uninvited user registration lands in `pending_approval` and is blocked from LMS & APIs
- [ ] Invitation flow creates account with exact invited role upon email verification
- [ ] Suspended user is immediately blocked from Firestore, APIs, and existing media playback tickets
- [ ] Admin cannot invite or promote users to `owner` or `admin`

## Google Drive & Media Delivery
- [ ] Institutional Google Drive account connected via OAuth 2.0 (`connected: true`)
- [ ] Root LMS folder selected; private sharing permissions verified (NOT "Anyone with the link")
- [ ] Test Connection succeeds
- [ ] Upload Manager successfully uploads chunked video/PDF into Drive folder and indexes in `media/`
- [ ] Direct Drive upload in a nested subfolder is discovered after **Sync Now**
- [ ] Video lesson playback starts smoothly and timeline seeking (`HTTP 206 Partial Content`) works
- [ ] Deleted Drive file transitions to `unavailable` on sync and shows friendly error in UI

## Curriculum & Scheduled Publishing
- [ ] Categories created and visible in Explore Topics
- [ ] Learning node created with attached Drive video, PDF, external references, and Knowledge Graph relationships
- [ ] Scheduled node remains hidden from learners until scheduled time, then publishes automatically via `scheduledContentPublisher`
- [ ] Learning progress and bookmarks persist across sessions
- [ ] Responsive layout verified on Desktop, Tablet, and Mobile viewports
