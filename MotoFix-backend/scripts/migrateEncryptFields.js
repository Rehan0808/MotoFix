// scripts/migrateEncryptFields.js
/**
 * Migration Script: Encrypts existing unencrypted sensitive fields in MongoDB.
 *
 * Scans all User and Booking documents. Any field matching legacy plain text
 * (not in iv:tag:ciphertext format) gets encrypted with AES-256-GCM.
 *
 * Run via: node scripts/migrateEncryptFields.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Booking = require('../models/Booking');
const { isEncrypted } = require('../utils/fieldEncryption');

const migrate = async () => {
    try {
        const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/motofixdb';
        console.log('Connecting to MongoDB at:', mongoURI);
        await mongoose.connect(mongoURI);
        console.log('✅ Connected to MongoDB.');

        // 1. Migrate Users (phone, address)
        const users = await User.find({});
        let encryptedUsersCount = 0;

        for (const user of users) {
            let modified = false;
            // Mark modified if unencrypted so pre('save') hook encrypts it
            if (user.phone && !isEncrypted(user.phone)) {
                user.markModified('phone');
                modified = true;
            }
            if (user.address && !isEncrypted(user.address)) {
                user.markModified('address');
                modified = true;
            }
            if (modified) {
                await user.save();
                encryptedUsersCount++;
            }
        }
        console.log(`✅ Users migration complete: ${encryptedUsersCount} user(s) encrypted.`);

        // 2. Migrate Bookings (pickupAddress, dropoffAddress)
        const bookings = await Booking.find({});
        let encryptedBookingsCount = 0;

        for (const booking of bookings) {
            let modified = false;
            if (booking.pickupAddress && !isEncrypted(booking.pickupAddress)) {
                booking.markModified('pickupAddress');
                modified = true;
            }
            if (booking.dropoffAddress && !isEncrypted(booking.dropoffAddress)) {
                booking.markModified('dropoffAddress');
                modified = true;
            }
            if (modified) {
                await booking.save();
                encryptedBookingsCount++;
            }
        }
        console.log(`✅ Bookings migration complete: ${encryptedBookingsCount} booking(s) encrypted.`);

        console.log('\n🎉 All legacy data successfully encrypted at rest with AES-256-GCM!');
        process.exit(0);
    } catch (err) {
        console.error('❌ Migration failed:', err);
        process.exit(1);
    }
};

migrate();
