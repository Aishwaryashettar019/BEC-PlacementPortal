import mongoose from 'mongoose';

const placementSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true,
    index: true,
  },
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true,
    index: true,
  },
  placementDriveId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PlacementDrive',
    default: null,
  },
  driveId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PlacementDrive',
    default: null,
  },
  jobRole: {
    type: String,
    required: true,
    trim: true,
  },
  ctc: {
    type: Number,
    required: true,
    min: 0,
  },
  packageLpa: {
    type: Number,
    min: 0,
  },
  employmentType: {
    type: String,
    enum: ['Full-Time', 'Internship + PPO', 'Contractual', 'Part-Time', 'FULL_TIME', 'INTERNSHIP'],
    default: 'Full-Time',
  },
  location: {
    type: String,
    default: 'Bengaluru',
  },
  placementDate: {
    type: String,
    default: () => new Date().toISOString().split('T')[0],
  },
  offerDate: {
    type: String,
    default: '',
  },
  joiningDate: {
    type: String,
    default: '',
  },
  offerStatus: {
    type: String,
    enum: ['OFFER_RECEIVED', 'OFFER_ACCEPTED', 'JOINED', 'DECLINED', 'PENDING', 'ACCEPTED', 'ACTIVE'],
    default: 'OFFER_RECEIVED',
  },
  placementType: {
    type: String,
    enum: ['On-Campus', 'Off-Campus', 'Pool Drive', 'Joint Campus', 'ON_CAMPUS', 'OFF_CAMPUS'],
    default: 'On-Campus',
  },
  offerLetter: {
    type: String,
    default: '',
  },
  offerLetterUrl: {
    type: String,
    default: '',
  },
  remarks: {
    type: String,
    default: '',
  },
  confirmedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
}, { timestamps: true });

// Sync aliases pre-save
placementSchema.pre('save', function (next) {
  if (this.ctc !== undefined && this.packageLpa === undefined) {
    this.packageLpa = this.ctc;
  } else if (this.packageLpa !== undefined && this.ctc === undefined) {
    this.ctc = this.packageLpa;
  }
  if (this.placementDriveId && !this.driveId) {
    this.driveId = this.placementDriveId;
  } else if (this.driveId && !this.placementDriveId) {
    this.placementDriveId = this.driveId;
  }
  if (this.confirmedBy && !this.createdBy) {
    this.createdBy = this.confirmedBy;
  } else if (this.createdBy && !this.confirmedBy) {
    this.confirmedBy = this.createdBy;
  }
  if (this.offerLetter && !this.offerLetterUrl) {
    this.offerLetterUrl = this.offerLetter;
  } else if (this.offerLetterUrl && !this.offerLetter) {
    this.offerLetter = this.offerLetterUrl;
  }
  next();
});

export default mongoose.models.Placement || mongoose.model('Placement', placementSchema);
