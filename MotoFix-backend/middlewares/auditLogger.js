







const AuditLog = require('../models/AuditLog');










const logAudit = async (action, { userId = null, userEmail = null, req = null, status = 'success', metadata = {} } = {}) => {
    try {
        const ip = req
            ? (req.headers['x-forwarded-for'] || req.ip || req.connection?.remoteAddress || 'unknown')
            : 'system';
        const userAgent = req?.headers?.['user-agent'] || null;

        await AuditLog.create({
            userId,
            userEmail,
            action,
            ip,
            userAgent,
            status,
            metadata
        });
    } catch (err) {
        
        console.error('[AuditLogger] Failed to write audit log:', err.message);
    }
};

module.exports = { logAudit };
