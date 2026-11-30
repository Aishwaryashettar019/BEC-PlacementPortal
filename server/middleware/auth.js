import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const JWT_SECRET = process.env.JWT_SECRET || 'bec_placement_portal_jwt_secret_key_2026_bagalkote';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'bec_placement_portal_refresh_secret_key_2026';

// Hash Password using bcrypt (Work factor 10)
export async function hashPassword(password) {
  if (!password) return null;
  const salt = await bcrypt.genSalt(10);
  return await bcrypt.hash(password, salt);
}

// Compare Plaintext Password against Bcrypt Hash
export async function comparePassword(password, hash) {
  if (!password || !hash) return false;
  return await bcrypt.compare(password, hash);
}

// Helper: Normalize Roles to Canonical Form (SUPER_ADMIN, PLACEMENT_OFFICER, STUDENT)
export function normalizeRole(role) {
  if (!role) return 'STUDENT';
  const r = String(role).toUpperCase();
  if (r === 'SUPER_ADMIN' || r === 'SUPERADMIN') return 'SUPER_ADMIN';
  if (r === 'PLACEMENT_OFFICER' || r === 'ADMIN' || r === 'TPO') return 'PLACEMENT_OFFICER';
  return 'STUDENT';
}

// Generate Short-lived Access Token (JWT)
export function generateToken(user) {
  const rawRole = user.role || 'STUDENT';
  const canonicalRole = normalizeRole(rawRole);

  return jwt.sign(
    {
      id: user.id || (user._id ? String(user._id) : 'usr_student1'),
      usn: user.usn || '',
      email: user.email || '',
      role: canonicalRole,
      rawRole: rawRole,
      department: user.department || 'Information Science & Engineering'
    },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

// Generate Refresh Token
export function generateRefreshToken(user) {
  const rawRole = user.role || 'STUDENT';
  const canonicalRole = normalizeRole(rawRole);
  return jwt.sign(
    { id: user.id || (user._id ? String(user._id) : 'usr_student1'), role: canonicalRole },
    JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  );
}

// Middleware 1: Verify JWT Token from Authorization Header or Cookie
export function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  let token = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  } else if (req.query && req.query.token) {
    token = req.query.token;
  }

  if (!token) {
    req.user = null;
    return next();
  }


  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    req.user = null;
    next();
  }
}

// Middleware 2: Enforce Authentication
export function authenticateUser(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please sign in to access this resource.'
    });
  }
  next();
}

// Middleware 3: Authorize Roles (SUPER_ADMIN, PLACEMENT_OFFICER, STUDENT)
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in.'
      });
    }

    const userRole = normalizeRole(req.user.role);

    const isAuthorized = allowedRoles.some(r => {
      const targetRole = normalizeRole(r);
      if (targetRole === 'PLACEMENT_OFFICER' && userRole === 'SUPER_ADMIN') return true; // Super Admin has all officer permissions
      return userRole === targetRole;
    });

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Role '${req.user.role}' is not authorized to perform this action.`
      });
    }
    next();
  };
}

// Middleware 4: Prevent Students from modifying academic, identity, college email, placement, or administrative fields
export function preventStudentStatusMutation(req, res, next) {
  if (!req.user) return next();

  const userRole = normalizeRole(req.user.role);
  if (userRole === 'STUDENT') {
    const prohibitedFields = [
      // Academic records (read-only for students; verified institutional records)
      'cgpa', 'backlogs', 'activeBacklogs', 'currentBacklogs', 'previousBacklogs',
      'totalHistoryBacklogs', 'tenthPercentage', 'twelfthPercentage', 'diplomaPercentage',
      'department', 'branch', 'batch', 'passoutYear', 'academicYear', 'year',
      'semester', 'currentSemester',

      // Identity & Institutional records (read-only for students)
      'usn', 'USN', 'fullName', 'name', 'collegeEmail', 'email',

      // Placement records & status (read-only for students; managed by TPO)
      'placementStatus', 'placedCompany', 'placedRole', 'placedPackage', 'placedSlot',
      'placementDate', 'offerStatus', 'eligibilityDecision', 'recruitmentStage',
      'status', 'currentStage',

      // Verification & Registration security fields (read-only for students; managed by TPO/System)
      'verificationStatus', 'verificationMethod', 'verifiedBy', 'verifiedAt',
      'verificationScore', 'mismatchFields', 'registrationSource', 'registeredBy',

      // Administrative & System security fields
      'accountStatus', 'registrationAllowed', 'role', 'rawRole'
    ];

    const attemptedMutations = prohibitedFields.filter(field => req.body[field] !== undefined);
    if (attemptedMutations.length > 0) {
      return res.status(403).json({
        success: false,
        message: `Unauthorized modification attempt on institutional/academic fields (${attemptedMutations.join(', ')}). Academic, identity, and placement records are verified institutional fields and can only be modified by the Placement Cell.`
      });
    }
  }
  next();
}

// Middleware 5: Student Data Isolation (Enforces student can only read/write own record)
export async function requireSelfOrAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required. Please sign in.' });
  }

  const userRole = normalizeRole(req.user.role);
  const isElevated = userRole === 'SUPER_ADMIN' || userRole === 'PLACEMENT_OFFICER';

  if (isElevated) {
    return next();
  }

  const rawParam = req.params.id || req.params.userId || req.params.studentId || '';
  const targetId = String(rawParam).trim().toUpperCase();
  const userId = String(req.user.id || '').trim().toUpperCase();
  const userUsn = String(req.user.usn || '').trim().toUpperCase();

  if (!targetId || targetId === 'ME' || targetId === userId || (userUsn && targetId === userUsn)) {
    return next();
  }

  // Cross-reference MongoDB Student document for matching user account
  try {
    const StudentModel = mongoose.models.Student;
    if (StudentModel && mongoose.connection.readyState === 1) {
      const student = await StudentModel.findOne({
        $or: [
          { _id: mongoose.Types.ObjectId.isValid(rawParam) ? rawParam : null },
          { userId: mongoose.Types.ObjectId.isValid(rawParam) ? rawParam : null },
          { usn: targetId },
          { USN: targetId }
        ]
      }).lean();

      if (student) {
        const sId = String(student._id).toUpperCase();
        const sUserId = String(student.userId || '').toUpperCase();
        const sUsn = String(student.usn || student.USN || '').toUpperCase();

        if (userId === sUserId || (userUsn && userUsn === sUsn) || userId === sId) {
          return next();
        }
      }
    }
  } catch (err) {
    console.warn('[requireSelfOrAdmin validation error]', err.message);
  }

  return res.status(403).json({
    success: false,
    message: 'Access denied. You are only authorized to access your own student profile.'
  });
}

// Legacy helper compatibility exports
export const authorizeRoles = requireRole;
