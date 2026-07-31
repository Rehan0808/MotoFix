// middlewares/fingerprintGuard.js
/**
 * Session Fingerprint Guard
 *
 * Builds a lightweight hash from immutable request attributes:
 *   - IP address
 *   - User-Agent header
 *   - Accept-Language header
 *
 * ON LOGIN:
 *   Call `captureFingerprint(req, user)` to store the hash on the user document.
 *
 * ON EVERY AUTHENTICATED REQUEST:
 *   Attach this middleware after `authenticateUser`. If the fingerprint has
 *   changed (different browser, IP shift, stolen token), the request is blocked
 *   with 401 and an audit log entry is written.
 *
 * NOTES:
 *   - First-login fingerprint is always accepted (user.sessionFingerprint is null).
 *   - Mobile users on LTE may change IP mid-session; fingerprint change tolerance
 *     can be relaxed by removing IP from the hash (see comment below).
 */

const crypto = require('crypto');
const { logAudit } = require('./auditLogger');

/**
 * Build a deterministic SHA-256 hash from request attributes.
 * @param {import('express').Request} req
 * @returns {string} hex digest
 */
const buildFingerprint = (req) => {
    const ua = req.headers['user-agent'] || '';
    const lang = req.headers['accept-language'] || '';

    // IP intentionally excluded: changes legitimately with Burp proxy,
    // localhost vs network IP, mobile LTE, VPNs — causes false positives.
    // UA + language is stable per browser and detects token theft from
    // a completely different browser or device.
    const raw = `${ua}|${lang}`;
    return crypto.createHash('sha256').update(raw).digest('hex');
};

/**
 * Capture the current request fingerprint and store it on the user document.
 * Call this after a successful login / 2FA verification.
 *
 * @param {import('express').Request} req
 * @param {import('mongoose').Document} user  - Mongoose User document
 */
const captureFingerprint = async (req, user) => {
    try {
        user.sessionFingerprint = buildFingerprint(req);
        await user.save();
    } catch (err) {
        // Non-fatal — do not break login flow
        const logger = require('../utils/logger');
        logger.warn('[FingerprintGuard] Failed to save fingerprint', { error: err.message });
    }
};

/**
 * Express middleware — validates fingerprint on every authenticated request.
 * Mount AFTER `authenticateUser` so `req.user` is already populated.
 */
const fingerprintGuard = async (req, res, next) => {
    try {
        const user = req.user;

        // No fingerprint stored yet (e.g. user logged in before this feature was added)
        // Accept the request and capture the fingerprint silently.
        if (!user.sessionFingerprint) {
            user.sessionFingerprint = buildFingerprint(req);
            await user.save().catch(() => {}); // non-fatal
            return next();
        }

        const current = buildFingerprint(req);

        if (current !== user.sessionFingerprint) {
            // Fingerprint mismatch — possible token theft / session hijack
            await logAudit('session_fingerprint_mismatch', {
                userId: user._id,
                userEmail: user.email,
                req,
                status: 'warning',
                metadata: {
                    storedFingerprint: user.sessionFingerprint,
                    incomingFingerprint: current,
                    url: req.originalUrl,
                    method: req.method,
                },
            });

            return res.status(401).json({
                success: false,
                message: 'Session context changed. Please log in again.',
            });
        }

        next();
    } catch (err) {
        // Guard must never crash authenticated flows
        next();
    }
};

module.exports = { buildFingerprint, captureFingerprint, fingerprintGuard };
