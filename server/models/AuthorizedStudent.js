import mongoose from 'mongoose';

const authorizedStudentSchema = new mongoose.Schema({
  USN: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
    index: true,
  },
  usn: {
    type: String,
    uppercase: true,
    trim: true,
    index: true,
  },
  fullName: {
    type: String,
    required: true,
    trim: true,
  },
  collegeEmail: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  department: {
    type: String,
    default: 'Information Science & Engineering',
  },
  batch: {
    type: Number,
    default: 2028,
  },
  cgpa: {
    type: Number,
    default: null,
  },
  semester: {
    type: Number,
    default: null,
  },
  registrationAllowed: {
    type: Boolean,
    default: true,
  },
  registered: {
    type: Boolean,
    default: false,
  },
  isRegistered: {
    type: Boolean,
    default: false,
  },
}, { timestamps: true });

authorizedStudentSchema.pre('save', function (next) {
  if (this.USN && !this.usn) {
    this.usn = this.USN;
  } else if (this.usn && !this.USN) {
    this.USN = this.usn;
  }
  if (this.registered !== undefined) {
    this.isRegistered = this.registered;
  } else if (this.isRegistered !== undefined) {
    this.registered = this.isRegistered;
  }
  next();
});

export default mongoose.models.AuthorizedStudent || mongoose.model('AuthorizedStudent', authorizedStudentSchema);
