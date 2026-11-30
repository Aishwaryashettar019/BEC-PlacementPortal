import mongoose from 'mongoose';

const addressSchema = new mongoose.Schema({
  houseBuilding: { type: String, default: '' },
  street: { type: String, default: '' },
  area: { type: String, default: '' },
  townCity: { type: String, default: '' },
  taluk: { type: String, default: '' },
  district: { type: String, default: '' },
  state: { type: String, default: 'Karnataka' },
  country: { type: String, default: 'India' },
  pincode: { type: String, default: '' },
}, { _id: false });

const nativePlaceSchema = new mongoose.Schema({
  nativePlace: { type: String, default: '' },
  taluk: { type: String, default: '' },
  district: { type: String, default: '' },
  state: { type: String, default: 'Karnataka' },
  pincode: { type: String, default: '' },
}, { _id: false });

const studentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    index: true,
  },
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
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  },
  email: {
    type: String,
    lowercase: true,
    trim: true,
    index: true,
  },
  phone: {
    type: String,
    default: '',
  },
  studentMobile: {
    type: String,
    default: '',
  },
  personalEmail: {
    type: String,
    lowercase: true,
    trim: true,
    default: '',
  },
  alternativeEmail: {
    type: String,
    lowercase: true,
    trim: true,
    default: '',
  },
  bio: {
    type: String,
    default: '',
  },
  linkedin: {
    type: String,
    default: '',
  },
  github: {
    type: String,
    default: '',
  },
  portfolioUrl: {
    type: String,
    default: '',
  },
  department: {
    type: String,
    required: true,
    default: 'Information Science & Engineering',
  },
  branch: {
    type: String,
    default: '',
  },
  batch: {
    type: Number,
    default: 2028,
  },
  academicYear: {
    type: String,
    default: '2026-27',
  },
  year: {
    type: Number,
    default: 4,
  },
  semester: {
    type: Number,
    default: 7,
  },
  currentSemester: {
    type: Number,
    default: 7,
  },
  cgpa: {
    type: Number,
    default: 0,
    min: 0,
    max: 10,
  },
  tenthPercentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  twelfthPercentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  diplomaPercentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  backlogs: {
    type: Number,
    default: 0,
    min: 0,
  },
  activeBacklogs: {
    type: Number,
    default: 0,
    min: 0,
  },
  currentBacklogs: {
    type: Number,
    default: 0,
    min: 0,
  },
  previousBacklogs: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalHistoryBacklogs: {
    type: Number,
    default: 0,
    min: 0,
  },
  skills: [{
    type: String,
  }],
  certifications: [{
    title: { type: String, default: '' },
    issuer: { type: String, default: '' },
    date: { type: String, default: '' },
    url: { type: String, default: '' },
  }],
  projects: [{
    title: { type: String, default: '' },
    description: { type: String, default: '' },
    techStack: [{ type: String }],
    url: { type: String, default: '' },
  }],
  internships: [{
    company: { type: String, default: '' },
    role: { type: String, default: '' },
    duration: { type: String, default: '' },
    description: { type: String, default: '' },
  }],
  resume: {
    type: String,
    default: '',
  },
  resumeName: {
    type: String,
    default: '',
  },
  resumeUrl: {
    type: String,
    default: '',
  },
  resumeFileSize: {
    type: Number,
    default: 0,
  },
  resumeUpdatedAt: {
    type: Date,
    default: null,
  },
  resumeDocumentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document',
    default: null,
  },
  placementStatus: {
    type: String,
    enum: [
      'NOT_PLACED', 'ELIGIBLE', 'APPLIED', 'SHORTLISTED', 'ASSESSMENT',
      'TECHNICAL_INTERVIEW', 'HR_INTERVIEW', 'SELECTED', 'OFFER_RECEIVED',
      'PLACED', 'REJECTED', 'WITHDRAWN',
      'Not Placed', 'Placed', 'Selected / Offer Received', 'Not Eligible', 'Unplaced'
    ],
    default: 'NOT_PLACED',
  },
  placedCompany: {
    type: String,
    default: '',
  },
  placedRole: {
    type: String,
    default: '',
  },
  placedPackage: {
    type: Number,
    default: 0,
    min: 0,
  },
  placedSlot: {
    type: Number,
    enum: [0, 1, 2, 3, 4],
    default: 0,
  },
  placementDate: {
    type: String,
    default: '',
  },
  offerStatus: {
    type: String,
    default: '',
  },
  accountStatus: {
    type: String,
    enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING'],
    default: 'ACTIVE',
  },
  verificationStatus: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'TPO_REVIEW'],
    default: 'APPROVED',
  },
  verificationMethod: {
    type: String,
    enum: ['AUTOMATIC', 'MANUAL'],
    default: 'AUTOMATIC',
  },
  verifiedBy: {
    type: String,
    default: 'SYSTEM',
  },
  verifiedAt: {
    type: Date,
    default: Date.now,
  },
  verificationScore: {
    type: Number,
    default: 100,
    min: 0,
    max: 100,
  },
  mismatchFields: [{
    field: { type: String },
    official: { type: mongoose.Schema.Types.Mixed },
    submitted: { type: mongoose.Schema.Types.Mixed },
    reason: { type: String, default: '' },
  }],
  registrationSource: {
    type: String,
    enum: ['SELF_REGISTERED', 'TPO_REGISTERED', 'EXCEL_IMPORTED', 'SYSTEM_SEEDED'],
    default: 'SELF_REGISTERED',
  },
  registeredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  lastLogin: {
    type: Date,
    default: null,
  },
  gender: {
    type: String,
    enum: ['Male', 'Female', 'Other'],
    default: 'Male',
  },
  dob: {
    type: String,
    default: '',
  },
  parentMobile: {
    type: String,
    default: '',
  },
  permanentAddress: {
    type: addressSchema,
    default: () => ({}),
  },
  nativePlace: {
    type: nativePlaceSchema,
    default: () => ({}),
  },
  avatar: {
    type: String,
    default: '',
  },
}, { timestamps: true });

// Pre-validate sync for USN and email aliases
studentSchema.pre('validate', function (next) {
  if (this.USN && !this.usn) {
    this.usn = this.USN;
  } else if (this.usn && !this.USN) {
    this.USN = this.usn;
  }
  if (this.collegeEmail && !this.email) {
    this.email = this.collegeEmail;
  } else if (this.email && !this.collegeEmail) {
    this.collegeEmail = this.email;
  }
  next();
});

// Pre-save sync for USN and email aliases
studentSchema.pre('save', function (next) {
  if (this.USN && !this.usn) {
    this.usn = this.USN;
  } else if (this.usn && !this.USN) {
    this.USN = this.usn;
  }
  if (this.collegeEmail && !this.email) {
    this.email = this.collegeEmail;
  } else if (this.email && !this.collegeEmail) {
    this.collegeEmail = this.email;
  }
  if (this.activeBacklogs !== undefined && this.currentBacklogs === undefined) {
    this.currentBacklogs = this.activeBacklogs;
  }
  if (this.semester !== undefined && this.currentSemester === undefined) {
    this.currentSemester = this.semester;
  }
  if (this.resume && !this.resumeUrl) {
    this.resumeUrl = this.resume;
  }
  next();
});

studentSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.resetPasswordToken;
  delete obj.resetPasswordExpires;
  return obj;
};

export default mongoose.models.Student || mongoose.model('Student', studentSchema);
