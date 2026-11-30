import mongoose from 'mongoose';

const adminSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    index: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  },
  role: {
    type: String,
    enum: ['PLACEMENT_OFFICER', 'SUPER_ADMIN', 'placement_officer', 'super_admin', 'admin'],
    default: 'PLACEMENT_OFFICER',
    required: true,
  },
  accountStatus: {
    type: String,
    enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING'],
    default: 'ACTIVE',
  },
  twoFactorEnabled: {
    type: Boolean,
    default: false,
  },
}, { timestamps: true });

export default mongoose.models.Admin || mongoose.model('Admin', adminSchema);
