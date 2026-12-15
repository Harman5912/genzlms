export function isEmulatorEnvironment(): boolean {
  return (
    process.env.FUNCTIONS_EMULATOR === 'true' ||
    Boolean(process.env.FIRESTORE_EMULATOR_HOST) ||
    Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST)
  );
}

export function getEnvConfig() {
  const projectId =
    process.env.GOOGLE_CLOUD_PROJECT ||
    process.env.GCLOUD_PROJECT ||
    'genz-school-lms-demo';

  const vercelOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : '';

  const allowedOriginsRaw =
    process.env.ALLOWED_ORIGINS ||
    'http://localhost:5173,http://localhost:5000,http://127.0.0.1:5173,http://127.0.0.1:5000';

  const allowedOrigins = Array.from(
    new Set(
      [
        ...allowedOriginsRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        process.env.APP_ORIGIN || '',
        vercelOrigin,
        process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
      ].filter(Boolean)
    )
  );

  const appOrigin =
    process.env.APP_ORIGIN || vercelOrigin || allowedOrigins[0] || 'http://localhost:5173';

  return {
    projectId,
    appOrigin,
    allowedOrigins,
    googleOAuthClientId: process.env.GOOGLE_OAUTH_CLIENT_ID || '',
    googleOAuthRedirectUri:
      process.env.GOOGLE_OAUTH_REDIRECT_URI ||
      `${appOrigin}/api/drive/oauth/callback`,
    driveApiBaseUrl: process.env.DRIVE_API_BASE_URL || 'https://www.googleapis.com',
    enforceAppCheck: process.env.ENFORCE_APP_CHECK === 'true',
    bootstrapOwnerEmail: (process.env.BOOTSTRAP_OWNER_EMAIL || '').toLowerCase().trim(),
    secretNames: {
      oauthClientSecret:
        process.env.SECRET_NAME_OAUTH_CLIENT_SECRET || 'genz-lms-google-oauth-client-secret',
      oauthRefreshToken:
        process.env.SECRET_NAME_OAUTH_REFRESH_TOKEN || 'genz-lms-google-oauth-refresh-token',
      mediaTicketSecret:
        process.env.SECRET_NAME_MEDIA_TICKET || 'genz-lms-media-ticket-secret',
    },
  };
}
