import mongoose from 'mongoose';

const facultySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  facultyId: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  designation: {
    type: String,
    default: 'Assistant Professor',
  },
  department: {
    type: String,
    required: true,
    default: 'Information Science & Engineering',
  },
  qualification: {
    type: String,
    default: 'M.Tech, Ph.D',
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  mobile: {
    type: String,
    default: '',
  },
  role: {
    type: String,
    enum: ['Placement Officer', 'Training & Placement Coordinator', 'Department Placement Coordinator', 'Faculty Coordinator', 'Placement Cell Administrator'],
    default: 'Department Placement Coordinator',
  },
  avatar: {
    type: String,
    default: '',
  },
  status: {
    type: String,
    enum: ['Active', 'Inactive'],
    default: 'Active',
  },
}, { timestamps: true });

export default mongoose.models.Faculty || mongoose.model('Faculty', facultySchema);
