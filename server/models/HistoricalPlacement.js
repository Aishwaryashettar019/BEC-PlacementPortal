import mongoose from 'mongoose';

const historicalPlacementSchema = new mongoose.Schema({
  academicYear: {
    type: String,
    required: true, // e.g. '2023-24', '2024-25', '2025-26', '2026-27'
  },
  batchYear: {
    type: Number,
    required: true, // e.g. 2026
  },
  companyName: {
    type: String,
    required: true,
  },
  studentName: {
    type: String,
    default: '',
  },
  usn: {
    type: String,
    default: '',
  },
  department: {
    type: String,
    required: true,
  },
  packageLpa: {
    type: Number,
    required: true,
  },
  jobRole: {
    type: String,
    default: 'Software Engineer',
  },
  placementType: {
    type: String,
    enum: ['Campus Drive', 'Pool Drive', 'Off Campus', 'Internship Cum PPO'],
    default: 'Campus Drive',
  },
  isPublicDisplayApproved: {
    type: Boolean,
    default: true,
  },
}, { timestamps: true });

export default mongoose.models.HistoricalPlacement || mongoose.model('HistoricalPlacement', historicalPlacementSchema);
