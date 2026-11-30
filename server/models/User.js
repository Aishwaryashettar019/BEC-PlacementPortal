import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    unique: true,
    sparse: true,
    lowercase: true,
    trim: true,
    index: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  },
  usn: {
    type: String,
    uppercase: true,
    trim: true,
    default: '',
    index: true,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  role: {
    type: String,
    enum: ['STUDENT', 'PLACEMENT_OFFICER', 'SUPER_ADMIN', 'student', 'placement_officer', 'super_admin', 'admin'],
    default: 'STUDENT',
    required: true,
  },
  department: {
    type: String,
    default: 'Information Science & Engineering',
  },
  phone: {
    type: String,
    default: '',
  },
  avatar: {
    type: String,
    default: '/bec_logo_emblem.png',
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
  twoFactorSecret: {
    type: String,
    default: null,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  resetPasswordToken: {
    type: String,
    default: null,
  },
  resetPasswordExpires: {
    type: Date,
    default: null,
  },
  lastLogin: {
    type: Date,
    default: null,
  }
}, { timestamps: true });

// Ensure username is synced before save if empty
userSchema.pre('save', function (next) {
  if (!this.username) {
    this.username = (this.email || this.usn || this._id.toString()).toLowerCase();
  }
  next();
});

// Sanitize user JSON to NEVER expose passwordHash, 2FA secrets, or reset tokens
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.twoFactorSecret;
  delete obj.resetPasswordToken;
  delete obj.resetPasswordExpires;
  delete obj.activationToken;
  delete obj.activationExpires;
  return obj;
};

export default mongoose.models.User || mongoose.model('User', userSchema);
