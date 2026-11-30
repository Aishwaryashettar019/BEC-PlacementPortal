import mongoose from 'mongoose';

// BEC Placement Policy Slot Definitions
// Slot 1: Super Dream (CTC ≥ 8 LPA)
// Slot 2: Dream (5.5 ≤ CTC ≤ 7.99 LPA)
// Slot 3: Standard (3.0 ≤ CTC ≤ 5.49 LPA)
// Slot 4: Core/Product Company (Any CTC)

const SLOT_LABELS = {
  1: 'Super Dream',
  2: 'Dream',
  3: 'Standard',
  4: 'Core / Product'
};

function autoAssignSlot(ctc) {
  if (ctc >= 8) return 1;
  if (ctc >= 5.5) return 2;
  if (ctc >= 3.0) return 3;
  return 4;
}

const placementDriveSchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    default: null,
  },
  companyName: {
    type: String,
    required: true,
    trim: true,
  },
  companyLogo: {
    type: String,
    default: 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=100',
  },
  jobRole: {
    type: String,
    required: true,
    default: 'Software Engineer',
    trim: true,
  },
  jobTitle: {
    type: String,
    trim: true,
  },
  jobDescription: {
    type: String,
    default: '',
  },
  ctc: {
    type: Number,
    min: 0,
  },
  packageLpa: {
    type: Number,
    min: 0,
  },
  location: {
    type: String,
    default: 'Bengaluru',
  },
  driveDate: {
    type: String,
    required: true,
  },
  applicationDeadline: {
    type: String,
  },
  deadline: {
    type: String,
  },
  eligibleDepartments: [{
    type: String,
  }],
  eligibleBranches: [{
    type: String,
  }],
  minimumCGPA: {
    type: Number,
    default: 6.0,
    min: 0,
    max: 10,
  },
  minCgpa: {
    type: Number,
    default: 6.0,
  },
  maximumBacklogs: {
    type: Number,
    default: 0,
    min: 0,
  },
  maxBacklogs: {
    type: Number,
    default: 0,
  },
  // Placement Policy: Slot System
  slot: {
    type: Number,
    enum: [1, 2, 3, 4],
    default: 3,
  },
  slotLabel: {
    type: String,
    enum: ['Super Dream', 'Dream', 'Standard', 'Core / Product'],
    default: 'Standard',
  },
  // Additional eligibility: minimum academic percentages
  minTenthPercentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  minTwelfthPercentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  requiredSkills: [{
    type: String,
  }],
  graduationYear: {
    type: Number,
    default: 2028,
  },
  passoutYear: {
    type: Number,
    default: 2028,
  },
  vacancies: {
    type: Number,
    default: 10,
  },
  selectionProcess: [{
    type: String,
  }],
  status: {
    type: String,
    enum: ['DRAFT', 'OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED', 'Active', 'Completed', 'Upcoming', 'Cancelled'],
    default: 'OPEN',
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  postedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  description: {
    type: String,
    default: '',
  },
}, { timestamps: true });

placementDriveSchema.pre('save', function (next) {
  if (this.jobRole && !this.jobTitle) {
    this.jobTitle = this.jobRole;
  } else if (this.jobTitle && !this.jobRole) {
    this.jobRole = this.jobTitle;
  }
  if (this.ctc !== undefined && this.packageLpa === undefined) {
    this.packageLpa = this.ctc;
  } else if (this.packageLpa !== undefined && this.ctc === undefined) {
    this.ctc = this.packageLpa;
  }
  if (this.applicationDeadline && !this.deadline) {
    this.deadline = this.applicationDeadline;
  } else if (this.deadline && !this.applicationDeadline) {
    this.applicationDeadline = this.deadline;
  }
  if (this.minimumCGPA !== undefined && this.minCgpa === undefined) {
    this.minCgpa = this.minimumCGPA;
  }
  if (this.maximumBacklogs !== undefined && this.maxBacklogs === undefined) {
    this.maxBacklogs = this.maximumBacklogs;
  }
  if (this.graduationYear !== undefined && this.passoutYear === undefined) {
    this.passoutYear = this.graduationYear;
  }
  if (this.createdBy && !this.postedBy) {
    this.postedBy = this.createdBy;
  } else if (this.postedBy && !this.createdBy) {
    this.createdBy = this.postedBy;
  }
  if (this.jobDescription && !this.description) {
    this.description = this.jobDescription;
  }
  // Auto-assign slot from CTC if not explicitly set
  const ctcVal = this.packageLpa || this.ctc || 0;
  if (!this.slot || this.isModified('packageLpa') || this.isModified('ctc')) {
    this.slot = autoAssignSlot(ctcVal);
  }
  this.slotLabel = SLOT_LABELS[this.slot] || 'Standard';
  next();
});

export { SLOT_LABELS, autoAssignSlot };
export default mongoose.models.PlacementDrive || mongoose.model('PlacementDrive', placementDriveSchema);

