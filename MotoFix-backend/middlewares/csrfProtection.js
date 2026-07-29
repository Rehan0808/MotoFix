

















const { doubleCsrf } = require('csrf-csrf');

const {
    generateCsrfToken,      
    doubleCsrfProtection,   
} = doubleCsrf({
    getSecret: () => process.env.SECRET,
    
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
