import mongoose from 'mongoose';
import crypto from 'crypto';
import { enc, dec } from './crypto.js';
const { Schema, model } = mongoose;

// Sensitive text fields are encrypted at rest (AES-256-GCM) and decrypted transparently when read.
const E = (opts = {}) => ({ type: String, set: (v) => enc(v), get: (v) => dec(v), ...opts });
const hide = (_doc, ret) => { delete ret.passwordHash; delete ret.mfaSecret; delete ret.failedLogins; delete ret.lastTotpStep; delete ret.lockUntil; delete ret.__v; return ret; };
const J = { toJSON: { getters: true, transform: hide }, toObject: { getters: true } };

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: E(),
  passwordHash: { type: String, select: false },
  authProvider: { type: String, enum: ['local', 'google'], default: 'local' },
  googleSub: { type: String, unique: true, sparse: true },
  role: { type: String, enum: ['patient', 'doctor', 'admin'], required: true },
  isActive: { type: Boolean, default: true },
  mustChangePassword: { type: Boolean, default: false },
  failedLogins: { type: Number, default: 0 },
  lockUntil: Date,
  tokenVersion: { type: Number, default: 0 },            // bump to revoke every session of this user
  mfaEnabled: { type: Boolean, default: false },
  mfaSecret: E({ select: false }),
  lastTotpStep: { type: Number, default: 0 },            // blocks reuse of a code
  welcomeEmailSent: { type: Boolean, default: false },
  patientId: { type: String, unique: true, sparse: true },
  specialization: String,
  dob: E(),
  gender: { type: String, maxlength: 20 },
  address: E(), emergencyName: E(), emergencyPhone: E(), allergies: E(), conditions: E(),
}, { timestamps: true, ...J });
userSchema.pre('validate', function (next) {
  if (this.role === 'patient' && !this.patientId) this.patientId = 'PS-' + crypto.randomBytes(5).toString('hex').toUpperCase();
  next();
});

const campSchema = new Schema({
  title: { type: String, required: true, maxlength: 150 }, branch: { type: String, required: true }, city: { type: String, required: true },
  startDate: { type: Date, required: true }, endDate: { type: Date, required: true },
  doctors: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  status: { type: String, enum: ['upcoming', 'ongoing', 'completed', 'cancelled'], default: 'upcoming' },
}, { timestamps: true });

const appointmentSchema = new Schema({
  patient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  doctor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  camp: { type: Schema.Types.ObjectId, ref: 'Camp', required: true },
  date: { type: String, required: true }, slot: { type: String, required: true },
  reason: E({ required: true }),
  status: { type: String, enum: ['booked', 'completed', 'cancelled', 'no-show'], default: 'booked' },
}, { timestamps: true, ...J });
appointmentSchema.index({ doctor: 1, date: 1, slot: 1 }, { unique: true, partialFilterExpression: { status: 'booked' } }); // no double booking

const prescriptionSchema = new Schema({
  appointment: { type: Schema.Types.ObjectId, ref: 'Appointment', required: true, unique: true },
  patient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  doctor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  diagnosis: E({ required: true }),
  medicines: [{ _id: false, name: { type: String, required: true, maxlength: 100 }, dosage: { type: String, maxlength: 50 }, frequency: { type: String, maxlength: 50 }, duration: { type: String, maxlength: 50 } }],
  advice: E({ default: '' }),
}, { timestamps: true, ...J });

const notificationSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, maxlength: 120 }, body: { type: String, maxlength: 300, default: '' }, read: { type: Boolean, default: false },
}, { timestamps: { createdAt: true, updatedAt: false } });

const medicineSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 }, unit: { type: String, default: 'units', maxlength: 20 },
  batch: { type: String, maxlength: 40 }, stock: { type: Number, required: true, min: 0 }, lowStockThreshold: { type: Number, default: 20, min: 0 }, expiryDate: Date,
}, { timestamps: true });
const stockTxSchema = new Schema({
  medicine: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true }, delta: { type: Number, required: true },
  reason: { type: String, required: true, maxlength: 200 }, by: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: { createdAt: true, updatedAt: false } });

// Append-only, hash-chained audit log (each entry commits to the one before it)
const auditSchema = new Schema({
  actor: String, action: { type: String, required: true }, target: String, outcome: { type: String, enum: ['success', 'failure'], default: 'success' },
  ip: String, ts: { type: Number, required: true }, prevHash: { type: String, required: true }, hash: { type: String, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });
auditSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace', 'deleteOne', 'deleteMany', 'findOneAndDelete'], function () { throw new Error('Audit log is append-only'); });
auditSchema.pre('save', function (next) { if (!this.isNew) return next(new Error('Audit log is append-only')); next(); });

export const User = model('User', userSchema);
const adminInviteSchema = new Schema({
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });
export const AdminInvite = model('AdminInvite', adminInviteSchema);
export const Camp = model('Camp', campSchema);
export const Appointment = model('Appointment', appointmentSchema);
export const Prescription = model('Prescription', prescriptionSchema);
export const Notification = model('Notification', notificationSchema);
export const Medicine = model('Medicine', medicineSchema);
export const StockTransaction = model('StockTransaction', stockTxSchema);
export const AuditLog = model('AuditLog', auditSchema);
