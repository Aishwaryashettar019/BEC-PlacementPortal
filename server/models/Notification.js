import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    index: true,
  },
  recipientUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    index: true,
  },
  recipientRole: {
    type: String,
    enum: ['SUPER_ADMIN', 'PLACEMENT_OFFICER', 'STUDENT', 'ALL', 'all', 'student', 'admin'],
    default: 'ALL',
    index: true,
  },
  title: {
    type: String,
    required: true,
    trim: true,
  },
  message: {
    type: String,
    required: true,
    trim: true,
  },
  type: {
    type: String,
    enum: ['DRIVE', 'APPLICATION', 'APPLICATION_SUBMITTED', 'APPLICATION_UPDATE', 'STAGE_UPDATE', 'PLACEMENT', 'SYSTEM', 'announcement', 'drive'],
    default: 'SYSTEM',
  },
  isRead: {
    type: Boolean,
    default: false,
  },
  link: {
    type: String,
    default: '',
  },
  date: {
    type: String,
    default: () => new Date().toISOString().split('T')[0],
  },
  emailSent: {
    type: Boolean,
    default: false,
  },
  emailSentAt: {
    type: Date,
    default: null,
  },
  emailError: {
    type: String,
    default: null,
  },
}, { timestamps: true });

notificationSchema.pre('save', function (next) {
  if (this.userId && !this.recipientUser) {
    this.recipientUser = this.userId;
  } else if (this.recipientUser && !this.userId) {
    this.userId = this.recipientUser;
  }
  next();
});

export default mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
