
const User = require('../../models/User');
const { logAudit } = require('../../middlewares/auditLogger');





const ALLOWED_PROFILE_FIELDS = ['fullName', 'phone', 'address'];

const getUserProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select(
            '-password -passwordHistory -emailOTP -emailOTPExpiry -twoFactorSecret -twoFactorTempSecret -loginAttempts -lockUntil'
        );
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        res.json({ success: true, data: user });
    } catch (error) {
        console.error('Get Profile Error:', error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
};

const updateUserProfile = async (req, res) => {
    try {
        
        
        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        
        if (req.body.email !== undefined) {
            const trimmedEmail = req.body.email.trim().toLowerCase();
            if (trimmedEmail !== user.email.toLowerCase()) {
                const existingUser = await User.findOne({ email: trimmedEmail });
                if (existingUser) {
                    return res.status(400).json({ success: false, message: 'Email address is already in use.' });
                }
            }
        }

        
        
        const updates = {};
        for (const field of ALLOWED_PROFILE_FIELDS) {
            if (req.body[field] !== undefined) {
                let val = req.body[field];
                if (typeof val === 'string') {
                    
                    val = val
                        .replace(/<[^>]*>/g, '')
                        .replace(/(javascript|data|vbscript):/gi, '')
                        .replace(/\bon[a-z]+\s*=/gi, 'x-on=');
                }
                updates[field] = val;
            }
        }

        
        if (updates.fullName !== undefined) {
            const nameDangerRegex = /[<>'"`;|&${}\\()]/;
            if (nameDangerRegex.test(updates.fullName) || updates.fullName.length > 100 || updates.fullName.trim().length < 2) {
                return res.status(400).json({ success: false, message: 'Invalid full name.' });
            }
            user.fullName = updates.fullName.trim();
        }

        if (updates.phone !== undefined) {
            const phoneRegex = /^[+\d\s\-()]{7,20}$/;
            if (updates.phone && !phoneRegex.test(updates.phone)) {
                return res.status(400).json({ success: false, message: 'Invalid phone number format.' });
            }
            user.phone = updates.phone;
        }

        if (updates.address !== undefined) {
            if (updates.address.length > 500) {
                return res.status(400).json({ success: false, message: 'Address is too long.' });
            }
            user.address = updates.address;
        }

        
        if (req.file) {
            user.profilePicture = req.file.path.replace(/\\/g, "/");
        }

        await user.save();

        await logAudit('profile_updated', {
            userId: user._id,
            userEmail: user.email,
            req,
            status: 'success',
            metadata: { updatedFields: Object.keys(updates) }
        });

        
        const userResponse = user.toObject();
        const sensitiveFields = [
            'password', 'passwordHistory', 'emailOTP', 'emailOTPExpiry',
            'twoFactorSecret', 'twoFactorTempSecret', 'loginAttempts', 'lockUntil'
        ];
        sensitiveFields.forEach(f => delete userResponse[f]);

        res.json({ success: true, data: userResponse, message: "Profile updated successfully." });

    } catch (error) {
        console.error('Update Profile Error:', error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
};

module.exports = { getUserProfile, updateUserProfile };