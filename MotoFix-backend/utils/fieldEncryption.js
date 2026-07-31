// utils/fieldEncryption.js
/**
 * Field-level AES-256-GCM Encryption Utility
 *
 * Provides transparent encrypt / decrypt helpers for sensitive Mongoose fields
 * (phone, address, pickupAddress, dropoffAddress, notes, etc.).
 *
 * ALGORITHM:
 *   AES-256-GCM — authenticated encryption, provides both confidentiality and
 *   integrity. Each encryption call generates a fresh random 12-byte IV and
 *   produces a 16-byte auth tag, all stored together in the ciphertext string.
 *
 * CIPHERTEXT FORMAT (colon-delimited base64 parts):
 *   <iv_base64>:<authTag_base64>:<ciphertext_base64>
 *
 * SETUP:
 *   Add to .env:
 *     FIELD_ENCRYPTION_KEY=<64 hex chars = 32 bytes>
 *   Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
 *
 * IMPORTANT:
 *   - Never log or expose the raw key.
 *   - Fields encrypted with this utility will store ~2-3x the original length in MongoDB.
 *   - Encrypted fields cannot be queried by value in MongoDB (use application-level lookup).
 */

const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;       // 96-bit IV — recommended for GCM
const TAG_LENGTH = 16;      // 128-bit auth tag — GCM default

/**
 * Lazily load and validate the encryption key from environment.
 * @returns {Buffer} 32-byte key buffer
 */
const getKey = () => {
    const keyHex = process.env.FIELD_ENCRYPTION_KEY;
    if (!keyHex || keyHex.length !== 64) {
        throw new Error(
            '[FieldEncryption] FIELD_ENCRYPTION_KEY must be a 64-character hex string (32 bytes). ' +
            'Generate with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
        );
    }
    return Buffer.from(keyHex, 'hex');
};

/**
 * Detect whether a string is already encrypted (matches our ciphertext format).
 * Prevents double-encryption on repeated save() calls.
 * @param {string} value
 * @returns {boolean}
 */
const isEncrypted = (value) => {
    if (typeof value !== 'string') return false;
    const parts = value.split(':');
    return parts.length === 3 && parts[0].length === 16; // base64(12 bytes) = 16 chars
};

/**
 * Encrypt a plaintext string.
 * @param {string} plaintext
 * @returns {string} encrypted string in format <iv>:<tag>:<ciphertext> (all base64)
 */
const encrypt = (plaintext) => {
    if (!plaintext || typeof plaintext !== 'string') return plaintext;
    if (isEncrypted(plaintext)) return plaintext; // idempotent

    const key = getKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });

    const encrypted = Buffer.concat([
        cipher.update(plaintext, 'utf8'),
        cipher.final(),
    ]);

    const tag = cipher.getAuthTag();

    return [
        iv.toString('base64'),
        tag.toString('base64'),
        encrypted.toString('base64'),
    ].join(':');
};

/**
 * Decrypt an encrypted string produced by `encrypt()`.
 * @param {string} ciphertext
 * @returns {string} original plaintext
 */
const decrypt = (ciphertext) => {
    if (!ciphertext || typeof ciphertext !== 'string') return ciphertext;
    if (!isEncrypted(ciphertext)) return ciphertext; // already plaintext (legacy record)

    try {
        const [ivB64, tagB64, dataB64] = ciphertext.split(':');
        const key = getKey();
        const iv = Buffer.from(ivB64, 'base64');
        const tag = Buffer.from(tagB64, 'base64');
        const data = Buffer.from(dataB64, 'base64');

        const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
        decipher.setAuthTag(tag);

        return decipher.update(data, undefined, 'utf8') + decipher.final('utf8');
    } catch (err) {
        // If decryption fails (wrong key, corrupted data), return empty string
        // and log a warning — never crash the application.
        const logger = require('./logger');
        logger.warn('[FieldEncryption] Decryption failed', { error: err.message });
        return '';
    }
};

module.exports = { encrypt, decrypt, isEncrypted };
