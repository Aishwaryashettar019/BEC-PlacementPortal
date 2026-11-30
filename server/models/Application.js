import mongoose from 'mongoose';

const applicationSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true,
    index: true,
  },
  placementDriveId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PlacementDrive',
    required: true,
    index: true,
  },
  driveId: {
    type: String,
  },
  studentName: {
    type: String,
    default: '',
  },
  usn: {
    type: String,
    uppercase: true,
    default: '',
  },
  department: {
    type: String,
    default: '',
  },
  cgpa: {
    type: Number,
    default: 0,
  },
  companyName: {
    type: String,
    default: '',
  },
  jobTitle: {
    type: String,
    default: '',
  },
  collegeEmail: {
    type: String,
    lowercase: true,
    default: '',
  },
  email: {
    type: String,
    lowercase: true,
    default: '',
  },
  applicationDate: {
    type: String,
    default: () => new Date().toISOString().split('T')[0],
  },
  appliedDate: {
    type: String,
    default: () => new Date().toISOString().split('T')[0],
  },
  currentStage: {
    type: String,
    enum: [
      'APPLIED', 'SHORTLISTED', 'ASSESSMENT', 'TECHNICAL_INTERVIEW',
      'HR_INTERVIEW', 'SELECTED', 'OFFER_RECEIVED', 'PLACED', 'REJECTED', 'WITHDRAWN'
    ],
    default: 'APPLIED',
  },
  status: {
    type: String,
    enum: [
      'APPLIED', 'SHORTLISTED', 'ASSESSMENT', 'TECHNICAL_INTERVIEW',
      'HR_INTERVIEW', 'SELECTED', 'OFFER_RECEIVED', 'PLACED', 'REJECTED', 'WITHDRAWN',
      'Applied', 'Shortlisted', 'Online Test', 'Technical Interview', 'HR Interview', 'Selected', 'Rejected'
    ],
    default: 'APPLIED',
  },
  remarks: {
    type: String,
    default: 'Application submitted successfully.',
  },
  stageHistory: [{
    stage: { type: String, required: true },
    updatedBy: { type: String, default: 'System' },
    date: { type: String, default: () => new Date().toISOString() },
    remarks: { type: String, default: '' },
  }],
}, { timestamps: true });

// Compound unique index on studentId + placementDriveId
applicationSchema.index({ studentId: 1, placementDriveId: 1 }, { unique: true });

applicationSchema.pre('save', function (next) {
  if (this.placementDriveId && !this.driveId) {
    this.driveId = this.placementDriveId.toString();
  }
  if (this.applicationDate && !this.appliedDate) {
    this.appliedDate = this.applicationDate;
  } else if (this.appliedDate && !this.applicationDate) {
    this.applicationDate = this.appliedDate;
  }
  next();
});

export default mongoose.models.Application || mongoose.model('Application', applicationSchema);
