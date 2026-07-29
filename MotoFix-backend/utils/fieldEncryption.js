

























const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;       
const TAG_LENGTH = 16;      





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







const isEncrypted = (value) => {
    if (typeof value !== 'string') return false;
    const parts = value.split(':');
    return parts.length === 3 && parts[0].length === 16; 
};






const encrypt = (plaintext) => {
    if (!plaintext || typeof plaintext !== 'string') return plaintext;
    if (isEncrypted(plaintext)) return plaintext; 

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






const decrypt = (ciphertext) => {
    if (!ciphertext || typeof ciphertext !== 'string') return ciphertext;
    if (!isEncrypted(ciphertext)) return ciphertext; 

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
        
        
        const logger = require('./logger');
        logger.warn('[FieldEncryption] Decryption failed', { error: err.message });
        return '';
    }
};

module.exports = { encrypt, decrypt, isEncrypted };
