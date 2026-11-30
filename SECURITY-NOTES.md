# Security Notes

This repository uses a demo verification flow. Verification/reset codes are returned to the browser and shown on-screen only while `AUTH_DEMO_MODE=true`. It is intentionally not email verification and must not be used to prove mailbox ownership in a public production launch.

Before commercial deployment:
- Replace demo verification with real transactional email delivery and never return verification codes from API responses.
- Turn off demo mode after the real email provider integration is in place.
- Configure a long random `AUTH_CODE_SECRET`, a strong unique `ADMIN_PASSWORD`, and rotate database credentials if they were included in an uploaded archive.
- Add per-IP/per-account rate limits and bot protection to login, registration, verification, and password reset.
- Add CSRF/origin protections as required by the production deployment and review cookie/session policies.
- Add audit logs for administrator changes and enforce least-privilege database credentials.
- Do not treat `PENDING_PAYMENT` as a paid reservation.
