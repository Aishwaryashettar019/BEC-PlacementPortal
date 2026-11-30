import mongoose from 'mongoose';

const companySchema = new mongoose.Schema({
  companyName: {
    type: String,
    required: true,
    trim: true,
    index: true,
  },
  name: {
    type: String,
    trim: true,
  },
  website: {
    type: String,
    default: '',
  },
  industry: {
    type: String,
    default: 'Information Technology / Software Services',
  },
  location: {
    type: String,
    default: 'Bengaluru',
  },
  recruiterName: {
    type: String,
    default: '',
  },
  recruiterEmail: {
    type: String,
    default: '',
  },
  recruiterPhone: {
    type: String,
    default: '',
  },
  description: {
    type: String,
    default: '',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  logo: {
    type: String,
    default: 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=100',
  },
  status: {
    type: String,
    enum: ['Active', 'Inactive'],
    default: 'Active',
  },
}, { timestamps: true });

companySchema.pre('save', function (next) {
  if (this.companyName && !this.name) {
    this.name = this.companyName;
  } else if (this.name && !this.companyName) {
    this.companyName = this.name;
  }
  if (this.isActive === false) {
    this.status = 'Inactive';
  } else {
    this.status = 'Active';
  }
  next();
});

export default mongoose.models.Company || mongoose.model('Company', companySchema);
