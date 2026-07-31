// models/User.js
const mongoose = require("mongoose");
const { encrypt, decrypt } = require('../utils/fieldEncryption');

const Schema = mongoose.Schema;

const UserSchema = new Schema(
    {
        fullName: {
            type: String,
            required: true
        },
        email: {
            type: String,
            required: true,
            unique: true
        },
        password: {
            type: String,
            required: true
        },
        role: {
            type: String,
            default: "normal" // 'normal' or 'admin'
        },
        phone: {
            type: String,
            default: ""
        },
        address: {
            type: String,
            default: ""
        },
        profilePicture: {
            type: String,
            default: ""
        },
        loyaltyPoints: {
            type: Number,
            default: 0
        },
        passwordHistory: {
            type: [String],
            default: []
        },
        lastPasswordChange: {
            type: Date,
            default: Date.now
        },

        // ── Brute-force / account lockout ─────────────────────────────────────
        loginAttempts: {
            type: Number,
            default: 0
        },
        lockUntil: {
            type: Date,
            default: null
        },

        // ── Email OTP 2FA ──────────────────────────────────────────────────────
        emailOTP: {
            type: String,       // bcrypt hash of the 6-digit OTP
            default: null
        },
        emailOTPExpiry: {
            type: Date,
            default: null
        },

        // ── TOTP 2FA (Google Authenticator) ───────────────────────────────────
        twoFactorEnabled: {
            type: Boolean,
            default: false
        },
        twoFactorSecret: {
            type: String,       // encrypted speakeasy secret (base32)
            default: null
        },
        twoFactorTempSecret: {
            type: String,       // temp secret before user verifies setup
            default: null
        },

        // ── Session Fingerprint (Request Fingerprinting guard) ─────────────────
        sessionFingerprint: {
            type: String,
            default: null,
            select: false    // never returned in query results unless explicitly requested
        }
    },
    { timestamps: true }
);

// ── Virtual: is the account currently locked? ─────────────────────────────────
UserSchema.virtual('isLocked').get(function () {
    return this.lockUntil && this.lockUntil > Date.now();
});

// ── Field-level Encryption: phone + address ───────────────────────────────────
// Encrypt on save (only if FIELD_ENCRYPTION_KEY is configured)
UserSchema.pre('save', function (next) {
    if (!process.env.FIELD_ENCRYPTION_KEY) return next();
    try {
        if (this.isModified('phone') && this.phone)     this.phone   = encrypt(this.phone);
        if (this.isModified('address') && this.address) this.address = encrypt(this.address);
    } catch (err) {
        // Encryption errors must not block saves — log and continue
        console.error('[UserModel] Field encryption error:', err.message);
    }
    next();
});

// Decrypt after any find/findOne/findById
const decryptUserFields = function (docs) {
    if (!process.env.FIELD_ENCRYPTION_KEY) return;
    const arr = Array.isArray(docs) ? docs : [docs];
    for (const doc of arr) {
        if (!doc) continue;
        if (doc.phone)   doc.phone   = decrypt(doc.phone);
        if (doc.address) doc.address = decrypt(doc.address);
    }
};

UserSchema.post('find', decryptUserFields);
UserSchema.post('findOne', decryptUserFields);
UserSchema.post('findOneAndUpdate', decryptUserFields);

module.exports = mongoose.model("User", UserSchema);