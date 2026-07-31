// middlewares/csrfProtection.js
/**
 * CSRF Protection using the double-submit cookie pattern (csrf-csrf v4).
 *
 * HOW IT WORKS:
 * 1. Client calls GET /api/auth/csrf-token — server sets a signed cookie and
 *    returns the token in the response body.
 * 2. Client stores the token and sends it as `X-CSRF-Token` header on every
 *    state-changing request (POST / PUT / PATCH / DELETE).
 * 3. This middleware verifies the header token matches the signed cookie.
 *    A cross-site attacker cannot read the cookie from a different origin,
 *    so forged requests are rejected with 403.
 *
 * EXCLUSIONS:
 * - GET, HEAD, OPTIONS are safe methods — not checked.
 * - /api/payment/* routes are excluded (eSewa/Khalti use server-to-server calls).
 */

const { doubleCsrf } = require('csrf-csrf');

const {
    generateCsrfToken,      // call this to create a token and set the cookie
    doubleCsrfProtection,   // Express middleware — validates token on mutating requests
} = doubleCsrf({
    getSecret: () => process.env.SECRET,
    // v4 requires a session identifier — use user IP (JWT apps have no session ID)
    getSessionIdentifier: (req) =>
        req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
        req.ip ||
        'anon',
    cookieName: 'x-csrf-secret',
    cookieOptions: {
        sameSite: 'strict',
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        path: '/',
    },
    size: 64,
    ignoredMethods: new Set(['GET', 'HEAD', 'OPTIONS']),
    getTokenFromRequest: (req) =>
        req.headers['x-csrf-token'] ||
        req.body?._csrf ||
        req.query?._csrf,
});

module.exports = { generateCsrfToken, doubleCsrfProtection };
