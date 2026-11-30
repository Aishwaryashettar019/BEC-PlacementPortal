import mongoose from 'mongoose';

const collegeProfileSchema = new mongoose.Schema({
  collegeName: {
    type: String,
    default: 'Basaveshwar Engineering College (Autonomous), Bagalkote',
  },
  shortName: {
    type: String,
    default: 'BEC Bagalkote',
  },
  establishedYear: {
    type: Number,
    default: 1963,
  },
  parentOrganization: {
    type: String,
    default: 'B. V. V. Sangha',
  },
  accreditation: {
    type: String,
    default: "NAAC 'A' Grade (2024-2029) · AICTE Approved · Affiliated to VTU Belagavi",
  },
  logoUrl: {
    type: String,
    default: '/bec_logo_emblem.png',
  },
  principalName: {
    type: String,
    default: 'Dr. B. R. Hiremath',
  },
  principalTitle: {
    type: String,
    default: 'Principal, Basaveshwar Engineering College',
  },
  tpoOfficerName: {
    type: String,
    default: 'Dr. S. G. Kambalimath',
  },
  tpoOfficerTitle: {
    type: String,
    default: 'Dean — Career Guidance & Placement Department',
  },
  tpoEmail: {
    type: String,
    default: 'placement@becbgk.edu',
  },
  tpoPhone: {
    type: String,
    default: '+91 8354 237200',
  },
  address: {
    type: String,
    default: 'S. Nijalingappa Vidyanagar, Bagalkote, Karnataka - 587102',
  },
  website: {
    type: String,
    default: 'https://becbgk.edu',
  },
  description: {
    type: String,
    default: 'Basaveshwar Engineering College, Bagalkote was established in 1963 by Shri B. V. V. Sangha. An autonomous institution affiliated to VTU Belagavi.',
  },
}, { timestamps: true });

export default mongoose.models.CollegeProfile || mongoose.model('CollegeProfile', collegeProfileSchema);
