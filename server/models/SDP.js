import mongoose from 'mongoose';

const sdpSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Program title is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Program description is required'],
      trim: true,
    },
    shortDescription: {
      type: String,
      trim: true,
      default: '',
    },
    posterUrl: {
      type: String,
      required: [true, 'Poster image URL is required'],
      trim: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    startTime: {
      type: String,
      default: '09:30 AM',
      trim: true,
    },
    endTime: {
      type: String,
      default: '05:30 PM',
      trim: true,
    },
    venue: {
      type: String,
      default: 'Multimedia Seminar Hall',
      trim: true,
    },
    organizingDepartment: {
      type: String,
      default: 'Department of Information Science and Engineering',
      trim: true,
    },
    resourcePerson: {
      type: String,
      default: '',
      trim: true,
    },
    coordinator: {
      type: String,
      default: '',
      trim: true,
    },
    targetAudience: {
      type: String,
      default: 'Pre-final and Final Year Engineering Students',
      trim: true,
    },
    objectives: {
      type: [String],
      default: [],
    },
    registrationUrl: {
      type: String,
      default: '',
      trim: true,
    },
    additionalMedia: [
      {
        title: { type: String, default: '' },
        url: { type: String, required: true },
        type: { type: String, enum: ['image', 'document', 'link'], default: 'image' },
      },
    ],
    highlights: {
      type: [String],
      default: [],
    },
    isPublished: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    registeredStudents: [
      {
        student: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Student',
        },
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        usn: { type: String, trim: true },
        fullName: { type: String, trim: true },
        email: { type: String, trim: true },
        department: { type: String, trim: true },
        registeredAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual field for computing status dynamically from dates: Upcoming, Ongoing, or Completed
// Computed consistently using the college's local Indian Standard Time (Asia/Kolkata, UTC+5:30)
sdpSchema.virtual('status').get(function () {
  if (!this.startDate || !this.endDate) return 'Upcoming';

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });

  const todayIST = formatter.format(new Date());
  const startIST = formatter.format(new Date(this.startDate));
  const endIST = formatter.format(new Date(this.endDate));

  if (todayIST < startIST) {
    return 'Upcoming';
  } else if (todayIST > endIST) {
    return 'Completed';
  } else {
    return 'Ongoing';
  }
});

const SDP = mongoose.models.SDP || mongoose.model('SDP', sdpSchema);

export default SDP;
