






const express = require('express');
const router  = express.Router();
const { authenticateUser } = require('../../middlewares/authorizedUser');
const {
    setup2FA,
    verify2FASetup,
    disable2FA,
    verifyTOTPLogin
} = require('../../controllers/twoFactorController');
const { exportUserData } = require('../../controllers/user/dataExportController');


router.post('/2fa/setup',   authenticateUser, setup2FA);
router.post('/2fa/verify',  authenticateUser, verify2FASetup);
router.post('/2fa/disable', authenticateUser, disable2FA);


router.post('/2fa/login',   verifyTOTPLogin);


router.get('/export-data',  authenticateUser, exportUserData);

module.exports = router;
