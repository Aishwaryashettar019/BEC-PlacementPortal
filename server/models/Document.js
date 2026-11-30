import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    default: null,
    index: true,
  },
  documentType: {
    type: String,
    enum: ['RESUME', 'OFFER_LETTER', 'CERTIFICATE', 'MARKS_CARD', 'OTHER'],
    required: true,
  },
  fileName: {
    type: String,
    required: true,
  },
  filePath: {
    type: String,
    required: true,
  },
  fileUrl: {
    type: String,
  },
  fileSize: {
    type: Number,
    default: 0,
  },
  mimeType: {
    type: String,
    default: 'application/pdf',
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
}, { timestamps: true });

documentSchema.pre('save', function (next) {
  if (this.filePath && !this.fileUrl) {
    this.fileUrl = this.filePath;
  } else if (this.fileUrl && !this.filePath) {
    this.filePath = this.fileUrl;
  }
  next();
});

export default mongoose.models.Document || mongoose.model('Document', documentSchema);
