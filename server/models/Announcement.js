import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  type: {
    type: String,
    enum: ['drive', 'announcement', 'reminder', 'training'],
    default: 'announcement',
  },
  targetDepartment: {
    type: String,
    default: 'all',
  },
  date: {
    type: String,
    default: () => new Date().toISOString().split('T')[0],
  },
  postedBy: {
    type: String,
    default: 'TPO Office',
  },
}, { timestamps: true });

export default mongoose.models.Announcement || mongoose.model('Announcement', announcementSchema);
