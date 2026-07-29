






















const crypto = require('crypto');
const { logAudit } = require('./auditLogger');






const buildFingerprint = (req) => {
    const ua = req.headers['user-agent'] || '';
    const lang = req.headers['accept-language'] || '';

    
    
    
    
    const raw = `${ua}|${lang}`;
    return crypto.createHash('sha256').update(raw).digest('hex');
};








const captureFingerprint = async (req, user) => {
    try {
        user.sessionFingerprint = buildFingerprint(req);
        await user.save();
    } catch (err) {
        
        const logger = require('../utils/logger');
        logger.warn('[FingerprintGuard] Failed to save fingerprint', { error: err.message });
    }
};





const fingerprintGuard = async (req, res, next) => {
    try {
        const user = req.user;

        
        
        if (!user.sessionFingerprint) {
            user.sessionFingerprint = buildFingerprint(req);
            await user.save().catch(() => {}); 
            return next();
        }

        const current = buildFingerprint(req);

        if (current !== user.sessionFingerprint) {
            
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
        
        next();
    }
};

module.exports = { buildFingerprint, captureFingerprint, fingerprintGuard };
