




















const { logAudit } = require('./auditLogger');
const logger = require('../utils/logger');



const SQL_INJECTION_PATTERNS = [
    /(\bunion\b.{0,20}\bselect\b)/i,
    /(\bselect\b.{0,20}\bfrom\b)/i,
    /(\bdrop\b.{0,20}\btable\b)/i,
    /(\binsert\b.{0,20}\binto\b)/i,
    /(\bdelete\b.{0,20}\bfrom\b)/i,
    /(\bupdate\b.{0,20}\bset\b)/i,
    /(\bexec\b|\bexecute\b).{0,10}\(/i,
    /--\s*$/m,                          
    /;\s*(drop|delete|insert|update)/i, 
    /'\s*(or|and)\s*'?\d/i,            
    /\bxp_cmdshell\b/i,
    /\bsleep\s*\(/i,                    
    /\bwaitfor\s+delay\b/i,
    /\bbenchmark\s*\(/i,
];

const PATH_TRAVERSAL_PATTERNS = [
    /\.\.\//,
    /\.\.\\/,
    /%2e%2e%2f/i,
    /%2e%2e%5c/i,
    /\.\.%2f/i,
    /\.\.%5c/i,
    /%252e%252e/i,           
];

const SSRF_PATTERNS = [
    /^https?:\/\/(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i,
    /^https?:\/\/localhost/i,
    /^https?:\/\/\[::1\]/i, 
    /^https?:\/\/0\.0\.0\.0/i,
];

const SCANNER_UA_PATTERNS = [
    /sqlmap/i,
    /nikto/i,
    /nmap/i,
    /masscan/i,
    /nuclei/i,
    /acunetix/i,
    /nessus/i,
    /openvas/i,
    /zap\b/i,               
    /burpsuite/i,
    /dirbuster/i,
    /gobuster/i,
    /wfuzz/i,
    /hydra/i,
];

const NULL_BYTE = /\x00/;

const MAX_BODY_BYTES = parseInt(process.env.WAF_MAX_BODY_BYTES || '102400', 10); 








const extractStrings = (val) => {
    if (typeof val === 'string') return [val];
    if (Array.isArray(val)) return val.flatMap(extractStrings);
    if (val && typeof val === 'object') return Object.values(val).flatMap(extractStrings);
    return [];
};





const findMatch = (strings, patterns, label) => {
    for (const str of strings) {
        for (const pattern of patterns) {
            if (pattern.test(str)) return `${label}: matched ${pattern}`;
        }
    }
    return null;
};


const EXCLUDED_PATH_PREFIXES = [
    '/api/payment',
    '/api/gemini',     
];

const isExcluded = (path) =>
    EXCLUDED_PATH_PREFIXES.some((prefix) => path.startsWith(prefix));



const waf = async (req, res, next) => {
    if (isExcluded(req.path)) return next();

    try {
        const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
        const ua = req.headers['user-agent'] || '';
        const url = req.originalUrl || req.url || '';

        
        const bodySize = parseInt(req.headers['content-length'] || '0', 10);
        if (bodySize > MAX_BODY_BYTES) {
            return block(req, res, ip, 'OVERSIZED_BODY', `Body ${bodySize} bytes exceeds limit ${MAX_BODY_BYTES}`);
        }

        
        for (const pattern of SCANNER_UA_PATTERNS) {
            if (pattern.test(ua)) {
                return block(req, res, ip, 'SCANNER_UA', `User-Agent matched: ${pattern}`);
            }
        }

        
        for (const pattern of PATH_TRAVERSAL_PATTERNS) {
            if (pattern.test(url)) {
                return block(req, res, ip, 'PATH_TRAVERSAL', `URL matched: ${pattern}`);
            }
        }

        
        const queryStrings = extractStrings(req.query);
        const bodyStrings  = extractStrings(req.body);
        const allStrings   = [...queryStrings, ...bodyStrings];

        
        const sqliMatch = findMatch(allStrings, SQL_INJECTION_PATTERNS, 'SQLI');
        if (sqliMatch) return block(req, res, ip, 'SQL_INJECTION', sqliMatch);

        
        const ssrfMatch = findMatch(allStrings, SSRF_PATTERNS, 'SSRF');
        if (ssrfMatch) return block(req, res, ip, 'SSRF', ssrfMatch);

        
        const nullMatch = findMatch(allStrings, [NULL_BYTE], 'NULL_BYTE');
        if (nullMatch) return block(req, res, ip, 'NULL_BYTE_INJECTION', nullMatch);

        next();
    } catch (err) {
        
        logger.warn('[WAF] Unexpected error, failing open', { error: err.message, url: req.originalUrl });
        next();
    }
};




const block = async (req, res, ip, rule, detail) => {
    const url = req.originalUrl || req.url;

    logger.warn('[WAF] Request blocked', {
        rule,
        detail,
        ip,
        method: req.method,
        url,
        userAgent: req.headers['user-agent'],
    });

    
    logAudit('waf_block', {
        userId: req.user?._id || null,
        userEmail: req.user?.email || null,
        req,
        status: 'warning',
        metadata: { rule, detail, url },
    }).catch(() => {});

    return res.status(400).json({
        success: false,
        message: 'Request blocked by security policy.',
        code: rule,
    });
};

module.exports = { waf };
