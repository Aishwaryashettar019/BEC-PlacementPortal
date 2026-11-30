import mongoose from 'mongoose';

const recruitmentStageSchema = new mongoose.Schema({
  applicationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Application',
    required: true,
    index: true,
  },
  stage: {
    type: String,
    enum: [
      'APPLIED', 'SHORTLISTED', 'ASSESSMENT', 'TECHNICAL_INTERVIEW',
      'HR_INTERVIEW', 'SELECTED', 'OFFER_RECEIVED', 'REJECTED', 'WITHDRAWN'
    ],
    required: true,
  },
  status: {
    type: String,
    enum: ['PENDING', 'SCHEDULED', 'PASSED', 'FAILED', 'SKIPPED', 'COMPLETED'],
    default: 'PENDING',
  },
  scheduledDate: {
    type: Date,
    default: null,
  },
  remarks: {
    type: String,
    default: '',
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
}, { timestamps: true });

export default mongoose.models.RecruitmentStage || mongoose.model('RecruitmentStage', recruitmentStageSchema);
