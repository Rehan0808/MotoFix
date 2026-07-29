















const SHELL_DANGER_REGEX = /[`|;&$><!\n\r\x00%{}\\]/g;



const NOSQL_OP_REGEX = /^\$|^\{.*\$.*\}/;










const deepSanitize = (obj, depth = 0) => {
    
    
    if (depth > 10) return {};

    if (obj === null || obj === undefined) return obj;

    if (Array.isArray(obj)) {
        return obj.map(item => deepSanitize(item, depth + 1));
    }

    if (typeof obj === 'object') {
        const cleaned = {};
        for (const key of Object.keys(obj)) {
            
            if (key.startsWith('$')) {
                continue; 
            }
            
            if (key.includes('.')) {
                continue;
            }
            
            
            const lowerKey = key.toLowerCase();
            if (
                lowerKey.includes('password') || 
                lowerKey.includes('token') || 
                lowerKey.includes('otp') || 
                lowerKey.includes('captcha') || 
                lowerKey.includes('secret')
            ) {
                cleaned[key] = obj[key];
            } else {
                cleaned[key] = deepSanitize(obj[key], depth + 1);
            }
        }
        return cleaned;
    }

    if (typeof obj === 'string') {
        let val = obj;

        
        
        if (NOSQL_OP_REGEX.test(val.trim())) {
            return ''; 
        }

        
        val = val.replace(SHELL_DANGER_REGEX, '');

        
        val = val.replace(/\s{2,}/g, ' ').trim();

        return val;
    }

    
    return obj;
};




const sanitizeRequest = (req, res, next) => {
    if (req.body)   req.body   = deepSanitize(req.body);
    if (req.query)  req.query  = deepSanitize(req.query);
    if (req.params) req.params = deepSanitize(req.params);
    next();
};
















const escapeRegex = (str) => {
    if (typeof str !== 'string') return '';
    
    const capped = str.slice(0, 100);
    
    return capped.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

module.exports = { sanitizeRequest, escapeRegex };
