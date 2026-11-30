import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    index: true,
  },
  performedBy: {
    type: String,
  },
  action: {
    type: String,
    required: true,
  },
  entity: {
    type: String,
    index: true,
  },
  targetEntity: {
    type: String,
  },
  entityId: {
    type: String,
    default: '',
  },
  previousValue: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  newValue: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  ipAddress: {
    type: String,
    default: '',
  },
  userAgent: {
    type: String,
    default: '',
  },
  details: {
    type: String,
    default: '',
  },
  role: {
    type: String,
    default: 'admin',
  },
}, { timestamps: true });

auditLogSchema.index({ createdAt: -1 });

auditLogSchema.pre('save', function (next) {
  if (this.entity && !this.targetEntity) {
    this.targetEntity = this.entity;
  } else if (this.targetEntity && !this.entity) {
    this.entity = this.targetEntity;
  }
  next();
});

export default mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);
