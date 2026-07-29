










const blacklist = new Map(); 

const pruneInterval = setInterval(() => {
    const now = Date.now();
    for (const [jti, expiry] of blacklist.entries()) {
        if (expiry < now) blacklist.delete(jti);
    }
}, 30 * 60 * 1000);

if (pruneInterval.unref) {
    pruneInterval.unref();
}






const revokeToken = (jti, expInSec) => {
    if (!jti) return;
    const expiryMs = expInSec * 1000; 
    blacklist.set(jti, expiryMs);
};






const isRevoked = (jti) => {
    if (!jti) return false;
    const expiry = blacklist.get(jti);
    if (!expiry) return false;
    
    if (expiry < Date.now()) {
        blacklist.delete(jti);
        return false;
    }
    return true;
};

module.exports = { revokeToken, isRevoked };
