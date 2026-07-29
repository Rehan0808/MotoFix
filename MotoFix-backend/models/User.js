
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
            default: "normal" 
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

        
        loginAttempts: {
            type: Number,
            default: 0
        },
        lockUntil: {
            type: Date,
            default: null
        },

        
        emailOTP: {
            type: String,       
            default: null
        },
        emailOTPExpiry: {
            type: Date,
            default: null
        },

        
        twoFactorEnabled: {
            type: Boolean,
            default: false
        },
        twoFactorSecret: {
            type: String,       
            default: null
        },
        twoFactorTempSecret: {
            type: String,       
            default: null
        },

        
        sessionFingerprint: {
            type: String,
            default: null,
            select: false    
        }
    },
    { timestamps: true }
);


UserSchema.virtual('isLocked').get(function () {
    return this.lockUntil && this.lockUntil > Date.now();
});



UserSchema.pre('save', function (next) {
    if (!process.env.FIELD_ENCRYPTION_KEY) return next();
    try {
        if (this.isModified('phone') && this.phone)     this.phone   = encrypt(this.phone);
        if (this.isModified('address') && this.address) this.address = encrypt(this.address);
    } catch (err) {
        
        console.error('[UserModel] Field encryption error:', err.message);
    }
    next();
});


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