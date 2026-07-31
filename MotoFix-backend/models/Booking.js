const mongoose = require("mongoose");
const { encrypt, decrypt } = require('../utils/fieldEncryption');
const Schema = mongoose.Schema;

const BookingSchema = new Schema(
    {
        customer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        service: { type: Schema.Types.ObjectId, ref: 'Service', required: true },
        bikeModel: { type: String, required: true },
        customerName: { type: String, required: true },
        serviceType: { type: String, required: true },
        status: {
            type: String,
            enum: ['Pending', 'In Progress', 'Completed', 'Cancelled'],
            default: 'Pending'
        },
        date: { type: Date, required: true },
        notes: { type: String, default: '' },
        totalCost: { type: Number, required: true },
        discountApplied: { type: Boolean, default: false },
        discountAmount: { type: Number, default: 0 },
        finalAmount: { type: Number, required: true },
        paymentStatus: {
            type: String,
            enum: ['Pending', 'Paid', 'Failed'],
            default: 'Pending'
        },
        paymentMethod: {
            type: String,
            enum: ['COD', 'Khalti', 'eSewa', 'Not Selected'],
            default: 'Not Selected'
        },
        isPaid: { type: Boolean, default: false },
        pointsAwarded: { type: Number, default: 0 },
        reviewSubmitted: { type: Boolean, default: false },
        archivedByAdmin: {
            type: Boolean,
            default: false
        },
        requestedPickupDropoff: {
            type: Boolean,
            default: false
        },
        pickupAddress: {
            type: String,
            default: ''
        },
        dropoffAddress: {
            type: String,
            default: ''
        },
        pickupCoordinates: {
            lat: { type: Number },
            lng: { type: Number }
        },
        dropoffCoordinates: {
            lat: { type: Number },
            lng: { type: Number }
        },
        pickupDropoffDistance: {
            type: Number,
            default: 0
        },
        pickupDropoffCost: {
            type: Number,
            default: 0
        }
    },
    { timestamps: true }
);

BookingSchema.pre('save', function(next) {
    if (this.pickupAddress) this.pickupAddress = encrypt(this.pickupAddress);
    if (this.dropoffAddress) this.dropoffAddress = encrypt(this.dropoffAddress);
    next();
});

BookingSchema.post('init', function(doc) {
    if (doc.pickupAddress) doc.pickupAddress = decrypt(doc.pickupAddress);
    if (doc.dropoffAddress) doc.dropoffAddress = decrypt(doc.dropoffAddress);
});

module.exports = mongoose.model("Booking", BookingSchema);