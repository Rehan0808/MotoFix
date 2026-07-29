
const express = require("express");
const router  = express.Router();
const {
    registerUser,
    loginUser,
    verifyOTP,
    logoutUser,
    sendResetLink,
    resetPassword,
    getCaptcha
} = require("../controllers/userController");


router.get("/captcha",      getCaptcha);
router.post("/register",    registerUser);
router.post("/login",       loginUser);


router.post("/verify-otp",  verifyOTP);


router.post("/logout",      logoutUser);


router.post("/forgot-password",         sendResetLink);
router.post("/reset-password/:token",   resetPassword);

module.exports = router;
