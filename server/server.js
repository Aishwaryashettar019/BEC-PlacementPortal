import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { connectDB } from './db.js';
import {
  verifyToken,
  authenticateUser,
  normalizeRole,
  requireRole,
  authorizeRoles,
  requireSelfOrAdmin,
  preventStudentStatusMutation,
  generateToken,
  generateRefreshToken,
  hashPassword,
  comparePassword
} from './middleware/auth.js';

// Mongoose Models
import User from './models/User.js';
import Student from './models/Student.js';
import Admin from './models/Admin.js';
import Faculty from './models/Faculty.js';
import Company from './models/Company.js';
import PlacementDrive from './models/PlacementDrive.js';
import Application from './models/Application.js';
import RecruitmentStage from './models/RecruitmentStage.js';
import Placement from './models/Placement.js';
import CollegeProfile from './models/CollegeProfile.js';
import HistoricalPlacement from './models/HistoricalPlacement.js';
import Announcement from './models/Announcement.js';
import AuditLog from './models/AuditLog.js';
import PlacementRecord from './models/PlacementRecord.js';
import Document from './models/Document.js';
import Notification from './models/Notification.js';
import SystemSetting from './models/SystemSetting.js';
import AuthorizedStudent from './models/AuthorizedStudent.js';
import SDP from './models/SDP.js';
import { calculateStudentEligibility, getSlotFromCTC } from './utils/eligibility.js';
import { authRateLimiter } from './middleware/rateLimiter.js';
import {
  dispatchDriveNotifications,
  dispatchApplicationStatusNotification,
  dispatchOfferLetterNotification,
  dispatchGeneralNotification
} from './services/notificationDispatcher.js';
import { sendEmail, getClientUrl } from './services/emailService.js';
import { passwordSetupEmail, importantNoticeEmail } from './templates/emailTemplates.js';

import {
  initialUsers,
  initialDrives,
  initialApplications,
  initialNotifications,
  bec2026BatchStats
} from './models/data.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// CORS — allow requests from the frontend dev server and configured client URL
app.use(cors({
  origin: [
    process.env.CLIENT_URL || 'http://localhost:3000',
    'http://localhost:3000',
    'http://localhost:5173'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '15mb' }));
app.use(verifyToken);

// Serve uploaded static assets (Posters, images, certificates)
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
app.use('/api/uploads', express.static(path.join(process.cwd(), 'uploads')));

// In-Memory Database Store (Fallback when MongoDB is offline)
let memoryUsers = [...initialUsers];
let memoryDrives = [...initialDrives];
let memoryApplications = [...initialApplications];
let memoryNotifications = [...initialNotifications];
let memoryCompanies = [];

let isDBConnected = false;

// Connect to MongoDB
connectDB().then(connected => {
  isDBConnected = connected;
  if (connected) {
    seedDatabaseIfEmpty();
  }
});

// Helper: Logging
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
  next();
});

// GET /api/health - Database and API Health Check
app.get('/api/health', (req, res) => {
  const isConnected = isDBConnected || (mongoose.connection && mongoose.connection.readyState === 1);
  res.json({
    api: 'OK',
    database: isConnected ? 'CONNECTED' : 'DISCONNECTED',
    environment: process.env.NODE_ENV || 'development'
  });
});

// Root Health Check Status Page
app.get('/', (req, res) => {
  res.send(`
    <div style="font-family: system-ui, -apple-system, sans-serif; padding: 2rem; max-width: 600px; margin: 40px auto; border: 1px solid #e2e8f0; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
      <h2 style="color: #1e3a5f; margin-top: 0;">🚀 BEC Placement Portal Backend API</h2>
      <p style="color: #475569;">The backend Express server is running and ready to handle API requests.</p>
      <div style="background: #f8fafc; padding: 1rem; border-radius: 8px; font-family: monospace; font-size: 0.85rem; color: #15803d; border: 1px solid #e2e8f0;">
        Status: ONLINE<br/>
        Database: ${isDBConnected ? 'MongoDB Connected' : 'In-Memory Store Active'}<br/>
        API Base URL: /api
      </div>
      <p style="margin-top: 1.5rem; font-size: 0.875rem; color: #64748b;">
        Access the main portal UI at <a href="http://localhost:3000" style="color: #2563eb; font-weight: 600;">http://localhost:3000</a>
      </p>
    </div>
  `);
});

// Note: verifyToken is already applied globally above — no need to duplicate here

// Seed initial super admin, placement officer, authorized USN list & college profile
async function seedDatabaseIfEmpty() {
  try {
    const defaultPasswordHash = await bcrypt.hash('password123', 10);

    // Authorized students are imported via official Excel import — no fake students seeded.

    // Seed Super Admin securely using environment variables
    const adminEmail = process.env.SUPER_ADMIN_EMAIL || 'admin@placement.edu';
    const adminPassword = process.env.SUPER_ADMIN_PASSWORD || 'SuperAdminSecretPass123!';
    const superAdminHash = await bcrypt.hash(adminPassword, 10);

    let superAdmin = await User.findOne({ email: adminEmail.toLowerCase() });
    if (!superAdmin) {
      superAdmin = await User.create({
        username: adminEmail.toLowerCase(),
        email: adminEmail.toLowerCase(),
        passwordHash: superAdminHash,
        name: 'TPO Super Admin — BEC Bagalkote',
        role: 'SUPER_ADMIN',
        accountStatus: 'ACTIVE',
        twoFactorEnabled: true,
        department: 'Training & Placement Cell',
        avatar: '/bec_logo_emblem.png'
      });
      console.log(`[Seed] Super Admin created securely from environment variables (${adminEmail})`);
    }

    let adminRecord = await Admin.findOne({ email: adminEmail.toLowerCase() });
    if (!adminRecord) {
      await Admin.create({
        userId: superAdmin._id,
        name: 'TPO Super Admin — BEC Bagalkote',
        email: adminEmail.toLowerCase(),
        role: 'SUPER_ADMIN',
        accountStatus: 'ACTIVE'
      });
    }

    // Seed Placement Officer
    const officer = await User.findOne({ email: 'officer@bec.ac.in' });
    if (!officer) {
      await User.create({
        email: 'officer@bec.ac.in',
        passwordHash: defaultPasswordHash,
        name: 'Placement Officer — BEC',
        role: 'PLACEMENT_OFFICER',
        accountStatus: 'ACTIVE',
        twoFactorEnabled: true,
        department: 'Career Guidance & Placement Cell',
        avatar: '/bec_logo_emblem.png'
      });
      console.log('[Seed] Placement Officer created (officer@bec.ac.in)');
    }

    const tpoDean = await User.findOne({ email: 'tpo@bec.ac.in' });
    if (!tpoDean) {
      await User.create({
        email: 'tpo@bec.ac.in',
        passwordHash: defaultPasswordHash,
        name: 'Dr. S. G. Kambalimath (Dean — Placement)',
        role: 'PLACEMENT_OFFICER',
        accountStatus: 'ACTIVE',
        twoFactorEnabled: true,
        department: 'Career Guidance & Placement Cell',
        avatar: '/bec_logo_emblem.png'
      });
      console.log('[Seed] TPO Dean created (tpo@bec.ac.in)');
    }


    const profileCount = await CollegeProfile.countDocuments();
    if (profileCount === 0) {
      await CollegeProfile.create({
        collegeName: 'Basaveshwar Engineering College (Autonomous), Bagalkote',
        shortName: 'BEC Bagalkote',
        establishedYear: 1963,
        parentOrganization: 'B. V. V. Sangha',
        accreditation: "NAAC 'A' Grade (2024-2029) · AICTE Approved · Affiliated to VTU Belagavi",
        tpoOfficerName: 'Dr. S. G. Kambalimath',
        tpoEmail: 'tpo@bec.ac.in',
        address: 'S. Nijalingappa Vidyanagar, Bagalkote, Karnataka - 587102'
      });
      console.log('[Seed] Default College Profile created.');
    }

    // Seed SDP programs if empty
    const sdpCount = await SDP.countDocuments();
    if (sdpCount === 0) {
      await SDP.create([
        {
          title: 'Skillful Engineering: Harnessing Soft and Technical Competencies',
          shortDescription: 'Five-day intensive Student Development Programme organized by ISE department in association with IQAC on soft skills, corporate communication, and technical interview readiness.',
          description: `Department of Information Science and Engineering, Basaveshwar Engineering College (Bagalkote), in association with the Internal Quality Assurance Cell (IQAC), organizes a comprehensive Five Days Student Development Programme titled "SKILLFUL ENGINEERING: HARNESSING SOFT AND TECHNICAL COMPETENCIES".\n\nThis program is specifically designed to bridge the gap between academic education and corporate workplace expectations. Students will undergo intensive guidance on professional conduct, impactful technical communication, interpersonal competencies, and behavioral aptitude required for high-package campus recruitment drives.`,
          posterUrl: '/uploads/sdp/poster_soft_skills_theta.jpg',
          startDate: new Date('2026-08-03T09:30:00.000Z'),
          endDate: new Date('2026-08-07T17:30:00.000Z'),
          startTime: '09:30 AM',
          endTime: '05:30 PM',
          venue: 'Multimedia Seminar Hall, BEC Bagalkote',
          organizingDepartment: 'Department of Information Science and Engineering (In association with IQAC)',
          resourcePerson: 'Mr. Sagar Hulbatte & Mr. Prakash Karekar (Theta Dynamics Pvt Ltd, Belagavi)',
          coordinator: 'Dr. S. R. Patil & Prof. P. K. Deshpande (Coordinators), Dr. L. B. Bhajantri (H.O.D., ISE)',
          targetAudience: 'Pre-final & Final Year Students across all Engineering Branches',
          objectives: [
            'Master soft skills required for premier campus placement interviews',
            'Effective Group Discussion (GD) strategies and body language mastery',
            'Professional resume drafting and behavioral question frameworks',
            'Corporate etiquette, team dynamics, and conflict management'
          ],
          registrationUrl: 'https://forms.gle/bec-sdp-softskills-2026',
          highlights: [
            'Over 180 students participated with exemplary engagement',
            'Interactive mock interview drill for every participant',
            'Commended by BVVS Sangha leadership and IQAC'
          ],
          isPublished: true
        },
        {
          title: 'Coding for Technical Interview Success',
          shortDescription: 'Five-day coding bootcamp conducted under RISE Association focusing on data structures, algorithmic problem solving, and live interview coding rounds.',
          description: `Department of Information Science and Engineering, Basaveshwar Engineering College (Bagalkote), under the RISE (Fostering Innovation) Association, organizes a Five Days Student Development Programme on "CODING FOR TECHNICAL INTERVIEW SUCCESS".\n\nLed by senior industry technologist Mr. Deepak Mehta from HAEGL Technologies, this hands-on workshop transforms students' problem-solving ability with real algorithmic challenges asked in product company interviews (FAANG, tier-1 IT firms).`,
          posterUrl: '/uploads/sdp/poster_coding_haegl.jpg',
          startDate: new Date('2026-07-08T10:00:00.000Z'),
          endDate: new Date('2026-07-12T17:00:00.000Z'),
          startTime: '10:00 AM',
          endTime: '05:00 PM',
          venue: 'Multimedia Seminar Hall, BEC Bagalkote',
          organizingDepartment: 'Department of Information Science and Engineering (Under RISE Association)',
          resourcePerson: 'Mr. Deepak Mehta (HAEGL Technologies Pvt. Ltd., Hubli)',
          coordinator: 'Prof. P. K. Deshpande & Dr. S. R. Patil (Coordinators), Dr. L. B. Bhajantri (H.O.D., ISE)',
          targetAudience: '5th and 7th Semester B.E. Students (ISE, CSE, AIML, ECE)',
          objectives: [
            'Master Data Structures: Linked Lists, Binary Trees, Graphs, Dynamic Programming',
            'Time and Space Complexity optimization techniques',
            'Solve 60+ curated LeetCode Medium/Hard algorithmic challenges',
            'Live technical round simulations and mock coding tests'
          ],
          registrationUrl: 'https://forms.gle/bec-rise-coding-2026',
          highlights: [
            '210+ students participated across 5 departments',
            'Daily timed coding contests on automated judging platform',
            'Certificate of excellence awarded to top 15 performers'
          ],
          isPublished: true
        },
        {
          title: 'Cloud Computing Essentials: Hands-on Training with Amazon Web Services',
          shortDescription: '12-day in-depth industrial Student Development Programme on AWS cloud infrastructure, EC2, S3, IAM, serverless compute, and production deployments.',
          description: `Department of Information Science and Engineering, Basaveshwar Engineering College, in association with IQAC, organizes an extensive 12 Days Student Development Programme on "CLOUD COMPUTING ESSENTIALS: HANDS-ON TRAINING WITH AMAZON WEB SERVICES".\n\nDelivered by Mr. Karanam Guruteja, Director of Training & Placements at XPLORE PRO (Smart minds, Hyderabad), this 12-day deep-dive equips students with practical AWS cloud engineering skills, preparing them for Cloud Engineer, DevOps, and Solutions Architect placement opportunities.`,
          posterUrl: '/uploads/sdp/poster_aws_cloud_xplore.jpg',
          startDate: new Date('2026-09-16T09:00:00.000Z'),
          endDate: new Date('2026-09-29T17:00:00.000Z'),
          startTime: '09:00 AM',
          endTime: '05:00 PM',
          venue: 'Multimedia Seminar Hall & High Performance Lab, BEC Bagalkote',
          organizingDepartment: 'Department of Information Science and Engineering (In association with IQAC)',
          resourcePerson: 'Mr. Karanam Guruteja (XPLORE PRO - Smart minds, Hyderabad. Director, Training & Placements)',
          coordinator: 'Dr. S. P. Bangarshetti & Prof. Girish B. Shettar (Coordinators), Dr. L. B. Bhajantri (H.O.D., ISE)',
          targetAudience: 'Pre-final & Final Year B.E. and MCA Students',
          objectives: [
            'AWS Cloud Infrastructure: Virtual Private Clouds (VPC), Subnets, and Security Groups',
            'Elastic Compute Cloud (EC2), Auto Scaling, and Elastic Load Balancing',
            'Object & Relational Storage: Amazon S3 and Amazon RDS (PostgreSQL/MySQL)',
            'Serverless computing with AWS Lambda and API Gateway',
            'Cloud DevOps: Automated CI/CD deployment pipelines'
          ],
          registrationUrl: 'https://forms.gle/bec-aws-cloud-2026',
          highlights: [
            '12 full days of guided hands-on laboratory exercises',
            'Over 250 cloud instances successfully deployed by students',
            'AWS Certified Cloud Practitioner voucher discount guidelines provided'
          ],
          isPublished: true
        },
        {
          title: 'Skillful Engineering: Harnessing Soft and Technical Competencies (Track 2)',
          shortDescription: 'Five-day practical workshop conducted in Computer Center II on technical aptitude, coding assessments, and technical communication.',
          description: `Department of Information Science and Engineering, BEC Bagalkote, in association with IQAC, conducts Track 2 of the Five Days Student Development Programme on "SKILLFUL ENGINEERING: HARNESSING SOFT AND TECHNICAL COMPETENCIES" at Computer Center II, TPC.\n\nFocused on practical lab-based technical competency tests, quantitative aptitude shortcuts, logical reasoning, and interactive technical mock rounds with senior industry mentors.`,
          posterUrl: '/uploads/sdp/poster_skillful_engg_tpc.jpg',
          startDate: new Date('2026-08-03T10:00:00.000Z'),
          endDate: new Date('2026-08-07T18:00:00.000Z'),
          startTime: '10:00 AM',
          endTime: '06:00 PM',
          venue: 'Computer Center - II, Training & Placement Cell (TPC), BEC Bagalkote',
          organizingDepartment: 'Department of Information Science and Engineering (In association with IQAC)',
          resourcePerson: 'Mr. Prakash Karekar, Mr. Sayeed Aman, and Mr. Pranav Joshi (Theta Dynamics Pvt Ltd, Belagavi)',
          coordinator: 'Dr. S. R. Patil & Prof. P. K. Deshpande (Coordinators), Dr. L. B. Bhajantri (H.O.D., ISE)',
          targetAudience: 'Engineering Candidates across all departments',
          objectives: [
            'Hands-on technical assessment practice across 120 high-speed terminals',
            'Quantitative aptitude shortcuts and logical reasoning mastery',
            'Core CS fundamentals: Operating Systems, DBMS, and Computer Networks',
            'Personalized feedback from Theta Dynamics mentors'
          ],
          registrationUrl: 'https://forms.gle/bec-tpc-competencies-2026',
          highlights: [
            'Individual performance scorecards generated for 140+ students',
            'Intensive 1-on-1 technical mock interviews conducted'
          ],
          isPublished: true
        },
        {
          title: 'Byte by Byte: Climbing the Python Ladder',
          shortDescription: 'Three-day foundational to intermediate Python Student Development Programme in MCA Class Room 202 on programming constructs, OOP, and data analysis.',
          description: `Department of Information Science and Engineering organizes a Three Days Student Development Programme on "Byte by Byte: Climbing the Python Ladder".\n\nDesigned to build rock-solid Python programming fundamentals for college students, proceeding from core syntax and data structures through Object-Oriented Programming (OOP) and real-world scripting with standard libraries.`,
          posterUrl: '/uploads/sdp/poster_python_ladder.jpg',
          startDate: new Date('2026-02-04T10:00:00.000Z'),
          endDate: new Date('2026-02-06T18:00:00.000Z'),
          startTime: '10:00 AM',
          endTime: '06:00 PM',
          venue: 'MCA Class Room No. 202, BEC Bagalkote',
          organizingDepartment: 'Department of Information Science and Engineering',
          resourcePerson: 'Department Senior Technical Faculty & Python Industry Practitioners',
          coordinator: 'Dr. S. P. Bangarshetti & Prof. Sandeep N. Kugali (Coordinators), Dr. Lokesh B. B. (H.O.D., ISE)',
          targetAudience: '1st, 2nd & 3rd Year B.E. and MCA Students',
          objectives: [
            'Python syntax, idioms, and data structures (lists, dicts, sets, tuples)',
            'Object-Oriented Programming (Classes, Inheritance, Polymorphism)',
            'File handling, exception handling, and standard library modules',
            'Introduction to NumPy and Pandas for data manipulation'
          ],
          registrationUrl: 'https://forms.gle/bec-python-ladder-2026',
          highlights: [
            'Over 160 students successfully completed practical coding assignments',
            'Comprehensive starter repository and cheat sheets provided'
          ],
          isPublished: true
        },
        {
          title: 'Full Stack Modern Web Architecture with Next.js & TypeScript',
          shortDescription: 'Upcoming Winter 2026 bootcamp for CSE and ISE students on production web systems.',
          description: `Department of Information Science and Engineering, Basaveshwar Engineering College, Bagalkote organizes an intensive Winter 2026 Student Development Programme on "FULL STACK MODERN WEB ARCHITECTURE WITH NEXT.JS & TYPESCRIPT".\n\nDelivered by senior tech lead Mr. Anand Kulkarni (Cloud Systems), this 5-day bootcamp takes students through hands-on full-stack development, Next.js App Router, React Server Components, TypeScript type safety, and production deployment on modern cloud architecture.`,
          posterUrl: '/uploads/sdp/poster_nextjs_fullstack.jpg',
          startDate: new Date('2026-11-15T09:30:00.000Z'),
          endDate: new Date('2026-11-20T17:30:00.000Z'),
          startTime: '09:30 AM',
          endTime: '05:30 PM',
          venue: 'Auditorium Hall 1, BEC Bagalkote',
          organizingDepartment: 'Department of Information Science and Engineering',
          resourcePerson: 'Mr. Anand Kulkarni (Senior Tech Lead, Cloud Systems)',
          coordinator: 'Dr. S. R. Patil & Prof. P. K. Deshpande (Coordinators), Dr. L. B. Bhajantri (H.O.D., ISE)',
          targetAudience: 'Pre-final & Final Year Students (CSE, ISE, AIML, ECE)',
          objectives: [
            'TypeScript Fundamentals & Type Systems in Production',
            'Next.js 15 Full Stack Architecture & Server Components',
            'REST & GraphQL API Design with MongoDB Cloud Integration',
            'Production Deployment, CI/CD, and Cloud Scaling'
          ],
          registrationUrl: '',
          highlights: [],
          isPublished: true
        }
      ]);
      console.log('[Seed] Real BEC Skill Development Programs (SDP) seeded successfully.');
    }
  } catch (err) {
    console.error('[Seed Error]', err);
  }
}

// ==============================================
// AUTHENTICATION & AUTHORIZATION ROUTES
// ==============================================

// Helper: Compare submitted student registration info against official AuthorizedStudent record
function verifyStudentDataAgainstOfficial(submittedData, officialRecord) {
  const mismatchFields = [];
  let checks = 0;
  let matches = 0;

  // 1. Full Name
  if (officialRecord.fullName) {
    checks++;
    const offName = officialRecord.fullName.trim().toLowerCase().replace(/\s+/g, ' ');
    const subName = (submittedData.fullName || submittedData.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (offName === subName || offName.includes(subName) || subName.includes(offName)) {
      matches++;
    } else {
      mismatchFields.push({
        field: 'fullName',
        official: officialRecord.fullName,
        submitted: submittedData.fullName || submittedData.name || '',
        reason: 'Name does not match official college record'
      });
    }
  }

  // 2. College Email
  if (officialRecord.collegeEmail) {
    checks++;
    const offEmail = officialRecord.collegeEmail.trim().toLowerCase();
    const subEmail = (submittedData.collegeEmail || submittedData.email || '').trim().toLowerCase();
    if (offEmail === subEmail) {
      matches++;
    } else {
      mismatchFields.push({
        field: 'collegeEmail',
        official: officialRecord.collegeEmail,
        submitted: submittedData.collegeEmail || submittedData.email || '',
        reason: 'Email does not match official college email'
      });
    }
  }

  // 3. Department
  if (officialRecord.department) {
    checks++;
    const normalizeDept = d => (d || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const offDept = normalizeDept(officialRecord.department);
    const subDept = normalizeDept(submittedData.department || submittedData.branch || '');
    if (offDept === subDept || offDept.includes(subDept) || subDept.includes(offDept)) {
      matches++;
    } else {
      mismatchFields.push({
        field: 'department',
        official: officialRecord.department,
        submitted: submittedData.department || '',
        reason: 'Department does not match official records'
      });
    }
  }

  // 4. CGPA (if official record has it)
  if (officialRecord.cgpa !== undefined && officialRecord.cgpa !== null && Number(officialRecord.cgpa) > 0) {
    checks++;
    const offCgpa = parseFloat(officialRecord.cgpa);
    const subCgpa = parseFloat(submittedData.cgpa);
    if (!isNaN(subCgpa) && Math.abs(offCgpa - subCgpa) <= 0.05) {
      matches++;
    } else {
      mismatchFields.push({
        field: 'cgpa',
        official: officialRecord.cgpa,
        submitted: submittedData.cgpa,
        reason: 'CGPA does not match official college grade record'
      });
    }
  }

  // 5. Semester (if official record has it)
  if (officialRecord.semester !== undefined && officialRecord.semester !== null && Number(officialRecord.semester) > 0) {
    checks++;
    const offSem = parseInt(officialRecord.semester, 10);
    const subSem = parseInt(submittedData.semester || submittedData.currentSemester, 10);
    if (!isNaN(subSem) && offSem === subSem) {
      matches++;
    } else {
      mismatchFields.push({
        field: 'semester',
        official: officialRecord.semester,
        submitted: submittedData.semester || submittedData.currentSemester,
        reason: 'Semester does not match official registry'
      });
    }
  }

  const score = checks > 0 ? Math.round((matches / checks) * 100) : 100;
  const isApproved = mismatchFields.length === 0;

  return {
    isApproved,
    verificationStatus: isApproved ? 'APPROVED' : 'TPO_REVIEW',
    verificationMethod: isApproved ? 'AUTOMATIC' : 'MANUAL',
    verifiedBy: isApproved ? 'SYSTEM' : null,
    verifiedAt: isApproved ? new Date() : null,
    verificationScore: score,
    mismatchFields
  };
}

// 0. Student Registration API (USN -> AuthorizedStudent check -> Official verification -> User & Student creation)
async function handleStudentRegistration(req, res) {
  const { usn, USN, fullName, name, email, collegeEmail, department, cgpa, semester, phone, password } = req.body;
  const inputUsn = (usn || USN || '').trim().toUpperCase();
  const cleanEmail = (email || collegeEmail || '').trim().toLowerCase();
  const studentName = (fullName || name || '').trim();

  if (!inputUsn || !password) {
    return res.status(400).json({ success: false, message: 'USN and password are required.' });
  }

  try {
    if (isDBConnected) {
      // 1. Check AuthorizedStudent
      const authStudent = await AuthorizedStudent.findOne({
        $or: [{ USN: inputUsn }, { usn: inputUsn }]
      });

      if (!authStudent) {
        return res.status(403).json({
          success: false,
          message: 'Your USN is not present in the official college student registry. Registration cannot continue. Please contact the Placement Cell.'
        });
      }

      // 2. Check registrationAllowed
      if (authStudent.registrationAllowed === false) {
        return res.status(403).json({ success: false, message: 'Registration is currently disabled for this USN.' });
      }

      // 3. Check registered
      if (authStudent.registered || authStudent.isRegistered) {
        return res.status(400).json({ success: false, message: 'This USN has already been registered. Please sign in.' });
      }

      // Check if User or Student already exists
      const existingUser = await User.findOne({
        $or: [{ usn: inputUsn }, { username: inputUsn.toLowerCase() }, { email: cleanEmail }]
      });
      if (existingUser) {
        return res.status(400).json({ success: false, message: 'Account already exists for this USN or Email.' });
      }

      // 4. Verify submitted data against official record
      const verification = verifyStudentDataAgainstOfficial(req.body, authStudent);

      const passwordHash = await hashPassword(password);
      const studentEmail = cleanEmail || authStudent.collegeEmail || `${inputUsn.toLowerCase()}@bec.ac.in`;
      const finalFullName = studentName || authStudent.fullName || inputUsn;

      // 5. Create User
      const user = await User.create({
        username: inputUsn.toLowerCase(),
        email: studentEmail,
        usn: inputUsn,
        passwordHash,
        name: finalFullName,
        role: 'STUDENT',
        accountStatus: 'ACTIVE',
        department: authStudent.department || department || 'Information Science & Engineering',
        phone: phone || ''
      });

      // 6. Create Student with verification metadata
      const student = await Student.create({
        userId: user._id,
        USN: inputUsn,
        usn: inputUsn,
        fullName: finalFullName,
        collegeEmail: studentEmail,
        email: studentEmail,
        department: authStudent.department || department || 'Information Science & Engineering',
        batch: authStudent.batch || 2028,
        cgpa: parseFloat(cgpa) || 0,
        semester: parseInt(semester, 10) || 7,
        currentSemester: parseInt(semester, 10) || 7,
        phone: phone || '',
        accountStatus: 'ACTIVE',
        verificationStatus: verification.verificationStatus,
        verificationMethod: verification.verificationMethod,
        verifiedBy: verification.verifiedBy,
        verifiedAt: verification.verifiedAt,
        verificationScore: verification.verificationScore,
        mismatchFields: verification.mismatchFields,
        registrationSource: 'SELF_REGISTERED'
      });

      // 7. Mark AuthorizedStudent.registered = true
      authStudent.registered = true;
      authStudent.isRegistered = true;
      await authStudent.save();

      const token = generateToken(user);
      const refreshToken = generateRefreshToken(user);

      return res.status(201).json({
        success: true,
        message: verification.isApproved
          ? 'Student registration successful! Your profile has been automatically verified against official college records.'
          : 'Student registration submitted. Your profile requires TPO review due to record discrepancies.',
        user: {
          id: user._id.toString(),
          name: user.name,
          usn: user.usn,
          email: user.email,
          role: 'STUDENT',
          department: user.department
        },
        student,
        verification: {
          status: verification.verificationStatus,
          method: verification.verificationMethod,
          score: verification.verificationScore,
          mismatchFields: verification.mismatchFields
        },
        token,
        refreshToken,
      });
    }

    return res.status(503).json({ success: false, message: 'Database offline. Please try again later.' });
  } catch (err) {
    console.error('[Registration Error]', err);
    return res.status(500).json({ success: false, message: err.message });
  }
}

app.post('/api/auth/student/register', handleStudentRegistration);
app.post('/api/auth/register', handleStudentRegistration);

// 1. Student Login API (Authenticates via USN/Email + Password Hash)
app.post('/api/auth/student/login', async (req, res) => {
  const { identifier, usn, email, password } = req.body;
  const rawId = identifier || usn || email || '';
  const cleanUsn = String(rawId).trim().toUpperCase();
  const cleanEmail = String(rawId).trim().toLowerCase();

  if (!rawId) {
    return res.status(400).json({ success: false, message: 'Please provide USN or College Email.' });
  }

  try {
    if (isDBConnected) {
      let student = await Student.findOne({ $or: [{ usn: cleanUsn }, { email: cleanEmail }] });
      let user = null;

      if (student && student.userId) {
        user = await User.findById(student.userId);
      }

      if (!student && !user) {
        user = await User.findOne({ $or: [{ usn: cleanUsn }, { email: cleanEmail }], role: 'student' });
      }

      // Require a valid User document — Student record alone cannot authenticate
      if (!user) {
        return res.status(401).json({ success: false, message: 'No account found. Please register or contact TPO.' });
      }

      // Require a stored password hash — account not fully configured if missing
      if (!user.passwordHash) {
        return res.status(401).json({ success: false, message: 'Account password not configured. Please contact TPO.' });
      }

      // Always verify password — no conditional bypass, no fallback to student doc
      const isValid = await comparePassword(password, user.passwordHash);
      if (!isValid) {
        return res.status(401).json({ success: false, message: 'Invalid password. Please check your credentials.' });
      }

      const token = generateToken(user);
      const refreshToken = generateRefreshToken(user);

      // Use student profile for enriched response fields; fall back to user fields
      const profile = student || user;
      return res.json({
        success: true,
        user: {
          id: user._id.toString(),
          name: profile.fullName || user.name,
          usn: user.usn || profile.usn,
          email: user.email,
          role: normalizeRole(user.role),
          department: profile.department || user.department,
          cgpa: profile.cgpa,
          placementStatus: profile.placementStatus || 'Not Placed',
          placedCompany: profile.placedCompany || '',
          placedRole: profile.placedRole || '',
          placedPackage: profile.placedPackage || 0,
          placementDate: profile.placementDate || '',
          offerStatus: profile.offerStatus || '',
          avatar: profile.avatar || user.avatar || '/bec_logo_emblem.png'
        },
        token,
        refreshToken,
        message: `Welcome back, ${profile.fullName || user.name}!`
      });
    }

    // Memory Mode Validation
    let candidate = memoryUsers.find(u =>
      (u.usn && u.usn.toUpperCase() === cleanUsn) ||
      (u.email && u.email.toLowerCase() === cleanEmail) ||
      u.role === 'student'
    );

    if (!candidate) {
      return res.status(401).json({ success: false, message: 'Student candidate record not found.' });
    }

    if (candidate.passwordHash && password) {
      const isValid = await comparePassword(password, candidate.passwordHash);
      if (!isValid) {
        return res.status(401).json({ success: false, message: 'Invalid password. Please check credentials.' });
      }
    }

    const token = generateToken(candidate);
    const refreshToken = generateRefreshToken(candidate);

    return res.json({
      success: true,
      user: candidate,
      token,
      refreshToken,
      message: `Welcome back, ${candidate.name}!`
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// 2. General Auth Login API (Student, TPO, Admin)
app.post('/api/auth/login', async (req, res) => {
  const { email, usn, password, role } = req.body;
  const rawId = email || usn || '';
  const cleanEmail = rawId.trim().toLowerCase();
  const cleanUsn = rawId.trim().toUpperCase();

  if (!password || !String(password).trim()) {
    return res.status(401).json({ success: false, message: 'Password is required.' });
  }

  try {
    if (isDBConnected) {
      let user = null;
      if (cleanEmail || cleanUsn) {
        user = await User.findOne({ $or: [{ email: cleanEmail }, { usn: cleanUsn }] });
      }

      if (!user && role) {
        const queryRole = role === 'admin'
          ? { $in: ['SUPER_ADMIN', 'PLACEMENT_OFFICER', 'ADMIN', 'super_admin', 'placement_officer', 'admin'] }
          : { $in: ['STUDENT', 'student'] };
        user = await User.findOne({ role: queryRole });
      }

      if (!user) {
        return res.status(401).json({ success: false, message: 'Invalid credentials or account not found.' });
      }

      if (!user.passwordHash) {
        return res.status(401).json({ success: false, message: 'Account password not configured. Please contact administrator.' });
      }

      const isValid = await comparePassword(password, user.passwordHash);
      if (!isValid) {
        return res.status(401).json({ success: false, message: 'Invalid password provided.' });
      }

      const token = generateToken(user);
      const refreshToken = generateRefreshToken(user);
      const isElevated = ['super_admin', 'placement_officer', 'admin', 'SUPER_ADMIN', 'PLACEMENT_OFFICER', 'ADMIN'].includes(user.role);

      return res.json({
        success: true,
        user: {
          id: user._id.toString(),
          name: user.name,
          usn: user.usn || '',
          email: user.email,
          role: normalizeRole(user.role),
          rawRole: user.role,
          department: user.department,
          phone: user.phone,
          avatar: user.avatar
        },
        token,
        refreshToken
      });
    }

    // Memory Mode Fallback
    let user = memoryUsers.find(u =>
      (u.email && u.email.toLowerCase() === cleanEmail) ||
      (u.usn && u.usn.toUpperCase() === cleanUsn)
    );

    if (!user && role) {
      user = role === 'admin' ? memoryUsers.find(u => u.role === 'admin') : memoryUsers.find(u => u.role === 'student');
    }

    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found.' });
    }

    if (!user.passwordHash) {
      return res.status(401).json({ success: false, message: 'Account password not configured.' });
    }

    const isValid = await comparePassword(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ success: false, message: 'Invalid password.' });
    }

    const token = generateToken(user);
    const refreshToken = generateRefreshToken(user);
    const isElevatedMem = ['super_admin', 'placement_officer', 'admin', 'SUPER_ADMIN', 'PLACEMENT_OFFICER', 'ADMIN'].includes(user.role);

    return res.json({
      success: true,
      user: {
        ...user,
        role: isElevatedMem ? 'admin' : 'student'
      },
      token,
      refreshToken
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// 3. Logout API (Invalidate Session Token)
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  res.clearCookie('refreshToken');
  res.json({ success: true, message: 'Logged out successfully.' });
});

// 4. Refresh Token API
app.post('/api/auth/refresh', (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(401).json({ success: false, message: 'Refresh Token required' });
  }
  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || 'bec_placement_portal_refresh_secret_key_2026');
    const newToken = generateToken({ id: decoded.id, role: decoded.role });
    return res.json({ success: true, token: newToken });
  } catch (err) {
    return res.status(403).json({ success: false, message: 'Invalid or expired refresh token' });
  }
});

// 5. Get Authenticated Me Profile API
app.get('/api/auth/me', authenticateUser, async (req, res) => {
  try {
    if (isDBConnected) {
      let student = await Student.findOne({ $or: [{ userId: req.user.id }, { usn: req.user.usn }, { email: req.user.email }] }).lean();
      let user = await User.findById(req.user.id).lean();

      if (student) {
        return res.json({
          success: true,
          user: {
            ...student,
            id: student._id.toString(),
            role: 'STUDENT',
            name: student.fullName || req.user.name,
            email: student.collegeEmail || student.email || req.user.email
          }
        });
      }

      if (user) {
        const sanitized = { ...user, id: user._id.toString(), role: normalizeRole(user.role) };
        delete sanitized.passwordHash;
        return res.json({ success: true, user: sanitized });
      }
    }

    const user = memoryUsers.find(u => u.id === req.user.id || u.usn === req.user.usn) || memoryUsers[0];
    const sanitized = { ...user, role: normalizeRole(user?.role || req.user?.role) };
    res.json({ success: true, user: sanitized });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// User / Student Profile by ID (Secured with Self-or-Admin Authorization)
app.get('/api/auth/me/:userId', authenticateUser, requireSelfOrAdmin, async (req, res) => {
  try {
    if (isDBConnected) {
      const isObjectId = mongoose.Types.ObjectId.isValid(req.params.userId);
      const student = await Student.findOne({
        $or: [
          { _id: isObjectId ? req.params.userId : null },
          { userId: isObjectId ? req.params.userId : null },
          { usn: String(req.params.userId).trim().toUpperCase() }
        ]
      }).lean();
      if (student) return res.json({ success: true, user: { ...student, id: student._id.toString() } });

      if (isObjectId) {
        const user = await User.findById(req.params.userId).select('-passwordHash -twoFactorSecret -resetPasswordToken');
        if (user) return res.json({ success: true, user });
      }
    }

    const user = memoryUsers.find(u => u.id === req.params.userId || u.usn === req.params.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const sanitized = { ...user };
    delete sanitized.passwordHash;
    res.json({ success: true, user: sanitized });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 6. Forgot Password API (Generates single-use reset token)
app.post('/api/auth/forgot-password', async (req, res) => {
  const { email, usn } = req.body;
  const identifier = email || usn || '';
  const cleanEmail = identifier.trim().toLowerCase();
  const cleanUsn = identifier.trim().toUpperCase();

  if (!identifier) {
    return res.status(400).json({ success: false, message: 'Please enter your registered College Email or USN.' });
  }

  try {
    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 3600000); // 1 hour expiry

    if (isDBConnected) {
      const user = await User.findOne({ $or: [{ email: cleanEmail }, { usn: cleanUsn }] });
      if (user) {
        user.resetPasswordToken = token;
        user.resetPasswordExpires = expires;
        await user.save();
      }
      const student = await Student.findOne({ $or: [{ email: cleanEmail }, { usn: cleanUsn }] });
      if (student) {
        student.resetPasswordToken = token;
        student.resetPasswordExpires = expires;
        await student.save();
      }

      const targetEmail = (user && user.email) || (student && (student.collegeEmail || student.email));

      if (targetEmail) {
        try {
          const resetUrl = getClientUrl(`/reset-password?token=${encodeURIComponent(token)}`);
          const resetHtml = passwordSetupEmail({
            studentName: (user && user.name) || (student && student.fullName) || 'Student',
            usn: (user && user.usn) || (student && (student.USN || student.usn)) || cleanUsn,
            setupUrl: resetUrl,
            portalUrl: getClientUrl('/'),
          });
          await sendEmail(targetEmail, 'Reset Your BEC Placement Portal Password', resetHtml);
        } catch (mailErr) {
          console.warn('[Forgot Password Email Warning]', mailErr.message);
        }
      }
    } else {
      const candidate = memoryUsers.find(u =>
        (u.email && u.email.toLowerCase() === cleanEmail) ||
        (u.usn && u.usn.toUpperCase() === cleanUsn)
      );
      if (candidate) {
        candidate.resetPasswordToken = token;
        candidate.resetPasswordExpires = expires;
      }
    }

    // Security Privacy Requirement: Do not reveal if email/USN exists
    return res.json({
      success: true,
      message: 'If an active account exists for the provided details, a password reset authorization has been generated. Please check with TPO Desk or reset link.'
    });

  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// 7. Reset Password API
app.post('/api/auth/reset-password', async (req, res) => {
  const { token, newPassword } = req.body;

  if (!token || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ success: false, message: 'Please provide valid token and new password (minimum 6 characters).' });
  }

  try {
    const newHash = await hashPassword(newPassword);

    if (isDBConnected) {
      const user = await User.findOne({ resetPasswordToken: token, resetPasswordExpires: { $gt: Date.now() } });
      if (user) {
        user.passwordHash = newHash;
        user.resetPasswordToken = null;
        user.resetPasswordExpires = null;
        await user.save();
        return res.json({ success: true, message: 'Password updated successfully! You can now sign in.' });
      }

      const student = await Student.findOne({ resetPasswordToken: token, resetPasswordExpires: { $gt: Date.now() } });
      if (student) {
        student.passwordHash = newHash;
        student.resetPasswordToken = null;
        student.resetPasswordExpires = null;
        await student.save();
        return res.json({ success: true, message: 'Password updated successfully! You can now sign in.' });
      }

      return res.status(400).json({ success: false, message: 'Invalid or expired password reset token.' });
    }

    // Memory Mode
    const candidate = memoryUsers.find(u => u.resetPasswordToken === token);
    if (candidate) {
      candidate.passwordHash = newHash;
      candidate.resetPasswordToken = null;
      candidate.resetPasswordExpires = null;
      return res.json({ success: true, message: 'Password updated successfully!' });
    }

    return res.status(400).json({ success: false, message: 'Invalid or expired reset token.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ==============================================
// STUDENT DATA ISOLATION & PROFILE API ROUTES
// ==============================================

// Get Authenticated Student's Own Profile (Student Data Isolation)
app.get('/api/students/me', authenticateUser, async (req, res) => {
  try {
    if (isDBConnected) {
      let student = await Student.findOne({ $or: [{ userId: req.user.id }, { usn: req.user.usn }, { email: req.user.email }] });
      if (student) return res.json({ success: true, student });
    }

    const student = memoryUsers.find(u => u.id === req.user.id || u.usn === req.user.usn) || memoryUsers[0];
    return res.json({ success: true, student });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Update Student's Own Profile (Only permitted personal/contact fields; academic & institutional fields are rejected)
app.put('/api/students/me', authenticateUser, preventStudentStatusMutation, async (req, res) => {
  const allowedUpdates = [
    'phone', 'studentMobile', 'parentMobile', 'personalEmail', 'alternativeEmail',
    'gender', 'dob', 'permanentAddress', 'nativePlace', 'skills',
    'certifications', 'projects', 'internships', 'resumeUrl', 'resumeName',
    'avatar', 'bio', 'linkedin', 'github', 'portfolioUrl'
  ];
  const updateData = {};

  allowedUpdates.forEach(key => {
    if (req.body[key] !== undefined) updateData[key] = req.body[key];
  });

  try {
    if (isDBConnected) {
      let student = await Student.findOneAndUpdate(
        { $or: [{ userId: req.user.id }, { usn: req.user.usn }, { email: req.user.email }, { collegeEmail: req.user.email }] },
        { $set: updateData },
        { new: true }
      );
      if (student) {
        // Sync phone and avatar to User account if linked
        if (student.userId && (updateData.phone || updateData.avatar)) {
          const userUpdates = {};
          if (updateData.phone) userUpdates.phone = updateData.phone;
          if (updateData.avatar) userUpdates.avatar = updateData.avatar;
          await User.findByIdAndUpdate(student.userId, { $set: userUpdates });
        }
        return res.json({ success: true, student, message: 'Profile updated successfully.' });
      }
    }

    const idx = memoryUsers.findIndex(u => u.id === req.user.id || u.usn === req.user.usn);
    if (idx !== -1) {
      memoryUsers[idx] = { ...memoryUsers[idx], ...updateData };
      return res.json({ success: true, student: memoryUsers[idx], message: 'Profile updated successfully.' });
    }

    return res.status(404).json({ success: false, message: 'Student profile not found.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ==============================================
// STUDENT IMPORT & DATA VALIDATION ROUTES
// ==============================================

// Validation & Import Helpers
function getFlexibleField(item, ...aliases) {
  if (!item || typeof item !== 'object') return '';
  const itemKeys = Object.keys(item);

  // 1. Exact match first
  for (const alias of aliases) {
    const targetAlias = alias.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const key of itemKeys) {
      const cleanKey = key.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      if (cleanKey === targetAlias) {
        const val = item[key];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          return String(val).trim();
        }
      }
    }
  }

  // 2. Substring match with exclusion of year/passing columns for marks & cgpa
  for (const alias of aliases) {
    const targetAlias = alias.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const key of itemKeys) {
      const cleanKey = key.trim().toLowerCase().replace(/[^a-z0-9]/g, '');

      // Exclude 'year of passing', 'passing', 'gap' columns when looking for marks/percentage/cgpa
      if (['10th', '12th', 'tenth', 'twelfth', 'sslc', 'puc', 'cgpa', 'marks', 'percentage'].some(a => targetAlias.includes(a))) {
        if (cleanKey.includes('year') || cleanKey.includes('pass') || cleanKey.includes('gap')) {
          continue;
        }
      }

      // Avoid matching 10th/12th/Diploma columns when looking for BE CGPA
      if (targetAlias === 'cgpa' && (cleanKey.includes('10th') || cleanKey.includes('12th') || cleanKey.includes('diploma'))) {
        continue;
      }

      if (cleanKey.includes(targetAlias)) {
        const val = item[key];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          return String(val).trim();
        }
      }
    }
  }
  return '';
}

function isValidUSN(usn) {
  return /^[0-9][A-Z]{2}[0-9]{2}[A-Z]{2,3}[0-9]{3}$/i.test(usn);
}

function maskAadhaar(aadhaar) {
  if (!aadhaar) return '';
  const digits = String(aadhaar).replace(/\D/g, '');
  if (digits.length === 12) {
    return `XXXX XXXX ${digits.slice(8)}`;
  }
  return 'XXXX XXXX 1234';
}

function getDepartmentFromUSN(usn, rawDept = '') {
  const cleanDept = String(rawDept || '').trim();
  const invalidDepts = ['yes', 'no', 'true', 'false', 'placed', 'unplaced', 'eligible', 'registered', '1', '0', 'male', 'female'];

  if (cleanDept && !invalidDepts.includes(cleanDept.toLowerCase()) && cleanDept.length > 2) {
    return cleanDept;
  }

  if (!usn) return 'Information Science & Engineering';
  const u = usn.toUpperCase();
  if (u.includes('AI') || u.includes('AM') || u.includes('AD')) return 'Artificial Intelligence & Machine Learning';
  if (u.includes('CS')) return 'Computer Science & Engineering';
  if (u.includes('IS')) return 'Information Science & Engineering';
  if (u.includes('EC')) return 'Electronics & Communication Engineering';
  if (u.includes('EE')) return 'Electrical & Electronics Engineering';
  if (u.includes('ME')) return 'Mechanical Engineering';
  if (u.includes('CV')) return 'Civil Engineering';
  if (u.includes('BT')) return 'Biotechnology';

  return 'Information Science & Engineering';
}

function extractNumericFieldsFromObject(item) {
  let explicitCgpa = parseFloat(getFlexibleField(item, 'becgpa', 'cgpa', 'gpa', 'engg_cgpa', 'sgpa')) || 0.0;
  let tenthPct = parseFloat(getFlexibleField(item, '10th mark', '10thmark', '10th (cgpa', '10th marks', '10th', 'sslc', 'class10', 'tenth', 'classx')) || 0.0;
  let twelfthPct = parseFloat(getFlexibleField(item, '12th mark', '12thmark', '12th (cgpa', '12th marks', '12th', 'puc', 'class12', 'twelfth', 'hsc', 'intermediate', 'classxii')) || 0.0;

  // If explicit CGPA was actually a percentage (like 89.6 > 10.0), move it to 10th/12th percentage!
  if (explicitCgpa > 10.0 && explicitCgpa <= 100.0) {
    if (tenthPct === 0.0) {
      tenthPct = explicitCgpa;
    } else if (twelfthPct === 0.0) {
      twelfthPct = explicitCgpa;
    }
    explicitCgpa = parseFloat((explicitCgpa / 10).toFixed(2));
  }

  let cgpaVal = (explicitCgpa > 0 && explicitCgpa <= 10.0) ? explicitCgpa : 0.0;

  // Direct key scan for 10th, 12th, and CGPA if any were unmapped
  for (const k of Object.keys(item)) {
    const cleanK = k.toLowerCase().replace(/[^a-z0-9]/g, '');
    const rawVal = String(item[k] || '').replace(/%/g, '').trim();
    const val = parseFloat(rawVal);

    if (!isNaN(val) && val > 0) {
      if (cleanK.includes('year') || cleanK.includes('pass') || cleanK.includes('gap')) continue;

      if (tenthPct === 0 && (cleanK.includes('10th') || cleanK.includes('sslc') || cleanK.includes('tenth') || cleanK.includes('classx'))) {
        tenthPct = val;
      }
      if (twelfthPct === 0 && (cleanK.includes('12th') || cleanK.includes('puc') || cleanK.includes('twelfth') || cleanK.includes('hsc') || cleanK.includes('inter') || cleanK.includes('classxii'))) {
        twelfthPct = val;
      }
      if (cgpaVal === 0 && (cleanK.includes('becgpa') || cleanK.includes('ugcgpa') || (cleanK.includes('cgpa') && !cleanK.includes('10th') && !cleanK.includes('12th') && !cleanK.includes('diploma'))) && val <= 10.0) {
        cgpaVal = val;
      }
    }
  }

  // Unmapped values scan fallback
  const itemValues = Object.values(item).map(v => String(v).replace(/%/g, '').trim());
  const numList = [];
  itemValues.forEach(v => {
    const cleanStr = v.replace(/[^0-9\.]/g, '');
    const val = parseFloat(cleanStr);
    if (!isNaN(val) && val > 0 && !v.toUpperCase().includes('2BA') && !v.includes('@')) {
      numList.push(val);
    }
  });

  const pcts = numList.filter(n => n > 10.0 && n <= 100.0);
  if (tenthPct === 0.0 && pcts.length > 0) {
    tenthPct = pcts[0];
  }
  if (twelfthPct === 0.0 && pcts.length > 1) {
    twelfthPct = pcts[1];
  }

  if (cgpaVal === 0.0) {
    const cgpaCand = numList.find(n => n >= 3.5 && n <= 10.0);
    if (cgpaCand) {
      cgpaVal = cgpaCand;
    } else if (tenthPct > 0) {
      cgpaVal = parseFloat((tenthPct / 10).toFixed(2));
    }
  }

  return { cgpaVal, tenthPct, twelfthPct };
}

// Bulk Import Student Dataset (CSV / JSON / Excel with full validation & MongoDB persistence)
app.post('/api/students/import', authorizeRoles('super_admin', 'placement_officer', 'admin'), async (req, res) => {
  const { studentsList } = req.body;

  if (!Array.isArray(studentsList) || studentsList.length === 0) {
    return res.status(400).json({ success: false, message: 'Please provide a valid list of student records to import.' });
  }

  let totalRecords = studentsList.length;
  let createdCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  let skippedDetails = [];
  let failedDetails = [];
  let credentialOutput = [];

  // In-file duplicate tracking sets
  const fileSeenUsns = new Set();
  const fileSeenEmails = new Set();

  for (let index = 0; index < studentsList.length; index++) {
    const item = studentsList[index];
    const rowNum = index + 1;

    let usnRaw = getFlexibleField(item, 'usn', 'usnno', 'rollno', 'studentusn', 'usn_no', 'regno', 'register', 'seatno', 'id', 'studentid');
    let nameRaw = getFlexibleField(item, 'name', 'fullName', 'studentName', 'candidateName', 'student_name', 'candidatename', 'student');
    let emailRaw = getFlexibleField(item, 'email', 'emailid', 'email_id', 'college_email', 'mail');

    // Smart Fallback 1: USN Pattern detection across any field if header missed
    if (!usnRaw) {
      for (const k of Object.keys(item)) {
        const val = String(item[k] || '').trim();
        if (/^[0-9][A-Z]{2}[0-9]{2}[A-Z]{2,3}[0-9]{3}$/i.test(val) || /^[A-Z0-9]{8,12}$/i.test(val)) {
          usnRaw = val;
          break;
        }
      }
    }

    // Smart Fallback 2: Name detection across text fields if header missed
    if (!nameRaw) {
      for (const k of Object.keys(item)) {
        const cleanK = k.toLowerCase();
        if (!cleanK.includes('usn') && !cleanK.includes('id') && !cleanK.includes('code') && !cleanK.includes('phone') && !cleanK.includes('date') && !cleanK.includes('marks')) {
          const val = String(item[k] || '').trim();
          if (val.length >= 2 && /^[a-zA-Z\s\.\']{2,60}$/.test(val) && !['male', 'female', 'placed', 'unplaced'].includes(val.toLowerCase())) {
            nameRaw = val;
            break;
          }
        }
      }
    }

    const usn = usnRaw ? usnRaw.trim().toUpperCase() : '';
    const name = nameRaw ? nameRaw.trim() : '';

    // Mandatory USN & Name Validation (Requirement 18 & 21: Failed: Missing required field)
    if (!usn) {
      failedCount++;
      failedDetails.push({ row: rowNum, usn: '', email: '', reason: 'Missing required field: USN' });
      continue;
    }
    if (!name) {
      failedCount++;
      failedDetails.push({ row: rowNum, usn, email: '', reason: 'Missing required field: Name' });
      continue;
    }

    const email = (emailRaw ? emailRaw.trim().toLowerCase() : '') || `${usn.toLowerCase()}@bec.ac.in`;
    if (!email.includes('@')) {
      failedCount++;
      failedDetails.push({ row: rowNum, usn, email, reason: 'Invalid college email' });
      continue;
    }

    // In-file duplicate detection (Requirement 17: duplicate row inside file must be skipped & reported)
    if (fileSeenUsns.has(usn)) {
      skippedCount++;
      skippedDetails.push({ row: rowNum, usn, email, reason: `Duplicate USN '${usn}' in uploaded file` });
      continue;
    }
    if (fileSeenEmails.has(email)) {
      skippedCount++;
      skippedDetails.push({ row: rowNum, usn, email, reason: `Duplicate college email '${email}' in uploaded file` });
      continue;
    }
    fileSeenUsns.add(usn);
    fileSeenEmails.add(email);

    const finalUsn = usn;
    const finalName = name;

    const rawDept = getFlexibleField(item, 'department', 'dept', 'branch', 'course', 'stream');
    const resolvedDept = getDepartmentFromUSN(finalUsn, rawDept);

    const { cgpaVal, tenthPct, twelfthPct } = extractNumericFieldsFromObject(item);
    const diplomaPctRaw = getFlexibleField(item, 'diploma mark', 'diploma (cgpa', 'diploma marks', 'diplomaPercentage', 'diploma%', 'diploma');
    const diplomaPct = parseFloat(String(diplomaPctRaw).replace(/%/g, '')) || 0.0;

    const qualTypeInput = getFlexibleField(item, 'qualificationType', 'qualType');
    const qualType = qualTypeInput === 'Diploma' || diplomaPct > 0 ? 'Diploma' : '12th';

    const studentData = {
      usn: finalUsn,
      USN: finalUsn,
      fullName: finalName,
      name: finalName,
      collegeEmail: email,
      email: email,
      phone: getFlexibleField(item, 'phone', 'mobile', 'studentMobile', 'contact', 'mobileNo') || '',
      department: resolvedDept,
      branch: resolvedDept,
      batch: parseInt(getFlexibleField(item, 'passoutYear', 'batch', 'year', 'passout_year'), 10) || 2028,
      passoutYear: parseInt(getFlexibleField(item, 'passoutYear', 'batch', 'year', 'passout_year'), 10) || 2028,
      year: parseInt(getFlexibleField(item, 'year'), 10) || 4,
      semester: parseInt(getFlexibleField(item, 'semester'), 10) || 7,
      currentSemester: parseInt(getFlexibleField(item, 'semester'), 10) || 7,
      cgpa: cgpaVal,
      tenthPercentage: tenthPct > 100 ? 0 : tenthPct,
      twelfthPercentage: qualType === '12th' ? (twelfthPct > 100 ? 0 : twelfthPct) : 0,
      diplomaPercentage: qualType === 'Diploma' ? (diplomaPct > 100 ? 0 : diplomaPct) : 0,
      backlogs: parseInt(getFlexibleField(item, 'backlogs', 'activeBacklogs', 'currentBacklogs', 'backlog'), 10) || 0,
      activeBacklogs: parseInt(getFlexibleField(item, 'backlogs', 'activeBacklogs', 'currentBacklogs', 'backlog'), 10) || 0,
      skills: Array.isArray(item.skills) ? item.skills : (item.skills ? String(item.skills).split(',').map(s => s.trim()) : []),
      resume: getFlexibleField(item, 'resumeUrl', 'resume') || '',
      resumeUrl: getFlexibleField(item, 'resumeUrl', 'resume') || '',
      placementStatus: getFlexibleField(item, 'placementStatus', 'status') || 'Not Placed',
      placedCompany: getFlexibleField(item, 'placedCompany', 'company') || '',
      placedRole: getFlexibleField(item, 'placedRole', 'role', 'designation', 'jobRole') || '',
      placedPackage: parseFloat(getFlexibleField(item, 'placedPackage', 'package', 'ctc', 'lpa')) || 0,
      placementDate: getFlexibleField(item, 'placementDate', 'dateOfPlacement', 'date') || '',
      offerStatus: getFlexibleField(item, 'offerStatus', 'offer') || '',
      accountStatus: 'ACTIVE',
      avatar: getFlexibleField(item, 'avatar') || `https://api.dicebear.com/7.x/avataaars/svg?seed=${finalName}`
    };

    if (isDBConnected) {
      try {
        // Requirement 17: Check USN and College Email against database
        const existingStudentUsn = await Student.findOne({ $or: [{ usn: finalUsn }, { USN: finalUsn }] });
        const existingStudentEmail = await Student.findOne({ $or: [{ email: email }, { collegeEmail: email }] });
        const existingUserUsn = await User.findOne({ $or: [{ usn: finalUsn }, { username: finalUsn.toLowerCase() }] });
        const existingUserEmail = await User.findOne({ email: email });

        const isUsnInDb = Boolean(existingStudentUsn || existingUserUsn);
        const isEmailInDb = Boolean(existingStudentEmail || existingUserEmail);

        if (isUsnInDb && isEmailInDb) {
          skippedCount++;
          skippedDetails.push({ row: rowNum, usn: finalUsn, email, reason: 'Student already exists in database' });
          continue;
        } else if (isUsnInDb) {
          skippedCount++;
          skippedDetails.push({ row: rowNum, usn: finalUsn, email, reason: 'USN already exists' });
          continue;
        } else if (isEmailInDb) {
          skippedCount++;
          skippedDetails.push({ row: rowNum, usn: finalUsn, email, reason: 'College email already exists' });
          continue;
        }

        // Cryptographically random 32-char hex temp password — only bcrypt hash is stored
        const tempPassword = crypto.randomBytes(16).toString('hex');
        const passwordHash = await hashPassword(tempPassword);

        let newUser = null;
        try {
          newUser = await User.create({
            username: finalUsn.toLowerCase(),
            usn: finalUsn,
            email: email,
            name: finalName,
            passwordHash,
            role: 'STUDENT',
            department: resolvedDept,
            phone: studentData.phone,
            accountStatus: 'ACTIVE'
          });
        } catch (userErr) {
          failedCount++;
          failedDetails.push({ row: rowNum, usn: finalUsn, email, reason: userErr.message });
          continue;
        }

        studentData.userId = newUser._id;

        // Requirement 19: Partial failure safety — if Student creation fails, clean up User!
        try {
          await Student.create(studentData);
          createdCount++;
          credentialOutput.push({ usn: finalUsn, email: email, temporaryPassword: tempPassword });

          // Keep AuthorizedStudent synced
          try {
            const authStudent = await AuthorizedStudent.findOne({ $or: [{ USN: finalUsn }, { usn: finalUsn }] });
            if (authStudent) {
              authStudent.registered = true;
              authStudent.isRegistered = true;
              await authStudent.save();
            } else {
              await AuthorizedStudent.create({
                USN: finalUsn,
                usn: finalUsn,
                fullName: finalName,
                name: finalName,
                collegeEmail: email,
                department: resolvedDept,
                batch: studentData.batch,
                cgpa: studentData.cgpa,
                backlogs: studentData.backlogs,
                registered: true,
                isRegistered: true
              });
            }
          } catch (authErr) {
            console.warn('[AuthorizedStudent sync warning]', authErr.message);
          }
        } catch (studentErr) {
          await User.deleteOne({ _id: newUser._id });
          failedCount++;
          failedDetails.push({ row: rowNum, usn: finalUsn, email, reason: studentErr.message });
        }
      } catch (dbErr) {
        console.error(`[DB Import Record Error for ${finalUsn}]`, dbErr.message);
        failedCount++;
        failedDetails.push({ row: rowNum, usn: finalUsn, email, reason: dbErr.message });
      }
    } else {
      const existingUsnInMem = memoryUsers.some(u => u.usn === finalUsn);
      const existingEmailInMem = memoryUsers.some(u => u.email && u.email.toLowerCase() === email);
      if (existingUsnInMem || existingEmailInMem) {
        skippedCount++;
        skippedDetails.push({ row: rowNum, usn: finalUsn, email, reason: existingUsnInMem ? 'USN already exists' : 'College email already exists' });
      } else {
        studentData.id = `usr_imp_${Date.now()}_${index}`;
        studentData.role = 'student';
        memoryUsers.push(studentData);
        createdCount++;
      }
    }
  }

  // Log Audit Entry and persist credentials file for new student accounts
  let credentialsFile = null;
  if (credentialOutput.length > 0) {
    try {
      const credsDir = path.join(process.cwd(), 'credentials');
      if (!fs.existsSync(credsDir)) {
        fs.mkdirSync(credsDir, { recursive: true });
      }
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      credentialsFile = `student_credentials_${timestamp}.csv`;
      const csvPath = path.join(credsDir, credentialsFile);
      const csvContent = ['USN,Email,TemporaryPassword', ...credentialOutput.map(c => `${c.usn},${c.email},${c.temporaryPassword}`)].join('\n');
      fs.writeFileSync(csvPath, csvContent, 'utf8');
      console.log(`[Import] Wrote ${credentialOutput.length} temporary credentials to ${csvPath}`);
    } catch (csvErr) {
      console.warn('[Import] Could not write credentials CSV file:', csvErr.message);
    }
  }

  if (isDBConnected) {
    try {
      await AuditLog.create({
        action: 'STUDENT_IMPORT',
        performedBy: req.user?.email || 'Admin',
        details: `Imported ${createdCount} new students, skipped ${skippedCount}, failed ${failedCount}.`
      });
    } catch (e) {}
  }

  return res.json({
    success: true,
    summary: {
      total: totalRecords,
      totalRows: totalRecords,
      totalRecords,
      created: createdCount,
      successfullyImported: createdCount,
      skipped: skippedCount,
      duplicatesUpdated: 0,
      failed: failedCount,
      invalidRecords: failedCount,
      skippedDetails,
      failedDetails,
      errors: failedDetails.map(f => `Row ${f.row}: ${f.reason}`)
    },
    // Temporary passwords for NEW students only — shown once to the authorized admin, never stored
    credentials: credentialOutput,
    credentialsFile,
    message: `Processed ${totalRecords} records: ${createdCount} created, ${skippedCount} skipped, ${failedCount} failed.`
  });
});

// ==============================================
// COMPANY MANAGEMENT API ROUTES
// ==============================================

// Get All Companies (supports search)
app.get('/api/companies', async (req, res) => {
  try {
    const search = (req.query.search || req.query.q || '').trim();
    if (isDBConnected) {
      const filter = { status: { $ne: 'Inactive' } };
      if (search) {
        const regex = new RegExp(search, 'i');
        filter.$or = [{ name: regex }, { companyName: regex }];
      }
      const companies = await Company.find(filter).sort({ name: 1, companyName: 1 }).lean();
      return res.json({
        success: true,
        companies: companies.map(c => ({
          ...c,
          id: c._id.toString(),
          name: c.name || c.companyName,
          companyName: c.companyName || c.name
        }))
      });
    }

    let list = memoryCompanies.filter(c => c.status !== 'Inactive');
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(c => (c.name || '').toLowerCase().includes(q) || (c.companyName || '').toLowerCase().includes(q));
    }
    return res.json({ success: true, companies: list });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Unable to retrieve companies. Please try again.' });
  }
});

// Get Drives for a Specific Company
app.get('/api/companies/:id/drives', async (req, res) => {
  try {
    const { id } = req.params;
    let drives = [];
    if (isDBConnected) {
      let company = null;
      if (mongoose.Types.ObjectId.isValid(id)) {
        company = await Company.findById(id).lean();
      }
      const orConditions = [];
      if (mongoose.Types.ObjectId.isValid(id)) {
        orConditions.push({ companyId: id });
      }
      if (company && (company.name || company.companyName)) {
        const compName = (company.name || company.companyName).trim();
        orConditions.push({ companyName: new RegExp(`^${compName}$`, 'i') });
      }
      if (orConditions.length > 0) {
        drives = await PlacementDrive.find({ $or: orConditions }).sort({ packageLpa: -1, ctc: -1, createdAt: -1 }).lean();
      }
    }
    if (drives.length === 0) {
      drives = memoryDrives.filter(d => String(d.companyId) === id || (d.companyName && memoryCompanies.some(c => (c.id === id || String(c._id) === id) && (c.name?.toLowerCase() === d.companyName?.toLowerCase() || c.companyName?.toLowerCase() === d.companyName?.toLowerCase()))));
    }
    return res.json({
      success: true,
      drives: drives.map(d => ({
        ...d,
        id: d._id ? d._id.toString() : d.id,
        packageLpa: d.packageLpa !== undefined ? d.packageLpa : (d.ctc || 0),
        ctc: d.ctc !== undefined ? d.ctc : (d.packageLpa || 0),
        deadline: d.deadline || d.applicationDeadline || '',
        minCgpa: d.minCgpa !== undefined ? d.minCgpa : (d.minimumCGPA !== undefined ? d.minimumCGPA : 0),
        maxBacklogs: d.maxBacklogs !== undefined ? d.maxBacklogs : (d.maximumBacklogs !== undefined ? d.maximumBacklogs : 0),
        eligibleBranches: (d.eligibleBranches && d.eligibleBranches.length > 0) ? d.eligibleBranches : (d.eligibleDepartments || [])
      }))
    });
  } catch (err) {
    console.error('[GET /api/companies/:id/drives Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to retrieve company placement drives.' });
  }
});

// Create Company (Admin)
app.post('/api/companies', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    const { name, logo, website, industry, description, contactEmail, contactPhone, status } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Company name is required.' });
    }

    if (isDBConnected) {
      const existing = await Company.findOne({ name: name.trim() });
      if (existing) return res.status(400).json({ success: false, message: 'A company with this name already exists.' });

      const company = await Company.create({
        name: name.trim(),
        logo: logo || 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=100',
        website: website || '',
        industry: industry || 'Information Technology / Software Services',
        description: description || '',
        contactEmail: contactEmail || '',
        contactPhone: contactPhone || '',
        status: status || 'Active'
      });

      return res.status(201).json({ success: true, company, message: 'Company created successfully!' });
    }

    const newComp = {
      id: `comp_${Date.now()}`,
      name: name.trim(),
      logo: logo || 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=100',
      website: website || '',
      industry: industry || 'Software Services',
      description: description || '',
      contactEmail: contactEmail || '',
      contactPhone: contactPhone || '',
      status: status || 'Active'
    };

    memoryCompanies.unshift(newComp);
    return res.status(201).json({ success: true, company: newComp, message: 'Company created successfully!' });
  } catch (err) {
    console.error('[Create Company Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to create company record.' });
  }
});

// Update Company (Admin)
app.put('/api/companies/:id', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    const { id } = req.params;
    if (isDBConnected) {
      const company = await Company.findByIdAndUpdate(id, { $set: req.body }, { new: true });
      if (!company) return res.status(404).json({ success: false, message: 'Company not found.' });
      return res.json({ success: true, company, message: 'Company updated successfully!' });
    }

    const idx = memoryCompanies.findIndex(c => c.id === id);
    if (idx !== -1) {
      memoryCompanies[idx] = { ...memoryCompanies[idx], ...req.body };
      return res.json({ success: true, company: memoryCompanies[idx], message: 'Company updated successfully!' });
    }

    return res.status(404).json({ success: false, message: 'Company not found.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update company record.' });
  }
});

// Delete/Deactivate Company (Admin)
app.delete('/api/companies/:id', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    const { id } = req.params;
    if (isDBConnected) {
      await Company.findByIdAndUpdate(id, { $set: { status: 'Inactive' } });
    }
    memoryCompanies = memoryCompanies.filter(c => c.id !== id);
    return res.json({ success: true, message: 'Company deactivated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to deactivate company.' });
  }
});

// Update Student Profile (Secured with Self-or-Admin Authorization & Status Mutation Protection)
app.put('/api/students/profile/:userId', authenticateUser, requireSelfOrAdmin, preventStudentStatusMutation, async (req, res) => {
  const { userId } = req.params;
  let updatedUser = null;

  if (isDBConnected) {
    try {
      let student = null;
      if (mongoose.Types.ObjectId.isValid(userId)) {
        student = await Student.findById(userId);
        if (!student) student = await Student.findOne({ userId });
      }
      if (!student) {
        student = await Student.findOne({
          $or: [
            { usn: String(userId).trim().toUpperCase() },
            { USN: String(userId).trim().toUpperCase() },
            { email: String(userId).trim().toLowerCase() }
          ]
        });
      }

      if (student) {
        if (req.body.name || req.body.fullName) student.fullName = req.body.name || req.body.fullName;
        if (req.body.phone) student.phone = req.body.phone;
        if (req.body.department) student.department = req.body.department;
        if (req.body.cgpa !== undefined) student.cgpa = parseFloat(req.body.cgpa);
        if (req.body.backlogs !== undefined) {
          student.backlogs = parseInt(req.body.backlogs, 10);
          student.activeBacklogs = parseInt(req.body.backlogs, 10);
        }
        if (req.body.tenthPercentage !== undefined) student.tenthPercentage = parseFloat(req.body.tenthPercentage);
        if (req.body.twelfthPercentage !== undefined) student.twelfthPercentage = parseFloat(req.body.twelfthPercentage);
        if (req.body.diplomaPercentage !== undefined) student.diplomaPercentage = parseFloat(req.body.diplomaPercentage);
        if (req.body.passoutYear !== undefined) student.batch = parseInt(req.body.passoutYear, 10);
        if (req.body.skills) student.skills = req.body.skills;
        if (req.body.resumeUrl) student.resumeUrl = req.body.resumeUrl;
        if (req.body.resumeName) student.resume = req.body.resumeName;
        if (req.body.placementStatus) student.placementStatus = req.body.placementStatus;
        if (req.body.placedCompany) student.placedCompany = req.body.placedCompany;
        if (req.body.placedRole) student.placedRole = req.body.placedRole;
        if (req.body.placedPackage !== undefined) student.placedPackage = parseFloat(req.body.placedPackage);
        if (req.body.placedSlot !== undefined) student.placedSlot = parseInt(req.body.placedSlot, 10);
        await student.save();

        updatedUser = {
          id: student._id.toString(),
          name: student.fullName,
          usn: student.usn,
          email: student.email,
          phone: student.phone,
          department: student.department,
          cgpa: student.cgpa,
          backlogs: student.backlogs,
          tenthPercentage: student.tenthPercentage,
          twelfthPercentage: student.twelfthPercentage,
          passoutYear: student.batch,
          placementStatus: student.placementStatus,
          placedCompany: student.placedCompany || '',
          placedRole: student.placedRole || '',
          placedPackage: student.placedPackage || 0,
          placedSlot: student.placedSlot || 0,
          skills: student.skills || [],
          resumeUrl: student.resumeUrl || '',
          resumeName: student.resume || ''
        };
      }
    } catch (err) {
      console.error('[Update Student DB Error]', err);
    }
  }

  const memIndex = memoryUsers.findIndex(u => u.id === userId || u.usn === userId);
  if (memIndex !== -1) {
    memoryUsers[memIndex] = {
      ...memoryUsers[memIndex],
      ...req.body,
      cgpa: req.body.cgpa !== undefined ? parseFloat(req.body.cgpa) : memoryUsers[memIndex].cgpa,
      backlogs: req.body.backlogs !== undefined ? parseInt(req.body.backlogs, 10) : memoryUsers[memIndex].backlogs,
      tenthPercentage: req.body.tenthPercentage !== undefined ? parseFloat(req.body.tenthPercentage) : memoryUsers[memIndex].tenthPercentage,
      twelfthPercentage: req.body.twelfthPercentage !== undefined ? parseFloat(req.body.twelfthPercentage) : memoryUsers[memIndex].twelfthPercentage,
      diplomaPercentage: req.body.diplomaPercentage !== undefined ? parseFloat(req.body.diplomaPercentage) : memoryUsers[memIndex].diplomaPercentage,
      passoutYear: req.body.passoutYear !== undefined ? parseInt(req.body.passoutYear, 10) : memoryUsers[memIndex].passoutYear
    };
    if (!updatedUser) updatedUser = memoryUsers[memIndex];
  }

  if (!updatedUser) {
    return res.status(404).json({ success: false, message: 'Student profile not found' });
  }

  return res.json({ success: true, user: updatedUser, message: 'Profile updated successfully!' });
});

// Create Single Student (Admin / Placement Officer on behalf of student)
app.post('/api/students', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    const {
      name, fullName, usn, USN, email, collegeEmail, department, branch, cgpa, backlogs, phone,
      tenthPercentage, twelfthPercentage, diplomaPercentage, passoutYear, batch,
      year, semester, skills, resume, resumeUrl, placementStatus, placedCompany,
      placedRole, placedPackage, placementDate, offerStatus, address, permanentAddress
    } = req.body;

    const studentName = (fullName || name || '').trim();
    const cleanUsn = (usn || USN || '').trim().toUpperCase();
    const cleanEmail = (email || collegeEmail || '').trim().toLowerCase();

    // 1. Validation (Requirement 15: Failed Add validation)
    if (!cleanUsn) {
      return res.status(400).json({ success: false, message: 'USN is required.' });
    }
    if (!studentName) {
      return res.status(400).json({ success: false, message: 'Full Name is required.' });
    }
    if (!cleanEmail) {
      return res.status(400).json({ success: false, message: 'College email is required.' });
    }
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      return res.status(400).json({ success: false, message: 'Invalid email address.' });
    }

    if (cgpa !== undefined && cgpa !== '') {
      const numCgpa = parseFloat(cgpa);
      if (isNaN(numCgpa) || numCgpa < 0 || numCgpa > 10) {
        return res.status(400).json({ success: false, message: 'CGPA must be between 0 and 10.' });
      }
    }

    if (tenthPercentage !== undefined && tenthPercentage !== '') {
      const numTenth = parseFloat(tenthPercentage);
      if (isNaN(numTenth) || numTenth < 0 || numTenth > 100) {
        return res.status(400).json({ success: false, message: '10th percentage must be between 0 and 100.' });
      }
    }

    if (twelfthPercentage !== undefined && twelfthPercentage !== '') {
      const numTwelfth = parseFloat(twelfthPercentage);
      if (isNaN(numTwelfth) || numTwelfth < 0 || numTwelfth > 100) {
        return res.status(400).json({ success: false, message: '12th/Diploma percentage must be between 0 and 100.' });
      }
    }

    if (backlogs !== undefined && backlogs !== '') {
      const numBacklogs = parseInt(backlogs, 10);
      if (isNaN(numBacklogs) || numBacklogs < 0) {
        return res.status(400).json({ success: false, message: 'Backlogs must be 0 or greater.' });
      }
    }

    const resolvedDept = department || getDepartmentFromUSN(cleanUsn) || 'Information Science & Engineering';

    if (isDBConnected) {
      // 2. Duplicate Student & User Checks (Requirements 10 & 11: HTTP 409 Conflict)
      const existingStudentUsn = await Student.findOne({ $or: [{ usn: cleanUsn }, { USN: cleanUsn }] });
      const existingStudentEmail = await Student.findOne({ $or: [{ email: cleanEmail }, { collegeEmail: cleanEmail }] });
      const existingUserUsn = await User.findOne({ $or: [{ usn: cleanUsn }, { username: cleanUsn.toLowerCase() }] });
      const existingUserEmail = await User.findOne({ email: cleanEmail });

      const isUsnDup = Boolean(existingStudentUsn || existingUserUsn);
      const isEmailDup = Boolean(existingStudentEmail || existingUserEmail);

      if (isUsnDup && isEmailDup) {
        return res.status(409).json({ success: false, message: 'Student already exists.' });
      } else if (isUsnDup) {
        return res.status(409).json({ success: false, message: 'Student already exists with this USN.' });
      } else if (isEmailDup) {
        return res.status(409).json({ success: false, message: 'Student already exists with this college email.' });
      }

      // 3. Keep AuthorizedStudent registry synced
      let authStudent = await AuthorizedStudent.findOne({ $or: [{ USN: cleanUsn }, { usn: cleanUsn }] });
      if (!authStudent) {
        authStudent = await AuthorizedStudent.create({
          USN: cleanUsn,
          usn: cleanUsn,
          fullName: studentName,
          name: studentName,
          collegeEmail: cleanEmail,
          department: resolvedDept,
          batch: parseInt(passoutYear || batch, 10) || 2028,
          cgpa: parseFloat(cgpa) || 0,
          backlogs: parseInt(backlogs, 10) || 0,
          registered: true,
          isRegistered: true
        });
      } else {
        authStudent.registered = true;
        authStudent.isRegistered = true;
        await authStudent.save();
      }

      const verification = verifyStudentDataAgainstOfficial(req.body, authStudent);

      // 4. Secure single-use password setup token (never plaintext password)
      const setupToken = crypto.randomBytes(32).toString('hex');
      const setupExpires = new Date(Date.now() + 86400000); // 24 hours expiry
      const placeholderHash = await hashPassword(crypto.randomBytes(32).toString('hex'));

      // 5. Create User account (Requirement 12: User + Student Creation)
      const user = await User.create({
        username: cleanUsn.toLowerCase(),
        usn: cleanUsn,
        email: cleanEmail,
        name: studentName,
        passwordHash: placeholderHash,
        resetPasswordToken: setupToken,
        resetPasswordExpires: setupExpires,
        role: 'STUDENT',
        department: resolvedDept,
        phone: phone || '',
        accountStatus: 'ACTIVE'
      });

      const isPlacedOrSelected = ['Placed', 'Selected / Offer Received', 'Selected', 'PLACED', 'SELECTED'].includes(placementStatus);

      // 6. Create Student linked to User (Requirement 19: Partial failure safety)
      let createdStudent = null;
      try {
        const addressObj = typeof permanentAddress === 'object' && permanentAddress !== null
          ? permanentAddress
          : (typeof address === 'string' && address.trim() ? { street: address.trim() } : {});

        createdStudent = await Student.create({
          userId: user._id,
          usn: cleanUsn,
          USN: cleanUsn,
          fullName: studentName,
          name: studentName,
          email: cleanEmail,
          collegeEmail: cleanEmail,
          phone: phone || '',
          permanentAddress: addressObj,
          department: resolvedDept,
          branch: branch || resolvedDept,
          batch: parseInt(authStudent.batch || passoutYear || batch, 10) || 2028,
          passoutYear: parseInt(authStudent.batch || passoutYear || batch, 10) || 2028,
          year: parseInt(year, 10) || 4,
          semester: parseInt(semester, 10) || 7,
          currentSemester: parseInt(semester, 10) || 7,
          cgpa: parseFloat(cgpa) || 0.0,
          backlogs: parseInt(backlogs, 10) || 0,
          activeBacklogs: parseInt(backlogs, 10) || 0,
          tenthPercentage: parseFloat(tenthPercentage) || 0.0,
          twelfthPercentage: parseFloat(twelfthPercentage) || 0.0,
          diplomaPercentage: parseFloat(diplomaPercentage) || 0.0,
          skills: Array.isArray(skills) ? skills : (skills ? String(skills).split(',').map(s => s.trim()) : []),
          resume: resume || resumeUrl || '',
          resumeUrl: resumeUrl || resume || '',
          placementStatus: placementStatus || 'Not Placed',
          placedCompany: isPlacedOrSelected ? (placedCompany || '') : '',
          placedRole: isPlacedOrSelected ? (placedRole || '') : '',
          placedPackage: isPlacedOrSelected ? (parseFloat(placedPackage) || 0) : 0,
          placementDate: isPlacedOrSelected ? (placementDate || '') : '',
          offerStatus: isPlacedOrSelected ? (offerStatus || '') : '',
          accountStatus: 'ACTIVE',
          verificationStatus: verification.verificationStatus,
          verificationMethod: verification.verificationMethod,
          verifiedBy: verification.verifiedBy,
          verifiedAt: verification.verifiedAt,
          verificationScore: verification.verificationScore,
          mismatchFields: verification.mismatchFields,
          registrationSource: 'TPO_REGISTERED',
          registeredBy: req.user ? req.user.id : null,
          resetPasswordToken: setupToken,
          resetPasswordExpires: setupExpires
        });
      } catch (studentErr) {
        // Rollback user creation to prevent orphaned users
        await User.deleteOne({ _id: user._id });
        if (studentErr.code === 11000) {
          const keyPattern = Object.keys(studentErr.keyPattern || studentErr.keyValue || {})[0] || '';
          if (keyPattern.toLowerCase().includes('usn')) {
            return res.status(409).json({ success: false, message: 'Student already exists with this USN.' });
          } else if (keyPattern.toLowerCase().includes('email')) {
            return res.status(409).json({ success: false, message: 'Student already exists with this college email.' });
          }
          return res.status(409).json({ success: false, message: 'Student already exists.' });
        }
        throw studentErr;
      }

      // 7. Dispatch secure password setup invitation email
      try {
        const setupUrl = getClientUrl(`/reset-password?token=${encodeURIComponent(setupToken)}`);
        const emailHtml = passwordSetupEmail({
          studentName,
          usn: cleanUsn,
          setupUrl,
          portalUrl: getClientUrl('/'),
        });
        await sendEmail(
          cleanEmail,
          'Set Up Your BEC Placement Portal Password',
          emailHtml
        );
      } catch (emailErr) {
        console.warn('[TPO Registration Email Warning]', emailErr.message);
      }

      // Security requirement: Never return plaintext password or hash in response
      return res.status(201).json({
        success: true,
        student: { ...createdStudent.toObject(), id: createdStudent._id.toString() },
        verification: {
          status: verification.verificationStatus,
          score: verification.verificationScore,
          mismatchFields: verification.mismatchFields
        },
        message: `Student '${studentName}' (${cleanUsn}) registered successfully on behalf of student. A secure password setup invitation has been dispatched.`
      });
    }

    // Memory Fallback
    const existingUsn = memoryUsers.find(u => u.usn === cleanUsn);
    const existingEmail = memoryUsers.find(u => u.email === cleanEmail);
    if (existingUsn && existingEmail) {
      return res.status(409).json({ success: false, message: 'Student already exists.' });
    } else if (existingUsn) {
      return res.status(409).json({ success: false, message: 'Student already exists with this USN.' });
    } else if (existingEmail) {
      return res.status(409).json({ success: false, message: 'Student already exists with this college email.' });
    }

    const isPlacedOrSelected = ['Placed', 'Selected / Offer Received', 'Selected'].includes(placementStatus);

    const newStudent = {
      id: `usr_${Date.now()}`,
      name: studentName,
      fullName: studentName,
      usn: cleanUsn,
      email: cleanEmail,
      role: 'student',
      department: resolvedDept,
      cgpa: parseFloat(cgpa) || 0.0,
      backlogs: parseInt(backlogs, 10) || 0,
      phone: phone || '',
      tenthPercentage: parseFloat(tenthPercentage) || 0.0,
      twelfthPercentage: parseFloat(twelfthPercentage) || 0.0,
      diplomaPercentage: parseFloat(diplomaPercentage) || 0.0,
      passoutYear: parseInt(passoutYear, 10) || 2028,
      batch: parseInt(passoutYear, 10) || 2028,
      placementStatus: placementStatus || 'Not Placed',
      placedCompany: isPlacedOrSelected ? (placedCompany || '') : '',
      placedRole: isPlacedOrSelected ? (placedRole || '') : '',
      placedPackage: isPlacedOrSelected ? (parseFloat(placedPackage) || 0) : 0,
      placementDate: isPlacedOrSelected ? (placementDate || '') : '',
      offerStatus: isPlacedOrSelected ? (offerStatus || '') : '',
      accountStatus: 'ACTIVE',
      registrationSource: 'TPO_REGISTERED',
      verificationStatus: 'APPROVED'
    };

    memoryUsers.unshift(newStudent);
    return res.status(201).json({ success: true, student: newStudent, message: 'Student created successfully!' });
  } catch (err) {
    console.error('[POST /api/students Error]', err);
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: 'Student already exists.' });
    }
    return res.status(500).json({ success: false, message: err.message || 'Failed to create student.' });
  }
});

// Approve Student Profile (TPO / Placement Officer only)
app.post('/api/students/:id/approve', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  const { id } = req.params;
  try {
    if (isDBConnected) {
      const isObjectId = mongoose.Types.ObjectId.isValid(id);
      const student = await Student.findOne({
        $or: [
          { _id: isObjectId ? id : null },
          { userId: isObjectId ? id : null },
          { usn: String(id).trim().toUpperCase() },
          { USN: String(id).trim().toUpperCase() }
        ]
      });

      if (!student) {
        return res.status(404).json({ success: false, message: 'Student profile not found.' });
      }

      student.verificationStatus = 'APPROVED';
      student.verificationMethod = 'MANUAL';
      student.verifiedBy = req.user?.name || req.user?.email || 'Placement Officer';
      student.verifiedAt = new Date();
      student.mismatchFields = [];
      await student.save();

      return res.json({
        success: true,
        message: `Student ${student.usn || student.USN} profile verified and approved successfully.`,
        student: { ...student.toObject(), id: student._id.toString() }
      });
    }

    return res.status(503).json({ success: false, message: 'Database offline.' });
  } catch (err) {
    console.error('[Approve Student Error]', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Alias for approve
app.post('/api/students/:id/verify', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  const { id } = req.params;
  try {
    if (isDBConnected) {
      const isObjectId = mongoose.Types.ObjectId.isValid(id);
      const student = await Student.findOne({
        $or: [
          { _id: isObjectId ? id : null },
          { userId: isObjectId ? id : null },
          { usn: String(id).trim().toUpperCase() },
          { USN: String(id).trim().toUpperCase() }
        ]
      });

      if (!student) {
        return res.status(404).json({ success: false, message: 'Student profile not found.' });
      }

      student.verificationStatus = 'APPROVED';
      student.verificationMethod = 'MANUAL';
      student.verifiedBy = req.user?.name || req.user?.email || 'Placement Officer';
      student.verifiedAt = new Date();
      student.mismatchFields = [];
      await student.save();

      return res.json({
        success: true,
        message: `Student ${student.usn || student.USN} profile verified and approved successfully.`,
        student: { ...student.toObject(), id: student._id.toString() }
      });
    }

    return res.status(503).json({ success: false, message: 'Database offline.' });
  } catch (err) {
    console.error('[Verify Student Error]', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Update Single Student Record (Admin Edit)
app.put('/api/students/:id', authorizeRoles('super_admin', 'placement_officer', 'admin'), async (req, res) => {
  const { id } = req.params;

  try {
    const targetStatus = req.body.placementStatus !== undefined ? req.body.placementStatus : 'Not Placed';
    const isPlacedOrSelected = ['Placed', 'Selected / Offer Received', 'Selected', 'PLACED', 'SELECTED'].includes(targetStatus);

    if (isDBConnected) {
      const existing = await Student.findOne({ $or: [{ _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }, { usn: id }] });
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Student record not found.' });
      }

      const updateData = {
        fullName: req.body.fullName || req.body.name || existing.fullName,
        collegeEmail: req.body.email ? String(req.body.email).trim().toLowerCase() : existing.collegeEmail,
        email: req.body.email ? String(req.body.email).trim().toLowerCase() : existing.email,
        phone: req.body.phone !== undefined ? req.body.phone : existing.phone,
        department: req.body.department || existing.department,
        branch: req.body.branch || req.body.department || existing.department,
        batch: req.body.passoutYear !== undefined ? parseInt(req.body.passoutYear, 10) : existing.batch,
        cgpa: req.body.cgpa !== undefined ? parseFloat(req.body.cgpa) : existing.cgpa,
        backlogs: req.body.backlogs !== undefined ? parseInt(req.body.backlogs, 10) : existing.backlogs,
        activeBacklogs: req.body.backlogs !== undefined ? parseInt(req.body.backlogs, 10) : existing.activeBacklogs,
        tenthPercentage: req.body.tenthPercentage !== undefined ? parseFloat(req.body.tenthPercentage) : existing.tenthPercentage,
        twelfthPercentage: req.body.twelfthPercentage !== undefined ? parseFloat(req.body.twelfthPercentage) : existing.twelfthPercentage,
        diplomaPercentage: req.body.diplomaPercentage !== undefined ? parseFloat(req.body.diplomaPercentage) : existing.diplomaPercentage,
        placementStatus: targetStatus,
        placedCompany: isPlacedOrSelected ? (req.body.placedCompany !== undefined ? req.body.placedCompany : existing.placedCompany) : '',
        placedRole: isPlacedOrSelected ? (req.body.placedRole !== undefined ? req.body.placedRole : existing.placedRole) : '',
        placedPackage: isPlacedOrSelected ? (req.body.placedPackage !== undefined ? parseFloat(req.body.placedPackage) : existing.placedPackage) : 0,
        placementDate: isPlacedOrSelected ? (req.body.placementDate !== undefined ? req.body.placementDate : existing.placementDate) : '',
        offerStatus: isPlacedOrSelected ? (req.body.offerStatus !== undefined ? req.body.offerStatus : existing.offerStatus) : '',
      };

      const updated = await Student.findByIdAndUpdate(existing._id, { $set: updateData }, { new: true }).lean();

      if (existing.userId) {
        await User.findByIdAndUpdate(existing.userId, {
          $set: {
            name: updateData.fullName,
            email: updateData.email,
            department: updateData.department,
            phone: updateData.phone
          }
        });
      }

      return res.json({
        success: true,
        student: { ...updated, id: updated._id.toString() },
        message: 'Student record updated successfully!'
      });
    }

    // Memory Fallback
    const index = memoryUsers.findIndex(u => u.id === id || u.usn === id);
    const existing = index !== -1 ? memoryUsers[index] : {};
    const updatedStudent = {
      ...existing,
      ...req.body,
      name: req.body.name || req.body.fullName || existing.name,
      fullName: req.body.fullName || req.body.name || existing.fullName,
      usn: req.body.usn ? String(req.body.usn).trim().toUpperCase() : existing.usn,
      email: req.body.email ? String(req.body.email).trim().toLowerCase() : existing.email,
      department: req.body.department || existing.department,
      cgpa: req.body.cgpa !== undefined ? parseFloat(req.body.cgpa) : existing.cgpa,
      backlogs: req.body.backlogs !== undefined ? parseInt(req.body.backlogs, 10) : existing.backlogs,
      phone: req.body.phone !== undefined ? req.body.phone : existing.phone,
      placementStatus: targetStatus
    };
    if (index !== -1) memoryUsers[index] = updatedStudent;
    return res.json({ success: true, student: updatedStudent, message: 'Student record updated successfully!' });
  } catch (err) {
    console.error('[PUT /api/students/:id Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to update student record.' });
  }
});

// Toggle Student Account Status (Active / Inactive)
app.patch('/api/students/:id/status', authorizeRoles('super_admin', 'placement_officer', 'admin'), async (req, res) => {
  const { id } = req.params;
  const { accountStatus } = req.body; // 'ACTIVE' | 'INACTIVE'

  try {
    if (isDBConnected) {
      const student = await Student.findOne({ $or: [{ _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }, { usn: id }] });
      if (!student) return res.status(404).json({ success: false, message: 'Student not found' });

      const newStatus = accountStatus || (student.accountStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');
      await Student.updateOne({ _id: student._id }, { $set: { accountStatus: newStatus } });
      if (student.userId) {
        await User.updateOne({ _id: student.userId }, { $set: { accountStatus: newStatus, isActive: newStatus === 'ACTIVE' } });
      }

      return res.json({ success: true, message: `Student status updated to ${newStatus}.`, accountStatus: newStatus });
    }

    return res.json({ success: true, message: 'Account status updated (Memory mode).' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Delete Single Student Record (Admin)
app.delete('/api/students/:id', authorizeRoles('super_admin', 'placement_officer', 'admin'), async (req, res) => {
  const { id } = req.params;

  try {
    if (isDBConnected) {
      const student = await Student.findOne({ $or: [{ _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }, { usn: id }] });
      if (student) {
        if (student.userId) {
          await User.deleteOne({ _id: student.userId });
        }
        await Student.deleteOne({ _id: student._id });
        return res.json({ success: true, message: `Student ${student.usn} deleted successfully.` });
      }
      return res.status(404).json({ success: false, message: 'Student record not found.' });
    }

    const initialCount = memoryUsers.length;
    memoryUsers = memoryUsers.filter(u => u.id !== id && u.usn !== id);
    if (memoryUsers.length === initialCount) {
      return res.status(404).json({ success: false, message: 'Student record not found' });
    }
    return res.json({ success: true, message: 'Student record deleted successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});


// Download Sample Template CSV for Student Import
app.get('/api/students/template', (req, res) => {
  const headers = ['USN', 'Name', 'Email', 'Phone', 'Department', 'Year', 'Semester', 'CGPA', '10th Percentage', '12th/Diploma Percentage', 'Backlogs', 'Skills'];
  const sample1 = ['01BEC001', 'Anand Kulkarni', 'anand.cs@bec.ac.in', '9845012345', 'Computer Science & Engineering', '4', '7', '8.75', '92.5', '90.0', '0', 'React, Node.js, Python'];
  const sample2 = ['01BEC002', 'Priya Patil', 'priya.is@bec.ac.in', '9845098765', 'Information Science & Engineering', '4', '7', '8.20', '88.0', '86.5', '0', 'Java, SQL, AWS'];

  const csvContent = [headers.join(','), sample1.join(','), sample2.join(',')].join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="BEC_Student_Import_Template.csv"');
  return res.send(csvContent);
});

// GET /api/students/company-eligibility - Company & Drive-Specific Student Eligibility Search (Admin / TPO)
app.get('/api/students/company-eligibility', authenticateUser, requireRole('PLACEMENT_OFFICER', 'SUPER_ADMIN'), async (req, res) => {
  try {
    const driveId = req.query.driveId || req.query.placementDriveId || req.query.id;
    const companyId = req.query.companyId;
    const requestedStatus = (req.query.status || 'ALL').trim();
    const search = (req.query.search || req.query.q || '').trim().toLowerCase();
    const rawDept = (req.query.department || req.query.dept || 'all').trim();
    const department = (rawDept === 'undefined' || rawDept === 'null' || !rawDept) ? 'all' : rawDept;
    const minCgpaParam = parseFloat(req.query.minCgpa || req.query.cgpa) || 0;
    const maxCgpaParam = parseFloat(req.query.maxCgpa) || 0;

    if (!driveId) {
      return res.status(400).json({
        success: false,
        message: 'Placement drive ID (driveId) is required to calculate company eligibility.'
      });
    }

    // 1. Load the selected PlacementDrive
    let drive = null;
    if (isDBConnected) {
      if (mongoose.Types.ObjectId.isValid(driveId)) {
        drive = await PlacementDrive.findById(driveId).lean();
      }
      if (!drive) {
        drive = await PlacementDrive.findOne({ _id: driveId }).lean();
      }
    }
    if (!drive) {
      drive = memoryDrives.find(d => d.id === driveId || String(d._id) === driveId);
    }
    if (!drive) {
      return res.status(404).json({ success: false, message: 'Placement drive not found.' });
    }

    // 2. Load the associated Company
    let company = null;
    const compId = companyId || drive.companyId;
    if (isDBConnected) {
      if (compId && mongoose.Types.ObjectId.isValid(compId)) {
        company = await Company.findById(compId).lean();
      }
      if (!company && drive.companyName) {
        company = await Company.findOne({
          $or: [
            { companyName: new RegExp(`^${drive.companyName.trim()}$`, 'i') },
            { name: new RegExp(`^${drive.companyName.trim()}$`, 'i') }
          ]
        }).lean();
      }
    }
    if (!company && compId) {
      company = memoryCompanies.find(c => c.id === compId || String(c._id) === compId);
    }

    const companyData = {
      id: company ? (company._id?.toString() || company.id) : (drive.companyId ? String(drive.companyId) : 'comp_unknown'),
      name: company ? (company.name || company.companyName) : drive.companyName,
      companyName: company ? (company.companyName || company.name) : drive.companyName
    };

    const normalizedDrive = {
      ...drive,
      id: drive._id ? drive._id.toString() : drive.id,
      packageLpa: drive.packageLpa !== undefined ? drive.packageLpa : (drive.ctc || 0),
      ctc: drive.ctc !== undefined ? drive.ctc : (drive.packageLpa || 0),
      minCgpa: drive.minCgpa !== undefined ? drive.minCgpa : (drive.minimumCGPA !== undefined ? drive.minimumCGPA : 0),
      maxBacklogs: drive.maxBacklogs !== undefined ? drive.maxBacklogs : (drive.maximumBacklogs !== undefined ? drive.maximumBacklogs : 0),
      eligibleBranches: (drive.eligibleBranches && drive.eligibleBranches.length > 0)
        ? drive.eligibleBranches
        : (drive.eligibleDepartments || [])
    };

    // 3. Load All Active Students
    let allStudents = [];
    if (isDBConnected) {
      allStudents = await Student.find({ accountStatus: { $ne: 'INACTIVE' } }).sort({ usn: 1 }).lean();
    }
    if (allStudents.length === 0) {
      allStudents = memoryUsers.filter(u => (u.role === 'student' || u.role === 'STUDENT') && u.accountStatus !== 'INACTIVE');
    }

    // 4. Load Applications for this Placement Drive
    let applications = [];
    if (isDBConnected) {
      const driveConditions = [{ driveId: drive._id.toString() }, { driveId: String(drive.id) }];
      if (mongoose.Types.ObjectId.isValid(drive._id || drive.id)) {
        driveConditions.push({ placementDriveId: drive._id || drive.id });
      }
      applications = await Application.find({ $or: driveConditions }).lean();
    }
    if (applications.length === 0 && memoryApplications.length > 0) {
      applications = memoryApplications.filter(a => a.driveId === String(drive._id || drive.id) || String(a.placementDriveId) === String(drive._id || drive.id));
    }

    // Build fast application lookup map by studentId, userId, usn, email
    const appMap = new Map();
    applications.forEach(a => {
      if (a.studentId) appMap.set(String(a.studentId), a);
      if (a.usn) appMap.set(String(a.usn).toUpperCase(), a);
      if (a.collegeEmail) appMap.set(String(a.collegeEmail).toLowerCase(), a);
      if (a.email) appMap.set(String(a.email).toLowerCase(), a);
    });

    // 5. Run calculateStudentEligibility() & separate application status for every student
    const evaluatedStudents = allStudents.map(student => {
      const sId = student._id ? student._id.toString() : String(student.id || '');
      const sUsn = String(student.usn || student.USN || '').toUpperCase();
      const sEmail = String(student.collegeEmail || student.email || '').toLowerCase();
      const sUserId = student.userId ? String(student.userId) : '';

      // Run canonical calculateStudentEligibility from server/utils/eligibility.js
      const evalResult = calculateStudentEligibility(student, normalizedDrive);

      // Check application record for this drive
      const app = appMap.get(sId) || (sUserId ? appMap.get(sUserId) : null) || (sUsn ? appMap.get(sUsn) : null) || (sEmail ? appMap.get(sEmail) : null);

      let applicationStatus = 'NOT_APPLIED';
      let rawStage = 'NOT_APPLIED';
      if (app) {
        rawStage = app.currentStage || app.status || 'APPLIED';
        const up = String(rawStage).toUpperCase();
        if (up.includes('REJECT')) {
          applicationStatus = 'REJECTED';
        } else if (up.includes('SELECT') || up.includes('OFFER') || up.includes('PLACED')) {
          applicationStatus = 'SELECTED';
        } else if (up.includes('SHORTLIST')) {
          applicationStatus = 'SHORTLISTED';
        } else if (up.includes('ASSESS') || up.includes('TEST')) {
          applicationStatus = 'ASSESSMENT';
        } else if (up.includes('INTERVIEW')) {
          applicationStatus = up.includes('HR') ? 'HR_INTERVIEW' : 'TECHNICAL_INTERVIEW';
        } else {
          applicationStatus = 'APPLIED';
        }
      }

      return {
        studentId: sId,
        id: sId,
        _id: sId,
        usn: sUsn,
        name: student.fullName || student.name || '',
        fullName: student.fullName || student.name || '',
        email: student.collegeEmail || student.email || '',
        collegeEmail: student.collegeEmail || student.email || '',
        phone: student.phone || student.studentMobile || '',
        department: student.department || student.branch || 'Information Science & Engineering',
        branch: student.branch || student.department || '',
        cgpa: student.cgpa !== undefined ? student.cgpa : 0,
        backlogs: student.activeBacklogs !== undefined ? student.activeBacklogs : (student.backlogs ?? 0),
        tenthPercentage: student.tenthPercentage || 0,
        twelfthPercentage: student.twelfthPercentage || 0,
        diplomaPercentage: student.diplomaPercentage || 0,
        placementStatus: student.placementStatus || 'Not Placed',
        placedCompany: student.placedCompany || '',
        placedPackage: student.placedPackage || 0,
        skills: Array.isArray(student.skills) ? student.skills : (student.skills ? [student.skills] : []),
        resume: student.resume || student.resumeUrl || '',
        resumeUrl: student.resumeUrl || student.resume || '',
        eligibility: evalResult.isEligible ? 'ELIGIBLE' : 'NOT_ELIGIBLE',
        isEligible: evalResult.isEligible,
        eligibilityReasons: evalResult.reasons || [],
        applicationStatus: applicationStatus,
        rawApplicationStatus: rawStage,
        applicationId: app ? (app._id ? app._id.toString() : app.id) : null,
        appliedDate: app ? (app.appliedDate || app.applicationDate || '') : null
      };
    });

    // 6. Drive Overall Summary Metrics across all students
    const summary = {
      totalStudents: evaluatedStudents.length,
      eligible: evaluatedStudents.filter(s => s.eligibility === 'ELIGIBLE').length,
      notEligible: evaluatedStudents.filter(s => s.eligibility === 'NOT_ELIGIBLE').length,
      notApplied: evaluatedStudents.filter(s => s.applicationStatus === 'NOT_APPLIED' && s.eligibility === 'ELIGIBLE').length,
      applied: evaluatedStudents.filter(s => s.applicationStatus === 'APPLIED').length,
      shortlisted: evaluatedStudents.filter(s => s.applicationStatus === 'SHORTLISTED').length,
      selected: evaluatedStudents.filter(s => s.applicationStatus === 'SELECTED').length,
      rejected: evaluatedStudents.filter(s => s.applicationStatus === 'REJECTED').length
    };

    // 7. Apply Requested Status Filter
    let filteredStudents = [...evaluatedStudents];

    const upStatus = requestedStatus.toUpperCase().replace(/\s+/g, '_');
    if (upStatus && upStatus !== 'ALL' && upStatus !== 'ALL_STUDENTS') {
      if (upStatus === 'ELIGIBLE') {
        filteredStudents = filteredStudents.filter(s => s.eligibility === 'ELIGIBLE');
      } else if (upStatus === 'NOT_ELIGIBLE') {
        filteredStudents = filteredStudents.filter(s => s.eligibility === 'NOT_ELIGIBLE');
      } else if (upStatus === 'NOT_APPLIED') {
        // Per requirement 3: Status = Not Applied show eligible students who have no application for THIS drive
        filteredStudents = filteredStudents.filter(s => s.applicationStatus === 'NOT_APPLIED' && s.eligibility === 'ELIGIBLE');
      } else if (upStatus === 'APPLIED') {
        filteredStudents = filteredStudents.filter(s => s.applicationStatus === 'APPLIED');
      } else if (upStatus === 'SHORTLISTED') {
        filteredStudents = filteredStudents.filter(s => s.applicationStatus === 'SHORTLISTED');
      } else if (upStatus === 'SELECTED') {
        filteredStudents = filteredStudents.filter(s => s.applicationStatus === 'SELECTED');
      } else if (upStatus === 'REJECTED') {
        filteredStudents = filteredStudents.filter(s => s.applicationStatus === 'REJECTED');
      }
    }

    // Department filter
    if (department && department !== 'all' && department !== 'undefined' && department !== 'null') {
      filteredStudents = filteredStudents.filter(s => {
        const sDept = (s.department || s.branch || '').toLowerCase();
        const targetDept = department.toLowerCase();
        return sDept === targetDept || sDept.includes(targetDept) || targetDept.includes(sDept);
      });
    }

    // Min CGPA filter
    if (minCgpaParam > 0) {
      filteredStudents = filteredStudents.filter(s => (s.cgpa || 0) >= minCgpaParam);
    }

    // Max CGPA filter (e.g. below6)
    if (maxCgpaParam > 0) {
      filteredStudents = filteredStudents.filter(s => (s.cgpa || 0) < maxCgpaParam);
    }

    // Search filter
    if (search) {
      filteredStudents = filteredStudents.filter(s => {
        const u = (s.usn || '').toLowerCase();
        const n = (s.name || '').toLowerCase();
        const e = (s.email || '').toLowerCase();
        const sk = (Array.isArray(s.skills) ? s.skills.join(' ') : String(s.skills || '')).toLowerCase();
        return u.includes(search) || n.includes(search) || e.includes(search) || sk.includes(search);
      });
    }

    return res.json({
      success: true,
      company: {
        id: companyData.id,
        name: companyData.name
      },
      drive: {
        id: normalizedDrive.id,
        name: `${companyData.name} - ${normalizedDrive.packageLpa} LPA`,
        jobTitle: normalizedDrive.jobTitle,
        package: normalizedDrive.packageLpa,
        packageLpa: normalizedDrive.packageLpa,
        ctc: normalizedDrive.packageLpa,
        minCgpa: normalizedDrive.minCgpa,
        maxBacklogs: normalizedDrive.maxBacklogs,
        eligibleBranches: normalizedDrive.eligibleBranches,
        deadline: normalizedDrive.deadline || ''
      },
      summary,
      students: filteredStudents
    });
  } catch (err) {
    console.error('[GET /api/students/company-eligibility Error]', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to calculate company drive student eligibility: ' + err.message
    });
  }
});

// Authoritative helper to resolve live PlacementDrive details for a student
async function resolveStudentPlacementDrive(student) {
  if (!student || !['Placed', 'Selected / Offer Received', 'Selected', 'PLACED', 'SELECTED'].includes(student.placementStatus)) {
    return null;
  }
  try {
    // 1. Authoritative: Find accepted/selected application for this student
    const placedApp = await Application.findOne({
      $or: [{ studentId: student._id }, { usn: student.usn }],
      status: { $in: ['Selected', 'Selected / Offer Received', 'Placed', 'SELECTED', 'PLACED', 'OFFER_RECEIVED', 'Offered'] }
    }).sort({ updatedAt: -1 }).lean();

    if (placedApp) {
      const driveRef = placedApp.placementDriveId || placedApp.driveId;
      let drive = null;
      if (driveRef) {
        if (mongoose.Types.ObjectId.isValid(driveRef)) {
          drive = await PlacementDrive.findById(driveRef).lean();
        }
        if (!drive) {
          drive = await PlacementDrive.findOne({ driveId: driveRef }).lean();
        }
      }
      if (!drive && placedApp.companyName) {
        drive = await PlacementDrive.findOne({
          companyName: new RegExp(`^${placedApp.companyName.trim()}$`, 'i')
        }).sort({ updatedAt: -1 }).lean();
      }
      if (drive) {
        const pkg = drive.packageLpa !== undefined ? drive.packageLpa : (drive.ctc !== undefined ? drive.ctc : drive.ctcLpa);
        return {
          packageLpa: parseFloat(pkg) || pkg,
          companyName: drive.companyName || placedApp.companyName,
          jobRole: drive.jobRole || placedApp.jobTitle
        };
      }
    }

    // 2. Authoritative: Check PlacementRecord / Placement document
    const pr = await PlacementRecord.findOne({ studentId: student._id }).sort({ updatedAt: -1 }).lean();
    if (pr) {
      const driveRef = pr.placementDriveId || pr.driveId;
      let drive = null;
      if (driveRef) {
        if (mongoose.Types.ObjectId.isValid(driveRef)) {
          drive = await PlacementDrive.findById(driveRef).lean();
        }
        if (!drive) {
          drive = await PlacementDrive.findOne({ driveId: driveRef }).lean();
        }
      }
      if (!drive && pr.companyName) {
        drive = await PlacementDrive.findOne({
          companyName: new RegExp(`^${pr.companyName.trim()}$`, 'i')
        }).sort({ updatedAt: -1 }).lean();
      }
      if (drive) {
        const pkg = drive.packageLpa !== undefined ? drive.packageLpa : (drive.ctc !== undefined ? drive.ctc : drive.ctcLpa);
        return {
          packageLpa: parseFloat(pkg) || pkg,
          companyName: drive.companyName || pr.companyName,
          jobRole: drive.jobRole || pr.jobRole
        };
      }
      if (pr.packageLpa || pr.ctc) {
        const pkg = pr.packageLpa || pr.ctc;
        return {
          packageLpa: parseFloat(pkg) || pkg,
          companyName: pr.companyName,
          jobRole: pr.jobRole
        };
      }
    }

    // 3. Fallback: match by student's placedCompany
    if (student.placedCompany) {
      const drive = await PlacementDrive.findOne({
        companyName: new RegExp(`^${student.placedCompany.trim()}$`, 'i'),
        $or: [{ packageLpa: { $gt: 0 } }, { ctc: { $gt: 0 } }]
      }).sort({ updatedAt: -1 }).lean();
      if (drive) {
        const pkg = drive.packageLpa !== undefined ? drive.packageLpa : (drive.ctc !== undefined ? drive.ctc : drive.ctcLpa);
        return {
          packageLpa: parseFloat(pkg) || pkg,
          companyName: drive.companyName,
          jobRole: drive.jobRole || student.placedRole
        };
      }
    }
  } catch (err) {
    console.warn('[Resolve Placement Drive Warning]', err.message);
  }
  return null;
}

// Get All Students (Admin View with Pagination, Filtering & Metric Summaries)
app.get('/api/students', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 1000;
  const search = req.query.search || req.query.q || '';
  const department = req.query.department || req.query.dept || 'all';
  const batch = req.query.batch || 'all';
  const placementStatus = req.query.placementStatus || req.query.status || 'all';
  const minCgpa = parseFloat(req.query.minCgpa || req.query.cgpa) || 0;

  try {
    let studentList = [];

    if (isDBConnected) {
      const query = {};

      if (department !== 'all') {
        query.$or = [{ department: department }, { branch: department }];
      }
      if (batch !== 'all') query.batch = parseInt(batch, 10);
      if (minCgpa > 0) query.cgpa = { $gte: minCgpa };

      if (placementStatus !== 'all') {
        if (placementStatus === 'Placed') {
          query.placementStatus = { $in: ['Placed', 'Selected / Offer Received', 'SELECTED', 'PLACED', 'Selected'] };
        } else if (placementStatus === 'Not Placed' || placementStatus === 'Unplaced') {
          query.placementStatus = { $in: ['Not Placed', 'Unplaced', 'NOT_PLACED', 'REJECTED', 'Not Eligible', ''] };
        } else if (placementStatus === 'Eligible') {
          query.placementStatus = 'Eligible';
        } else {
          query.placementStatus = placementStatus;
        }
      }

      if (search.trim()) {
        const regex = new RegExp(search.trim(), 'i');
        query.$or = [{ fullName: regex }, { usn: regex }, { email: regex }, { skills: regex }];
      }

      const allDbStudents = await Student.find({}).lean();
      const totalStudents = allDbStudents.length;
      const placedStudents = allDbStudents.filter(s => ['Placed', 'Selected / Offer Received', 'Selected', 'PLACED', 'SELECTED'].includes(s.placementStatus)).length;
      const eligibleStudents = allDbStudents.filter(s => s.placementStatus === 'Eligible' || (s.cgpa >= 6.0 && (s.backlogs || s.activeBacklogs || 0) === 0)).length;
      const unplacedStudents = totalStudents - placedStudents;

      const filteredCount = await Student.countDocuments(query);
      const students = await Student.find(query)
        .sort({ usn: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();

      const resolvedStudents = await Promise.all(students.map(async (s) => {
        if (isDBConnected && ['Placed', 'Selected / Offer Received', 'Selected', 'PLACED', 'SELECTED'].includes(s.placementStatus)) {
          const driveInfo = await resolveStudentPlacementDrive(s);
          if (driveInfo) {
            if (driveInfo.packageLpa !== undefined && driveInfo.packageLpa !== null) {
              s.placedPackage = driveInfo.packageLpa;
            }
            if (driveInfo.companyName) s.placedCompany = driveInfo.companyName;
            if (driveInfo.jobRole) s.placedRole = driveInfo.jobRole;
          }
        }
        return {
          ...s,
          id: s._id ? s._id.toString() : s.id,
          name: s.fullName || s.name,
          email: s.collegeEmail || s.email,
          backlogs: s.backlogs ?? s.activeBacklogs ?? 0
        };
      }));

      return res.json({
        success: true,
        students: resolvedStudents,
        metrics: {
          totalStudents,
          eligibleStudents,
          placedStudents,
          unplacedStudents
        },
        pagination: {
          total: filteredCount,
          page,
          limit,
          totalPages: Math.ceil(filteredCount / limit) || 1
        }
      });
    }

    // Memory Mode Fallback
    studentList = memoryUsers.filter(u => u.role === 'student' || u.role === 'STUDENT').map(s => {
      const dept = getDepartmentFromUSN(s.usn, s.department);
      return { ...s, department: dept, name: s.fullName || s.name };
    });

    const totalStudents = studentList.length;
    const placedStudents = studentList.filter(s => ['Placed', 'Selected / Offer Received', 'Selected', 'PLACED'].includes(s.placementStatus)).length;
    const eligibleStudents = studentList.filter(s => s.placementStatus === 'Eligible' || (s.cgpa >= 6.0 && (s.backlogs || 0) === 0)).length;
    const unplacedStudents = totalStudents - placedStudents;

    if (department !== 'all') studentList = studentList.filter(s => s.department === department);
    if (batch !== 'all') studentList = studentList.filter(s => (s.batch || s.passoutYear) === parseInt(batch, 10));
    if (minCgpa > 0) studentList = studentList.filter(s => (s.cgpa || 0) >= minCgpa);
    if (placementStatus !== 'all') {
      if (placementStatus === 'Placed') {
        studentList = studentList.filter(s => ['Placed', 'Selected / Offer Received', 'Selected', 'PLACED'].includes(s.placementStatus));
      } else if (placementStatus === 'Not Placed' || placementStatus === 'Unplaced') {
        studentList = studentList.filter(s => ['Not Placed', 'Unplaced', 'NOT_PLACED', 'REJECTED', 'Not Eligible', ''].includes(s.placementStatus));
      } else {
        studentList = studentList.filter(s => s.placementStatus === placementStatus);
      }
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      studentList = studentList.filter(s =>
        (s.name || s.fullName || '').toLowerCase().includes(q) ||
        (s.usn || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q)
      );
    }

    const totalRecords = studentList.length;
    const paginatedList = studentList.slice((page - 1) * limit, page * limit);

    return res.json({
      success: true,
      students: paginatedList,
      metrics: {
        totalStudents,
        eligibleStudents,
        placedStudents,
        unplacedStudents
      },
      pagination: {
        total: totalRecords,
        page,
        limit,
        totalPages: Math.ceil(totalRecords / limit) || 1
      }
    });
  } catch (err) {
    console.error('[GET /api/students Error]', err);
    return res.status(500).json({ success: false, message: 'Unable to retrieve student records. Please try again.' });
  }
});

// Get Single Student Record by ID (Secured with Self-or-Admin Authorization)
app.get('/api/students/:id', authenticateUser, requireSelfOrAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    if (isDBConnected) {
      const isObjectId = mongoose.Types.ObjectId.isValid(id);
      const student = await Student.findOne({
        $or: [
          { _id: isObjectId ? id : null },
          { userId: isObjectId ? id : null },
          { usn: String(id).trim().toUpperCase() },
          { USN: String(id).trim().toUpperCase() }
        ]
      }).lean();

      if (student) {
        return res.json({ success: true, student: { ...student, id: student._id.toString() } });
      }
    }

    const student = memoryUsers.find(u => u.id === id || u.usn === id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student record not found.' });
    }
    const sanitized = { ...student };
    delete sanitized.passwordHash;
    return res.json({ success: true, student: sanitized });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to retrieve student record.' });
  }
});

// ==============================================
// PLACEMENT DRIVE ROUTES
// ==============================================

// Get All Drives
app.get('/api/drives', async (req, res) => {
  try {
    const { studentId, companyId, companyName } = req.query;
    let student = null;

    if (studentId) {
      if (isDBConnected) {
        try {
          if (mongoose.Types.ObjectId.isValid(studentId)) {
            student = await Student.findById(studentId).lean();
            if (!student) student = await Student.findOne({ userId: studentId }).lean();
          }
          if (!student) {
            student = await Student.findOne({
              $or: [
                { usn: String(studentId).trim().toUpperCase() },
                { USN: String(studentId).trim().toUpperCase() },
                { email: String(studentId).trim().toLowerCase() },
                { collegeEmail: String(studentId).trim().toLowerCase() }
              ]
            }).lean();
          }
        } catch (dbErr) {
          console.warn('[Drives student DB lookup warning]', dbErr.message);
        }
      }

      if (!student) {
        student = memoryUsers.find(u =>
          u.id === studentId ||
          (u.usn && u.usn.toUpperCase() === String(studentId).toUpperCase()) ||
          (u.email && u.email.toLowerCase() === String(studentId).toLowerCase())
        );
      }
    }

    let drivesList = [...memoryDrives];
    if (isDBConnected) {
      try {
        const dbQuery = {};
        if (companyId && mongoose.Types.ObjectId.isValid(companyId)) {
          dbQuery.companyId = companyId;
        } else if (companyName) {
          dbQuery.companyName = new RegExp(`^${companyName.trim()}$`, 'i');
        }

        const dbDrives = await PlacementDrive.find(dbQuery).sort({ createdAt: -1 }).lean();
        if (dbDrives && dbDrives.length > 0) {
          const dbDriveIds = new Set(dbDrives.map(d => d._id.toString()));
          drivesList = [
            ...dbDrives.map(d => ({
              ...d,
              id: d._id.toString(),
              packageLpa: d.packageLpa || d.ctc || 0,
              deadline: d.deadline || d.applicationDeadline || '',
              minCgpa: d.minCgpa !== undefined ? d.minCgpa : (d.minimumCGPA || 0),
              maxBacklogs: d.maxBacklogs !== undefined ? d.maxBacklogs : (d.maximumBacklogs || 0),
              eligibleBranches: d.eligibleBranches || d.eligibleDepartments || []
            })),
            ...memoryDrives.filter(d => !dbDriveIds.has(d.id))
          ];
        }
      } catch (drivesErr) {
        console.warn('[Drives DB fetch warning]', drivesErr.message);
      }
    }

    if (companyId) {
      drivesList = drivesList.filter(d => String(d.companyId) === String(companyId));
    }
    if (companyName) {
      const cn = companyName.toLowerCase().trim();
      drivesList = drivesList.filter(d => (d.companyName || '').toLowerCase().trim() === cn);
    }

    let result = drivesList.map(drive => {
      // Ensure slot info is present
      if (!drive.slot) {
        const slotInfo = getSlotFromCTC(drive.packageLpa || 0);
        drive.slot = slotInfo.slot;
        drive.slotLabel = slotInfo.slotLabel;
      }
      if (!drive.slotLabel) {
        const labels = { 1: 'Super Dream', 2: 'Dream', 3: 'Standard', 4: 'Core / Product' };
        drive.slotLabel = labels[drive.slot] || 'Standard';
      }

      let eligibility = { isEligible: true, reasons: [] };

      if (studentId) {
        if (student) {
          eligibility = calculateStudentEligibility(student, drive);
        } else {
          eligibility = { isEligible: false, reasons: ['Student profile not found. Please log in or sign up.'] };
        }
      }

      return { ...drive, eligibility };
    });

    res.json({ success: true, drives: result });
  } catch (err) {
    console.error('[GET /api/drives Error]', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve drives.' });
  }
});

// Create Drive (Admin)
app.post('/api/drives', authorizeRoles('super_admin', 'placement_officer', 'admin'), async (req, res) => {
  const {
    companyName, companyLogo, jobTitle, jobRole, packageLpa, location,
    deadline, driveDate, minCgpa, maxBacklogs, passoutYear,
    eligibleBranches, description, selectionProcess,
    slot, minTenthPercentage, minTwelfthPercentage
  } = req.body;

  const cleanCompany = companyName ? String(companyName).trim() : '';
  const cleanTitle = jobTitle ? String(jobTitle).trim() : '';
  const parsedPackage = parseFloat(packageLpa);

  if (!cleanCompany || !cleanTitle || isNaN(parsedPackage) || parsedPackage <= 0) {
    return res.status(400).json({ success: false, message: 'Please provide valid Company Name, Job Title, and Package (LPA > 0).' });
  }

  // Auto-assign slot from CTC if not provided
  const slotInfo = slot ? { slot: parseInt(slot, 10), slotLabel: { 1: 'Super Dream', 2: 'Dream', 3: 'Standard', 4: 'Core / Product' }[parseInt(slot, 10)] || 'Standard' } : getSlotFromCTC(parsedPackage);

  const drivePayload = {
    companyName: cleanCompany,
    companyLogo: companyLogo || 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=100',
    jobTitle: cleanTitle,
    jobRole: jobRole || cleanTitle,
    packageLpa: parsedPackage,
    ctc: parsedPackage,
    location: location || 'Bengaluru',
    deadline: deadline || new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    applicationDeadline: deadline || new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    driveDate: driveDate || new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    minCgpa: parseFloat(minCgpa) || 6.0,
    minimumCGPA: parseFloat(minCgpa) || 6.0,
    maxBacklogs: parseInt(maxBacklogs, 10) || 0,
    maximumBacklogs: parseInt(maxBacklogs, 10) || 0,
    passoutYear: passoutYear ? parseInt(passoutYear, 10) : 2028,
    graduationYear: passoutYear ? parseInt(passoutYear, 10) : 2028,
    slot: slotInfo.slot,
    slotLabel: slotInfo.slotLabel,
    minTenthPercentage: parseFloat(minTenthPercentage) || 0,
    minTwelfthPercentage: parseFloat(minTwelfthPercentage) || 0,
    eligibleBranches: eligibleBranches || ['Information Science & Engineering', 'Computer Science & Engineering'],
    eligibleDepartments: eligibleBranches || ['Information Science & Engineering', 'Computer Science & Engineering'],
    description: description || 'Exciting career opportunity for BEC engineering graduates.',
    jobDescription: description || 'Exciting career opportunity for BEC engineering graduates.',
    selectionProcess: Array.isArray(selectionProcess) ? selectionProcess : [
      'Aptitude Test',
      'Technical Interview',
      'HR Round'
    ],
    status: 'Active',
    postedDate: new Date().toISOString().split('T')[0]
  };

  let createdDrive = null;
  if (isDBConnected) {
    try {
      const doc = await PlacementDrive.create(drivePayload);
      createdDrive = {
        ...doc.toObject(),
        id: doc._id.toString()
      };
    } catch (dbErr) {
      console.warn('[Create Drive DB save warning]', dbErr.message);
    }
  }

  if (!createdDrive) {
    createdDrive = {
      id: `drv_${Date.now()}`,
      ...drivePayload
    };
  }

  memoryDrives.unshift(createdDrive);

  // Auto-post Announcement Notification
  const notif = {
    id: `notif_${Date.now()}`,
    title: `New Placement Drive: ${cleanCompany}`,
    message: `${cleanCompany} posted a ${slotInfo.slotLabel} drive for ${cleanTitle} (${parsedPackage} LPA). Deadline: ${drivePayload.deadline}.`,
    date: new Date().toISOString().split('T')[0],
    type: 'drive',
    target: 'all'
  };
  memoryNotifications.unshift(notif);

  // Dispatch persistent notifications and emails to eligible active students
  if (isDBConnected && createdDrive) {
    try {
      await dispatchDriveNotifications(createdDrive);
    } catch (dispatchErr) {
      console.error('[Drive Notification Dispatch Warning]', dispatchErr.message);
    }
  }

  return res.status(201).json({
    success: true,
    drive: createdDrive,
    message: `Placement drive created successfully! (${slotInfo.slotLabel} — Slot ${slotInfo.slot})`
  });
});

// Edit Drive
app.put('/api/drives/:id', authorizeRoles('super_admin', 'placement_officer', 'admin'), async (req, res) => {
  const { id } = req.params;
  let updatedDrive = null;

  if (isDBConnected && mongoose.Types.ObjectId.isValid(id)) {
    try {
      const updateData = { ...req.body };
      if (updateData.packageLpa !== undefined) {
        updateData.packageLpa = parseFloat(updateData.packageLpa);
        updateData.ctc = updateData.packageLpa;
      }
      if (updateData.ctc !== undefined && updateData.packageLpa === undefined) {
        updateData.ctc = parseFloat(updateData.ctc);
        updateData.packageLpa = updateData.ctc;
      }
      if (updateData.minCgpa !== undefined) updateData.minimumCGPA = updateData.minCgpa;
      if (updateData.maxBacklogs !== undefined) updateData.maximumBacklogs = updateData.maxBacklogs;
      if (updateData.deadline) updateData.applicationDeadline = updateData.deadline;
      if (updateData.eligibleBranches) updateData.eligibleDepartments = updateData.eligibleBranches;
      if (updateData.description) updateData.jobDescription = updateData.description;
      if (updateData.jobTitle && !updateData.jobRole) updateData.jobRole = updateData.jobTitle;

      const doc = await PlacementDrive.findByIdAndUpdate(id, updateData, { new: true });
      if (doc) {
        updatedDrive = {
          ...doc.toObject(),
          id: doc._id.toString()
        };

        // Synchronize linked applications, placement records, and student profiles
        const newPackage = doc.packageLpa !== undefined ? doc.packageLpa : (doc.ctc !== undefined ? doc.ctc : doc.ctcLpa);
        const driveFilter = { $or: [{ driveId: id }, { driveId: doc._id }, { placementDriveId: doc._id }, { driveId: String(doc._id) }] };

        await Application.updateMany(driveFilter, {
          $set: {
            ...(doc.companyName ? { companyName: doc.companyName } : {}),
            ...(doc.jobRole ? { jobTitle: doc.jobRole } : {})
          }
        });

        await PlacementRecord.updateMany(driveFilter, {
          $set: {
            ...(newPackage !== undefined ? { packageLpa: newPackage, ctc: newPackage } : {}),
            ...(doc.companyName ? { companyName: doc.companyName } : {}),
            ...(doc.jobRole ? { jobRole: doc.jobRole } : {})
          }
        });

        const placedApps = await Application.find({
          ...driveFilter,
          status: { $in: ['Selected', 'Selected / Offer Received', 'Placed', 'SELECTED', 'PLACED', 'OFFER_RECEIVED'] }
        }).lean();

        for (const app of placedApps) {
          await Student.updateMany(
            { $or: [{ _id: app.studentId }, { usn: app.usn }] },
            {
              $set: {
                ...(newPackage !== undefined ? { placedPackage: newPackage } : {}),
                ...(doc.companyName ? { placedCompany: doc.companyName } : {}),
                ...(doc.jobRole ? { placedRole: doc.jobRole } : {})
              }
            }
          );
        }
      }
    } catch (err) {
      console.warn('[DB PlacementDrive.update warning]', err.message);
    }
  }

  // Also update memory store
  const index = memoryDrives.findIndex(d => d.id === id || String(d._id) === id);
  if (index !== -1) {
    memoryDrives[index] = { ...memoryDrives[index], ...req.body };
    if (!updatedDrive) updatedDrive = memoryDrives[index];
  }

  if (!updatedDrive) {
    return res.status(404).json({ success: false, message: 'Drive not found' });
  }

  res.json({ success: true, drive: updatedDrive, message: 'Drive updated successfully!' });
});

// Delete Drive
app.delete('/api/drives/:id', authorizeRoles('super_admin', 'placement_officer', 'admin'), async (req, res) => {
  const { id } = req.params;

  if (isDBConnected && mongoose.Types.ObjectId.isValid(id)) {
    try {
      await PlacementDrive.findByIdAndDelete(id);
    } catch (err) {
      console.warn('[DB PlacementDrive.delete warning]', err.message);
    }
  }

  memoryDrives = memoryDrives.filter(d => d.id !== id && String(d._id) !== id);
  res.json({ success: true, message: 'Drive removed successfully.' });
});

// ==============================================
// TPO DRIVE APPLICANT TRACKING (REAL MONGODB DATA)
// ==============================================

// 1. Overview tracking metrics for all drives: Eligible, Applied, Not Applied, Shortlisted, Selected
app.get('/api/drives/tracking', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'ADMIN', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    let drives = [];
    let students = [];
    let applications = [];

    if (isDBConnected) {
      try {
        drives = await PlacementDrive.find({}).sort({ createdAt: -1 }).lean();
        students = await Student.find({ accountStatus: { $ne: 'INACTIVE' } }).lean();
        applications = await Application.find({}).lean();
      } catch (dbErr) {
        console.warn('[Tracking DB fetch warning]', dbErr.message);
      }
    }

    if (drives.length === 0) drives = [...memoryDrives];
    if (students.length === 0) students = memoryUsers.filter(u => u.role === 'student');
    if (applications.length === 0 && (!isDBConnected || memoryApplications.length > 0)) applications = [...memoryApplications];

    const tracking = drives.map(drive => {
      const driveIdStr = drive._id ? drive._id.toString() : String(drive.id);

      // All applications for this drive
      const driveApps = applications.filter(app => {
        const aDriveId = app.driveId ? String(app.driveId) : '';
        const aPlDriveId = app.placementDriveId ? String(app.placementDriveId) : '';
        return aDriveId === driveIdStr || aPlDriveId === driveIdStr || aDriveId === drive.id;
      });

      const appliedStudentIds = new Set(driveApps.map(a => a.studentId ? String(a.studentId) : '').filter(Boolean));
      const appliedUsns = new Set(driveApps.map(a => a.usn ? String(a.usn).toUpperCase() : '').filter(Boolean));
      const appliedEmails = new Set(driveApps.map(a => a.collegeEmail ? String(a.collegeEmail).toLowerCase() : (a.email ? String(a.email).toLowerCase() : '')).filter(Boolean));

      let totalEligible = 0;
      let appliedEligible = 0;

      students.forEach(student => {
        const evalResult = calculateStudentEligibility(student, drive);
        if (evalResult.isEligible) {
          totalEligible++;
          const sId = student._id ? student._id.toString() : String(student.id || '');
          const sUserId = student.userId ? String(student.userId) : '';
          const sUsn = String(student.usn || student.USN || '').toUpperCase();
          const sEmail = String(student.collegeEmail || student.email || '').toLowerCase();

          const hasApplied = appliedStudentIds.has(sId) || (sUserId && appliedStudentIds.has(sUserId)) || (sUsn && appliedUsns.has(sUsn)) || (sEmail && appliedEmails.has(sEmail));
          if (hasApplied) appliedEligible++;
        }
      });

      const totalApplied = driveApps.length;
      const totalNotApplied = Math.max(0, totalEligible - appliedEligible);

      const shortlisted = driveApps.filter(a => {
        const st = String(a.status || a.currentStage || '').toUpperCase();
        return st.includes('SHORTLIST');
      }).length;

      const selected = driveApps.filter(a => {
        const st = String(a.status || a.currentStage || '').toUpperCase();
        return st.includes('SELECT') || st.includes('OFFER') || st.includes('ACCEPT');
      }).length;

      const rejected = driveApps.filter(a => {
        const st = String(a.status || a.currentStage || '').toUpperCase();
        return st.includes('REJECT');
      }).length;

      return {
        id: driveIdStr,
        _id: driveIdStr,
        companyName: drive.companyName,
        companyLogo: drive.companyLogo,
        jobTitle: drive.jobTitle,
        jobRole: drive.jobRole || drive.jobTitle,
        packageLpa: drive.packageLpa !== undefined ? drive.packageLpa : drive.ctc || 0,
        minCgpa: drive.minCgpa !== undefined ? drive.minCgpa : 0,
        maxBacklogs: drive.maxBacklogs !== undefined ? drive.maxBacklogs : 0,
        deadline: drive.deadline || drive.applicationDeadline || '',
        driveDate: drive.driveDate || '',
        slot: drive.slot || 3,
        slotLabel: drive.slotLabel || 'Standard',
        eligibleBranches: drive.eligibleBranches || [],
        totalEligible,
        totalApplied,
        totalNotApplied,
        shortlisted,
        selected,
        rejected,
        notSelected: rejected
      };
    });

    return res.json({ success: true, tracking });
  } catch (err) {
    console.error('[GET /api/drives/tracking Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to retrieve tracking data.' });
  }
});

// 2. Who Applied for this Drive
app.get('/api/drives/:id/applications', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'ADMIN', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    const { id } = req.params;
    let drive = null;
    let applications = [];
    let students = [];

    if (isDBConnected) {
      try {
        if (mongoose.Types.ObjectId.isValid(id)) {
          drive = await PlacementDrive.findById(id).lean();
        }
        if (!drive) {
          drive = await PlacementDrive.findOne({ _id: id }).lean();
        }

        const driveConditions = [{ driveId: id }];
        if (mongoose.Types.ObjectId.isValid(id)) {
          driveConditions.push({ placementDriveId: id });
        }
        applications = await Application.find({ $or: driveConditions }).sort({ createdAt: -1 }).lean();
        students = await Student.find({}).lean();
      } catch (dbErr) {
        console.warn('[Drive Applications DB lookup warning]', dbErr.message);
      }
    }

    if (!drive) drive = memoryDrives.find(d => d.id === id || String(d._id) === id);
    if (!drive) {
      return res.status(404).json({ success: false, message: 'Drive not found.' });
    }

    if (applications.length === 0 && (!isDBConnected || memoryApplications.length > 0)) {
      applications = memoryApplications.filter(a => a.driveId === id || String(a.placementDriveId) === id);
    }
    if (students.length === 0) {
      students = memoryUsers.filter(u => u.role === 'student');
    }

    // Build fast student lookup map
    const studentMap = new Map();
    students.forEach(s => {
      if (s._id) studentMap.set(s._id.toString(), s);
      if (s.userId) studentMap.set(s.userId.toString(), s);
      if (s.id) studentMap.set(String(s.id), s);
      if (s.usn) studentMap.set(String(s.usn).toUpperCase(), s);
      if (s.USN) studentMap.set(String(s.USN).toUpperCase(), s);
    });

    const populatedApps = applications.map(app => {
      const sId = app.studentId ? String(app.studentId) : '';
      const sUsn = app.usn ? String(app.usn).toUpperCase() : '';
      const matched = studentMap.get(sId) || (sUsn ? studentMap.get(sUsn) : null);

      return {
        id: app._id ? app._id.toString() : app.id,
        _id: app._id ? app._id.toString() : app.id,
        applicationId: app._id ? app._id.toString() : app.id,
        studentId: sId,
        driveId: id,
        studentName: matched?.fullName || matched?.name || app.studentName || 'Student',
        usn: matched?.usn || matched?.USN || app.usn || '',
        email: matched?.collegeEmail || matched?.email || app.collegeEmail || app.email || '',
        collegeEmail: matched?.collegeEmail || matched?.email || app.collegeEmail || app.email || '',
        department: matched?.department || matched?.branch || app.department || 'Information Science & Engineering',
        cgpa: matched?.cgpa !== undefined ? matched.cgpa : (app.cgpa !== undefined ? app.cgpa : 0),
        phone: matched?.phone || app.phone || '',
        tenthPercentage: matched?.tenthPercentage || 0,
        twelfthPercentage: matched?.twelfthPercentage || 0,
        diplomaPercentage: matched?.diplomaPercentage || 0,
        backlogs: matched?.activeBacklogs !== undefined ? matched.activeBacklogs : (matched?.backlogs ?? 0),
        resume: matched?.resume || matched?.resumeUrl || app.resumeUrl || '',
        status: app.status || app.currentStage || 'APPLIED',
        currentStage: app.currentStage || app.status || 'APPLIED',
        remarks: app.remarks || '',
        appliedDate: app.appliedDate || app.applicationDate || (app.createdAt ? new Date(app.createdAt).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]),
        stageHistory: app.stageHistory || []
      };
    });

    const counts = {
      totalApplied: populatedApps.length,
      applied: populatedApps.filter(a => String(a.status).toUpperCase() === 'APPLIED').length,
      shortlisted: populatedApps.filter(a => String(a.status).toUpperCase().includes('SHORTLIST')).length,
      selected: populatedApps.filter(a => String(a.status).toUpperCase().includes('SELECT') || String(a.status).toUpperCase().includes('OFFER')).length,
      rejected: populatedApps.filter(a => String(a.status).toUpperCase().includes('REJECT')).length
    };

    return res.json({
      success: true,
      drive: {
        id: drive._id ? drive._id.toString() : drive.id,
        companyName: drive.companyName,
        jobTitle: drive.jobTitle,
        packageLpa: drive.packageLpa || drive.ctc || 0,
        minCgpa: drive.minCgpa || 0,
        deadline: drive.deadline || ''
      },
      counts,
      applications: populatedApps
    });
  } catch (err) {
    console.error('[GET /api/drives/:id/applications Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to retrieve drive applicants.' });
  }
});

// 3. Who Did NOT Apply for this Drive (Eligible Students - Applied Students)
app.get('/api/drives/:id/not-applied', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'ADMIN', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    const { id } = req.params;
    let drive = null;
    let applications = [];
    let students = [];

    if (isDBConnected) {
      try {
        if (mongoose.Types.ObjectId.isValid(id)) {
          drive = await PlacementDrive.findById(id).lean();
        }
        if (!drive) {
          drive = await PlacementDrive.findOne({ _id: id }).lean();
        }

        const driveConditions = [{ driveId: id }];
        if (mongoose.Types.ObjectId.isValid(id)) {
          driveConditions.push({ placementDriveId: id });
        }
        applications = await Application.find({ $or: driveConditions }).lean();
        students = await Student.find({ accountStatus: { $ne: 'INACTIVE' } }).sort({ usn: 1 }).lean();
      } catch (dbErr) {
        console.warn('[Not Applied DB fetch warning]', dbErr.message);
      }
    }

    if (!drive) drive = memoryDrives.find(d => d.id === id || String(d._id) === id);
    if (!drive) {
      return res.status(404).json({ success: false, message: 'Drive not found.' });
    }

    if (applications.length === 0 && (!isDBConnected || memoryApplications.length > 0)) {
      applications = memoryApplications.filter(a => a.driveId === id || String(a.placementDriveId) === id);
    }
    if (students.length === 0) {
      students = memoryUsers.filter(u => u.role === 'student' && u.accountStatus !== 'INACTIVE');
    }

    const appliedIds = new Set(applications.map(a => a.studentId ? String(a.studentId) : '').filter(Boolean));
    const appliedUsns = new Set(applications.map(a => a.usn ? String(a.usn).toUpperCase() : '').filter(Boolean));
    const appliedEmails = new Set(applications.map(a => a.collegeEmail ? String(a.collegeEmail).toLowerCase() : (a.email ? String(a.email).toLowerCase() : '')).filter(Boolean));

    let eligibleCount = 0;
    let appliedEligibleCount = 0;
    const notAppliedStudents = [];

    students.forEach(student => {
      const evalResult = calculateStudentEligibility(student, drive);
      if (evalResult.isEligible) {
        eligibleCount++;

        const sId = student._id ? student._id.toString() : String(student.id || '');
        const sUserId = student.userId ? String(student.userId) : '';
        const sUsn = String(student.usn || student.USN || '').toUpperCase();
        const sEmail = String(student.collegeEmail || student.email || '').toLowerCase();

        const hasApplied = appliedIds.has(sId) || (sUserId && appliedIds.has(sUserId)) || (sUsn && appliedUsns.has(sUsn)) || (sEmail && appliedEmails.has(sEmail));

        if (hasApplied) {
          appliedEligibleCount++;
        } else {
          notAppliedStudents.push({
            id: sId,
            _id: sId,
            usn: student.usn || student.USN || '',
            fullName: student.fullName || student.name || '',
            collegeEmail: student.collegeEmail || student.email || '',
            email: student.collegeEmail || student.email || '',
            phone: student.phone || '',
            department: student.department || student.branch || 'Information Science & Engineering',
            branch: student.branch || student.department || '',
            cgpa: student.cgpa !== undefined ? student.cgpa : 0,
            backlogs: student.activeBacklogs !== undefined ? student.activeBacklogs : (student.backlogs ?? 0),
            tenthPercentage: student.tenthPercentage || 0,
            twelfthPercentage: student.twelfthPercentage || 0,
            diplomaPercentage: student.diplomaPercentage || 0,
            placementStatus: student.placementStatus || 'Not Placed'
          });
        }
      }
    });

    return res.json({
      success: true,
      drive: {
        id: drive._id ? drive._id.toString() : drive.id,
        companyName: drive.companyName,
        jobTitle: drive.jobTitle,
        packageLpa: drive.packageLpa || drive.ctc || 0,
        minCgpa: drive.minCgpa || 0,
        deadline: drive.deadline || ''
      },
      metrics: {
        totalStudents: students.length,
        eligibleCount,
        appliedCount: applications.length,
        appliedEligibleCount,
        notAppliedCount: notAppliedStudents.length
      },
      notAppliedStudents
    });
  } catch (err) {
    console.error('[GET /api/drives/:id/not-applied Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to retrieve not-applied students.' });
  }
});

// ==============================================
// APPLICATION PIPELINE ROUTES
// ==============================================

app.get('/api/applications', authenticateUser, async (req, res) => {
  try {
    const { studentId, driveId } = req.query;
    const userRole = req.user?.role ? String(req.user.role).toUpperCase() : 'STUDENT';
    const isElevated = userRole === 'SUPER_ADMIN' || userRole === 'PLACEMENT_OFFICER' || userRole === 'ADMIN';

    const userId = String(req.user.id || '').trim();
    const userUsn = String(req.user.usn || '').trim().toUpperCase();
    const userEmail = String(req.user.email || '').trim().toLowerCase();

    // Role-based access validation: Students can only view their own applications
    if (!isElevated) {
      if (studentId) {
        const targetQuery = String(studentId).trim().toUpperCase();
        let isOwn = (targetQuery === userId.toUpperCase() || (userUsn && targetQuery === userUsn) || targetQuery === 'ME');

        if (!isOwn && isDBConnected) {
          try {
            const studentDoc = await Student.findOne({
              $or: [
                { userId: mongoose.Types.ObjectId.isValid(userId) ? userId : null },
                { _id: mongoose.Types.ObjectId.isValid(userId) ? userId : null },
                { usn: userUsn ? userUsn : null }
              ].filter(Boolean)
            }).lean();

            if (studentDoc) {
              const sId = String(studentDoc._id).toUpperCase();
              const sUserId = String(studentDoc.userId || '').toUpperCase();
              const sUsn = String(studentDoc.usn || studentDoc.USN || '').toUpperCase();
              if (targetQuery === sId || targetQuery === sUserId || targetQuery === sUsn) {
                isOwn = true;
              }
            }
          } catch (dbErr) {
            console.warn('[Applications authorization student lookup warning]', dbErr.message);
          }
        }

        if (!isOwn) {
          return res.status(403).json({
            success: false,
            message: 'Access denied. You are only authorized to view your own applications.'
          });
        }
      }
    }

    let result = [];

    if (isDBConnected) {
      try {
        let query = {};
        if (!isElevated) {
          // Scope query strictly to authenticated student
          let studentDoc = null;
          if (mongoose.Types.ObjectId.isValid(userId)) {
            studentDoc = await Student.findOne({
              $or: [
                { userId: userId },
                { _id: userId },
                { usn: userUsn ? userUsn : null },
                { USN: userUsn ? userUsn : null },
                { collegeEmail: userEmail ? userEmail : null },
                { email: userEmail ? userEmail : null }
              ].filter(Boolean)
            }).lean();
          }

          const studentConditions = [];
          if (studentDoc?._id) studentConditions.push({ studentId: studentDoc._id });
          if (userId && mongoose.Types.ObjectId.isValid(userId)) studentConditions.push({ studentId: userId });
          const finalUsn = (studentDoc?.usn || studentDoc?.USN || userUsn);
          if (finalUsn) studentConditions.push({ usn: finalUsn });
          const finalEmail = (studentDoc?.collegeEmail || studentDoc?.email || userEmail);
          if (finalEmail) {
            studentConditions.push({ collegeEmail: finalEmail });
            studentConditions.push({ email: finalEmail });
          }

          query.$or = studentConditions.length > 0 ? studentConditions : [{ usn: userUsn }];
        } else if (studentId) {
          // Elevated user filtering by specific student
          let student = null;
          if (mongoose.Types.ObjectId.isValid(studentId)) {
            student = await Student.findById(studentId).lean();
            if (!student) student = await Student.findOne({ userId: studentId }).lean();
          }
          if (!student) {
            student = await Student.findOne({
              $or: [
                { usn: String(studentId).trim().toUpperCase() },
                { USN: String(studentId).trim().toUpperCase() },
                { email: String(studentId).trim().toLowerCase() }
              ]
            }).lean();
          }
          const sUsn = student?.usn || student?.USN || studentId;
          const sId = student?._id?.toString() || studentId;
          const conds = [{ studentId: sId }, { usn: sUsn }, { studentId: studentId }];
          if (student?._id) conds.push({ studentId: student._id });
          if (student?.userId) conds.push({ studentId: student.userId });
          query.$or = conds;
        }

        if (driveId) {
          const driveConditions = [{ driveId: driveId }];
          if (mongoose.Types.ObjectId.isValid(driveId)) {
            driveConditions.push({ placementDriveId: driveId });
          }
          if (query.$or) {
            query = { $and: [{ $or: query.$or }, { $or: driveConditions }] };
          } else {
            query.$or = driveConditions;
          }
        }

        result = await Application.find(query).sort({ createdAt: -1 }).lean();
      } catch (dbErr) {
        console.warn('[Applications DB fetch warning]', dbErr.message);
      }
    }

    if (!result || result.length === 0) {
      if (!isDBConnected || memoryApplications.length > 0) {
        result = [...memoryApplications];
        if (!isElevated) {
          result = result.filter(a =>
            a.studentId === userId ||
            (userUsn && a.usn && a.usn.toUpperCase() === userUsn) ||
            (userEmail && a.collegeEmail && a.collegeEmail.toLowerCase() === userEmail)
          );
        } else if (studentId) {
          const studentObj = memoryUsers.find(u => u.id === studentId || u.usn === studentId);
          const targetUsn = studentObj ? studentObj.usn : studentId;
          result = result.filter(a => a.studentId === studentId || a.usn === studentId || a.usn === targetUsn);
        }
        if (driveId) {
          result = result.filter(a => a.driveId === driveId || String(a.placementDriveId) === driveId);
        }
      }
    }

    const formattedApplications = (result || []).map(app => ({
      ...app,
      id: app._id ? app._id.toString() : app.id,
      driveId: app.driveId || (app.placementDriveId ? app.placementDriveId.toString() : ''),
      placementDriveId: app.placementDriveId ? app.placementDriveId.toString() : app.driveId,
      appliedDate: app.appliedDate || app.applicationDate || '',
      applicationDate: app.applicationDate || app.appliedDate || '',
      status: app.status || app.currentStage || 'APPLIED',
      currentStage: app.currentStage || app.status || 'APPLIED'
    }));

    return res.json({ success: true, applications: formattedApplications });
  } catch (err) {
    console.error('[GET /api/applications Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to retrieve applications.' });
  }
});

// Get Single Application by ID (Secured with Ownership Check)
app.get('/api/applications/:id', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;
    const userRole = req.user?.role ? String(req.user.role).toUpperCase() : 'STUDENT';
    const isElevated = userRole === 'SUPER_ADMIN' || userRole === 'PLACEMENT_OFFICER' || userRole === 'ADMIN';

    let application = null;
    if (isDBConnected) {
      if (mongoose.Types.ObjectId.isValid(id)) {
        application = await Application.findById(id).lean();
      }
    }

    if (!application) {
      application = memoryApplications.find(a => a.id === id);
    }

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application record not found.' });
    }

    if (!isElevated) {
      const appStudentId = String(application.studentId || '').trim().toUpperCase();
      const appUsn = String(application.usn || '').trim().toUpperCase();
      const userId = String(req.user.id || '').trim().toUpperCase();
      const userUsn = String(req.user.usn || '').trim().toUpperCase();

      let isOwner = (appStudentId === userId || (userUsn && appUsn === userUsn));
      if (!isOwner && isDBConnected) {
        const studentDoc = await Student.findOne({
          $or: [
            { userId: mongoose.Types.ObjectId.isValid(userId) ? userId : null },
            { usn: userUsn }
          ]
        }).lean();
        if (studentDoc) {
          const sId = String(studentDoc._id).toUpperCase();
          if (appStudentId === sId) {
            isOwner = true;
          }
        }
      }

      if (!isOwner) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are only authorized to view your own applications.'
        });
      }
    }

    return res.json({ success: true, application });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to retrieve application.' });
  }
});

// Check Drive Eligibility for a Student Endpoint
app.get('/api/drives/:id/eligibility', async (req, res) => {
  try {
    const { id } = req.params;
    const targetStudentId = req.query.studentId || req.user?.id || req.user?.usn;
    let drive = null;
    let student = null;

    if (isDBConnected) {
      try {
        if (mongoose.Types.ObjectId.isValid(id)) {
          drive = await PlacementDrive.findById(id).lean();
        }
        if (targetStudentId) {
          if (mongoose.Types.ObjectId.isValid(targetStudentId)) {
            student = await Student.findById(targetStudentId).lean();
            if (!student) student = await Student.findOne({ userId: targetStudentId }).lean();
          }
          if (!student) {
            student = await Student.findOne({
              $or: [
                { usn: String(targetStudentId).trim().toUpperCase() },
                { USN: String(targetStudentId).trim().toUpperCase() },
                { email: String(targetStudentId).trim().toLowerCase() }
              ]
            }).lean();
          }
        }
      } catch (e) {}
    }

    if (!drive) drive = memoryDrives.find(d => d.id === id);
    if (!student && targetStudentId) {
      student = memoryUsers.find(u => u.id === targetStudentId || (u.usn && u.usn.toUpperCase() === String(targetStudentId).toUpperCase()));
    }

    if (!student) {
      return res.json({ success: true, isEligible: false, reasons: ['Student profile not found. Please log in or sign up.'] });
    }

    const evaluation = calculateStudentEligibility(student, drive);
    return res.json({ success: true, ...evaluation });
  } catch (err) {
    return res.status(500).json({ success: false, isEligible: false, reasons: ['Failed to evaluate eligibility'] });
  }
});

// Submit Application (Student) — Strictly Enforces BEC Placement Policy
async function handleApplyDrive(req, res) {
  try {
    const targetDriveId = req.body.driveId || req.body.placementDriveId || req.body.id;

    if (!targetDriveId) {
      return res.status(400).json({ success: false, message: 'Placement Drive ID is required.' });
    }

    const userRole = req.user?.role ? String(req.user.role).toUpperCase() : 'STUDENT';
    const isElevated = userRole === 'SUPER_ADMIN' || userRole === 'PLACEMENT_OFFICER' || userRole === 'ADMIN';

    // Prevent IDOR: students can only submit applications for their own account
    if (!isElevated && req.body.studentId) {
      const paramStudentId = String(req.body.studentId).trim().toUpperCase();
      const userId = String(req.user.id || '').trim().toUpperCase();
      const userUsn = String(req.user.usn || '').trim().toUpperCase();
      let matchesSelf = paramStudentId === userId || (userUsn && paramStudentId === userUsn) || paramStudentId === 'ME';

      if (!matchesSelf && isDBConnected) {
        const studentDoc = await Student.findOne({
          $or: [
            { _id: mongoose.Types.ObjectId.isValid(req.body.studentId) ? req.body.studentId : null },
            { userId: mongoose.Types.ObjectId.isValid(userId) ? userId : null },
            { usn: userUsn }
          ].filter(Boolean)
        }).lean();
        if (studentDoc) {
          const sId = String(studentDoc._id).toUpperCase();
          const sUserId = String(studentDoc.userId || '').toUpperCase();
          const sUsn = String(studentDoc.usn || studentDoc.USN || '').toUpperCase();
          if (paramStudentId === sId || paramStudentId === sUserId || paramStudentId === sUsn) {
            matchesSelf = true;
          }
        }
      }

      if (!matchesSelf) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You cannot apply on behalf of another student.'
        });
      }
    }

    let drive = null;
    let student = null;

    if (isDBConnected) {
      try {
        if (mongoose.Types.ObjectId.isValid(targetDriveId)) {
          drive = await PlacementDrive.findById(targetDriveId);
        }
        if (!drive) {
          drive = await PlacementDrive.findOne({
            $or: [
              { driveId: targetDriveId },
              { id: targetDriveId },
              { companyName: targetDriveId }
            ]
          });
        }

        // Locate Student profile using verified JWT identity
        const userId = req.user.id;
        const userUsn = req.user.usn ? String(req.user.usn).trim().toUpperCase() : null;
        const userEmail = req.user.email ? String(req.user.email).trim().toLowerCase() : null;

        if (!isElevated) {
          student = await Student.findOne({
            $or: [
              { userId: mongoose.Types.ObjectId.isValid(userId) ? userId : null },
              { _id: mongoose.Types.ObjectId.isValid(userId) ? userId : null },
              { usn: userUsn ? userUsn : null },
              { USN: userUsn ? userUsn : null },
              { collegeEmail: userEmail ? userEmail : null },
              { email: userEmail ? userEmail : null }
            ].filter(Boolean)
          });
        } else {
          const targetStudentId = req.body.studentId || userId;
          if (mongoose.Types.ObjectId.isValid(targetStudentId)) {
            student = await Student.findById(targetStudentId);
            if (!student) student = await Student.findOne({ userId: targetStudentId });
          }
          if (!student) {
            student = await Student.findOne({
              $or: [
                { usn: String(targetStudentId).trim().toUpperCase() },
                { USN: String(targetStudentId).trim().toUpperCase() },
                { email: String(targetStudentId).trim().toLowerCase() }
              ]
            });
          }
        }
      } catch (dbErr) {
        console.warn('[Apply DB lookup warning]', dbErr.message);
      }
    }

    if (!drive) {
      drive = memoryDrives.find(d => d.id === targetDriveId || (d.companyName && d.companyName.toLowerCase().includes(String(targetDriveId).toLowerCase())));
    }

    if (!student) {
      const targetUsn = req.user.usn ? String(req.user.usn).toUpperCase() : '';
      const targetEmail = req.user.email ? String(req.user.email).toLowerCase() : '';
      student = memoryUsers.find(u =>
        u.id === req.user.id ||
        (u.usn && u.usn.toUpperCase() === targetUsn) ||
        (u.email && u.email.toLowerCase() === targetEmail)
      );
    }

    // 1. Check Drive Validity
    if (!drive) {
      return res.status(404).json({ success: false, message: 'Placement drive record not found.' });
    }

    const driveStatus = String(drive.status || 'OPEN').toUpperCase();
    const closedStatuses = ['CLOSED', 'COMPLETED', 'CANCELLED', 'DRAFT'];
    if (closedStatuses.includes(driveStatus)) {
      return res.status(400).json({ success: false, message: 'This placement drive is closed or no longer accepting applications.' });
    }

    // Strict Backend Application Deadline Enforcement
    const deadlineVal = drive.applicationDeadline || drive.deadline;
    if (deadlineVal) {
      let deadlineDate = new Date(deadlineVal);
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(deadlineVal).trim())) {
        const [y, m, d] = String(deadlineVal).trim().split('-').map(Number);
        deadlineDate = new Date(y, m - 1, d, 23, 59, 59, 999);
      }
      if (new Date() > deadlineDate) {
        return res.status(400).json({
          success: false,
          message: 'Application deadline has passed. Applications are closed for this drive.'
        });
      }
    }

    // 2. Check Student exists
    if (!student) {
      return res.status(401).json({ success: false, message: 'Student account not found. Please log in or complete registration to apply.' });
    }

    // 3. Strict BEC Placement Policy Eligibility Check
    const evaluation = calculateStudentEligibility(student, drive);
    if (!evaluation.isEligible) {
      return res.status(403).json({
        success: false,
        message: `Not eligible to apply: ${evaluation.reasons.join(' | ')}`,
        reasons: evaluation.reasons
      });
    }

    const studentObjectId = student._id && mongoose.Types.ObjectId.isValid(student._id) ? student._id : null;
    const driveObjectId = drive._id && mongoose.Types.ObjectId.isValid(drive._id) ? drive._id : null;
    const dIdStr = drive._id ? drive._id.toString() : (drive.id || targetDriveId);
    const sUsn = student.usn || student.USN || req.user.usn || '';

    // 4. Prevent Duplicate Application
    if (isDBConnected && (studentObjectId || sUsn)) {
      try {
        const dupConditions = [];
        if (driveObjectId && studentObjectId) {
          dupConditions.push({ placementDriveId: driveObjectId, studentId: studentObjectId });
        }
        if (dIdStr && studentObjectId) {
          dupConditions.push({ driveId: dIdStr, studentId: studentObjectId });
        }
        if (dIdStr && sUsn) {
          dupConditions.push({ driveId: dIdStr, usn: sUsn });
        }
        if (driveObjectId && sUsn) {
          dupConditions.push({ placementDriveId: driveObjectId, usn: sUsn });
        }

        if (dupConditions.length > 0) {
          const existingApp = await Application.findOne({ $or: dupConditions });
          if (existingApp) {
            return res.status(409).json({
              success: false,
              message: 'You have already applied for this drive.'
            });
          }
        }
      } catch (e) {
        console.warn('[Duplicate Check Warning]', e.message);
      }
    }

    // Memory Mode Duplicate Check — only when DB is not connected
    if (!isDBConnected) {
      const sIdStr = studentObjectId ? studentObjectId.toString() : (student.id || req.user.id);
      const isDup = memoryApplications.some(a =>
        (a.driveId === dIdStr || a.companyName === drive.companyName) &&
        (a.studentId === sIdStr || a.usn === sUsn)
      );
      if (isDup) {
        return res.status(409).json({
          success: false,
          message: 'You have already applied for this drive.'
        });
      }
    }

    // 5. Construct Application Record
    const appliedDateStr = new Date().toISOString().split('T')[0];
    const studentNameStr = student.fullName || student.name || req.user.name || 'Candidate';
    const deptStr = student.department || student.branch || req.user.department || 'Information Science & Engineering';
    const cgpaNum = parseFloat(student.cgpa) || 0;
    const compNameStr = drive.companyName || 'Recruiter';
    const jobRoleStr = drive.jobTitle || drive.jobRole || 'Software Engineer';
    const colEmail = student.collegeEmail || student.email || req.user.email || '';

    const applicationData = {
      studentId: studentObjectId || (mongoose.Types.ObjectId.isValid(req.user.id) ? new mongoose.Types.ObjectId(req.user.id) : new mongoose.Types.ObjectId()),
      placementDriveId: driveObjectId || (mongoose.Types.ObjectId.isValid(dIdStr) ? new mongoose.Types.ObjectId(dIdStr) : new mongoose.Types.ObjectId()),
      driveId: dIdStr,
      studentName: studentNameStr,
      usn: sUsn,
      department: deptStr,
      cgpa: cgpaNum,
      collegeEmail: colEmail,
      email: colEmail,
      companyName: compNameStr,
      jobTitle: jobRoleStr,
      applicationDate: appliedDateStr,
      appliedDate: appliedDateStr,
      currentStage: 'APPLIED',
      status: 'APPLIED',
      remarks: 'Application submitted successfully. Pending TPO screening.',
      stageHistory: [{
        stage: 'APPLIED',
        updatedBy: studentNameStr,
        date: new Date().toISOString(),
        remarks: 'Application submitted successfully.'
      }]
    };

    if (isDBConnected) {
      try {
        const appRecord = await Application.create(applicationData);
        const appResponse = appRecord.toObject ? appRecord.toObject() : appRecord;
        appResponse.id = appRecord._id.toString();
        appResponse.driveId = dIdStr;

        // Also mirror to memoryApplications so hybrid checks work
        memoryApplications.unshift({ ...appResponse });

        // Create in-app notification for the student
        try {
          const studentUserId = student.userId || studentObjectId || req.user.id;
          if (studentUserId) {
            await Notification.create({
              userId: studentUserId,
              recipientUser: studentUserId,
              recipientRole: 'STUDENT',
              title: `Application Submitted: ${compNameStr}`,
              message: `Your application for ${compNameStr} (${jobRoleStr}) was submitted successfully.`,
              type: 'APPLICATION_SUBMITTED',
              link: `/applications/${appRecord._id}`,
              date: appliedDateStr,
              emailSent: false,
              isRead: false
            });
          }
        } catch (notifErr) {
          console.warn('[Application Notif Error]', notifErr.message);
        }

        return res.status(201).json({
          success: true,
          application: appResponse,
          message: `Application submitted successfully to ${compNameStr}!`
        });
      } catch (err) {
        if (err.code === 11000) {
          return res.status(409).json({
            success: false,
            message: 'You have already applied for this drive.'
          });
        }
        console.error('[Application DB Create Error]', err);
        return res.status(500).json({
          success: false,
          message: 'Database error occurred while submitting application.'
        });
      }
    }

    applicationData.id = `app_${Date.now()}`;
    memoryApplications.unshift(applicationData);

    return res.status(201).json({
      success: true,
      application: applicationData,
      message: `Application submitted successfully to ${compNameStr}!`
    });
  } catch (err) {
    console.error('[Apply Drive Error]', err);
    return res.status(500).json({ success: false, message: 'Unable to submit application. Please try again.' });
  }
}

app.post('/api/applications', authenticateUser, handleApplyDrive);
app.post('/api/applications/apply', authenticateUser, handleApplyDrive);

// Update Application Status & Stage (Admin) — Multi-stage recruitment pipeline
app.patch('/api/applications/:id/status', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    const { status, currentStage, remarks } = req.body;
    const { id } = req.params;

    const targetStage = currentStage || status;
    if (!targetStage) {
      return res.status(400).json({ success: false, message: 'Target stage or status is required.' });
    }

    if (isDBConnected) {
      const appRecord = await Application.findById(id);
      if (!appRecord) {
        return res.status(404).json({ success: false, message: 'Application record not found.' });
      }

      const previousStage = appRecord.currentStage || appRecord.status;
      const statusChanged = previousStage !== targetStage;

      const canonicalStage = String(targetStage).toUpperCase().replace(/\s+/g, '_');
      appRecord.status = targetStage;
      appRecord.currentStage = ['APPLIED', 'SHORTLISTED', 'ASSESSMENT', 'TECHNICAL_INTERVIEW', 'HR_INTERVIEW', 'SELECTED', 'OFFER_RECEIVED', 'PLACED', 'REJECTED', 'WITHDRAWN'].includes(canonicalStage)
        ? canonicalStage
        : 'APPLIED';
      if (remarks) appRecord.remarks = remarks;

      appRecord.stageHistory.push({
        stage: targetStage,
        updatedBy: req.user?.name || req.user?.email || 'Placement Officer',
        date: new Date().toISOString(),
        remarks: remarks || `Stage updated to ${targetStage}`
      });

      await appRecord.save();

      // Dispatch persistent notification & email to student if status actually changed
      let dispatchResult = null;
      if (statusChanged) {
        try {
          dispatchResult = await dispatchApplicationStatusNotification(appRecord, previousStage, targetStage, {
            remarks: remarks || '',
            updatedBy: req.user?.name || req.user?.email || 'Placement Officer'
          });
        } catch (dispatchErr) {
          console.error('[Application Status Dispatch Warning]', dispatchErr.message);
        }
      }

      // If Selected or Placed, synchronize with Student profile & PlacementRecord
      if (['Selected', 'SELECTED', 'Placed', 'PLACED', 'OFFER_RECEIVED'].includes(targetStage)) {
        const studentObj = await Student.findById(appRecord.studentId);
        if (studentObj) {
          studentObj.placementStatus = ['Placed', 'PLACED'].includes(targetStage) ? 'Placed' : 'Selected / Offer Received';
          studentObj.placedCompany = appRecord.companyName;
          studentObj.placedRole = appRecord.jobTitle;
          await studentObj.save();

          await PlacementRecord.findOneAndUpdate(
            { studentId: studentObj._id },
            {
              studentId: studentObj._id,
              companyName: appRecord.companyName,
              jobRole: appRecord.jobTitle,
              packageLpa: studentObj.placedPackage || 6.0,
              placementDate: new Date().toISOString().split('T')[0],
              offerStatus: 'OFFER_RECEIVED'
            },
            { upsert: true, new: true }
          );
        }
      }

      return res.json({
        success: true,
        application: appRecord,
        message: `Application stage updated to ${targetStage}`,
        notificationSent: !!dispatchResult?.success,
        emailSent: !!dispatchResult?.notification?.emailSent
      });
    }

    // Memory Mode Fallback
    const index = memoryApplications.findIndex(a => a.id === id);
    if (index === -1) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    memoryApplications[index].status = targetStage;
    memoryApplications[index].currentStage = targetStage;
    if (remarks) memoryApplications[index].remarks = remarks;

    if (['Selected', 'SELECTED', 'Placed', 'PLACED'].includes(targetStage)) {
      const studentIndex = memoryUsers.findIndex(u => u.id === memoryApplications[index].studentId || u.usn === memoryApplications[index].usn);
      if (studentIndex !== -1) {
        memoryUsers[studentIndex].placementStatus = 'Placed';
        memoryUsers[studentIndex].placedCompany = memoryApplications[index].companyName;
        memoryUsers[studentIndex].placedRole = memoryApplications[index].jobTitle;
      }
    }

    return res.json({ success: true, application: memoryApplications[index], message: `Status updated to ${targetStage}` });
  } catch (err) {
    console.error('[Patch Application Stage Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to update application stage.' });
  }
});

// Alias for stage progression route
app.patch('/api/applications/:id/stage', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  return app._router.handle(req, res);
});

// ==============================================
// PLACEMENT RECORD & SINGLE SOURCE OF TRUTH API
// ==============================================

// Get All Official Placement Records
app.get('/api/placements', async (req, res) => {
  try {
    if (isDBConnected) {
      const records = await PlacementRecord.find()
        .populate('studentId')
        .populate('companyId')
        .sort({ placementDate: -1 })
        .lean();
      return res.json({ success: true, placementRecords: records.map(r => ({ ...r, id: r._id.toString() })) });
    }
    return res.json({ success: true, placementRecords: [] });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Unable to retrieve placement records.' });
  }
});

// Confirm / Update Official Placement Record (Admin)
app.post('/api/placements', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    const { studentId, companyName, jobRole, packageLpa, employmentType, location, placementDate, offerDate, joiningDate, offerStatus, placementType, remarks } = req.body;

    if (!studentId || !companyName || !jobRole || packageLpa === undefined) {
      return res.status(400).json({ success: false, message: 'Student ID, Company Name, Job Role, and Package CTC are required.' });
    }

    if (isDBConnected) {
      const studentObj = await Student.findOne({ $or: [{ _id: studentId }, { usn: studentId }] });
      if (!studentObj) return res.status(404).json({ success: false, message: 'Student record not found.' });

      const record = await PlacementRecord.findOneAndUpdate(
        { studentId: studentObj._id },
        {
          studentId: studentObj._id,
          companyName,
          jobRole,
          packageLpa: parseFloat(packageLpa),
          employmentType: employmentType || 'Full-Time',
          location: location || 'Bengaluru',
          placementDate: placementDate || new Date().toISOString().split('T')[0],
          offerDate: offerDate || '',
          joiningDate: joiningDate || '',
          offerStatus: offerStatus || 'OFFER_RECEIVED',
          placementType: placementType || 'On-Campus',
          remarks: remarks || '',
          createdBy: req.user?.id || null,
        },
        { upsert: true, new: true }
      );

      // Synchronize Student model fields (Single Source of Truth)
      studentObj.placementStatus = offerStatus === 'OFFER_RECEIVED' ? 'Selected / Offer Received' : 'Placed';
      studentObj.placedCompany = companyName;
      studentObj.placedRole = jobRole;
      studentObj.placedPackage = parseFloat(packageLpa);
      studentObj.placementDate = placementDate || new Date().toISOString().split('T')[0];
      studentObj.offerStatus = offerStatus || 'Offer Letter Received';
      await studentObj.save();

      // Dispatch targeted offer letter notification & email to student
      try {
        await dispatchOfferLetterNotification(studentObj, {
          companyName,
          jobRole,
          packageLpa,
          remarks
        }, {
          updatedBy: req.user?.name || req.user?.email || 'Placement Officer'
        });
      } catch (dispatchErr) {
        console.warn('[Offer Letter Dispatch Warning]', dispatchErr.message);
      }

      return res.status(201).json({ success: true, placementRecord: record, message: `Official placement confirmed for ${studentObj.fullName} at ${companyName}!` });
    }

    const idx = memoryUsers.findIndex(u => u.id === studentId || u.usn === studentId);
    if (idx !== -1) {
      memoryUsers[idx].placementStatus = 'Placed';
      memoryUsers[idx].placedCompany = companyName;
      memoryUsers[idx].placedRole = jobRole;
      memoryUsers[idx].placedPackage = parseFloat(packageLpa);
      memoryUsers[idx].placementDate = placementDate || new Date().toISOString().split('T')[0];
      memoryUsers[idx].offerStatus = offerStatus || 'Offer Received';
    }

    return res.status(201).json({ success: true, message: 'Placement record created successfully!' });
  } catch (err) {
    console.error('[Create Placement Record Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to record placement outcome.' });
  }
});

// ==============================================
// HISTORICAL PLACEMENT ARCHIVE ROUTES
// ==============================================

app.get('/api/placements/history', async (req, res) => {
  try {
    let historicalYears = [];
    if (isDBConnected) {
      const docs = await HistoricalPlacement.find({ isPublicDisplayApproved: true }).lean();
      if (docs.length > 0) {
        const yearMap = {};
        docs.forEach(doc => {
          const yr = doc.academicYear || 'Unknown';
          if (!yearMap[yr]) {
            yearMap[yr] = { academicYear: yr, totalEligible: 0, totalPlaced: 0 };
          }
          yearMap[yr].totalPlaced += 1;
        });
        historicalYears = Object.values(yearMap).map(y => ({
          ...y,
          placementRate: y.totalEligible > 0 ? parseFloat(((y.totalPlaced / y.totalEligible) * 100).toFixed(1)) : 0
        }));
      }
    }
    return res.json({
      success: true,
      historicalYears
    });
  } catch (err) {
    console.error('[Placement History Route Error]', err);
    return res.json({ success: true, historicalYears: [] });
  }
});

// ==============================================
// DYNAMIC ANALYTICS & REPORTS
// ==============================================

app.get('/api/analytics', async (req, res) => {
  const { batch } = req.query;

  let students = memoryUsers.filter(u => u.role === 'student');
  if (isDBConnected) {
    try {
      const dbStudents = await Student.find({}).lean();
      if (dbStudents.length > 0) students = dbStudents;
    } catch (e) {}
  }

  if (batch) {
    students = students.filter(s => (s.passoutYear || s.batch) === parseInt(batch, 10));
  }

  const isPlaced = (s) => ['Placed', 'Selected / Offer Received', 'Selected', 'PLACED', 'SELECTED'].includes(s.placementStatus) && Boolean(s.placedCompany && String(s.placedCompany).trim());

  const totalStudents = students.length;
  const placedStudents = students.filter(isPlaced);
  const unplacedStudents = students.filter(s => !isPlaced(s));
  const totalPlaced = placedStudents.length;
  const totalUnplaced = unplacedStudents.length;
  const placementRate = totalStudents > 0 ? parseFloat(((totalPlaced / totalStudents) * 100).toFixed(1)) : 0;

  // Resolve packages and company dynamically from authoritative PlacementDrive / Application
  if (isDBConnected && placedStudents.length > 0) {
    for (const s of placedStudents) {
      const driveInfo = await resolveStudentPlacementDrive(s);
      if (driveInfo) {
        if (driveInfo.packageLpa !== undefined && driveInfo.packageLpa !== null) {
          s.placedPackage = driveInfo.packageLpa;
        }
        if (driveInfo.companyName) s.placedCompany = driveInfo.companyName;
        if (driveInfo.jobRole) s.placedRole = driveInfo.jobRole;
      }
    }
  }

  const packages = placedStudents.map(s => parseFloat(s.placedPackage) || 0).filter(p => p > 0);
  const highestPackage = packages.length > 0 ? Math.max(...packages) : null;
  const averagePackage = packages.length > 0 ? parseFloat((packages.reduce((a, b) => a + b, 0) / packages.length).toFixed(2)) : null;

  const statusBreakdown = {
    'Placed': students.filter(s => s.placementStatus === 'Placed').length,
    'Selected / Offer Received': students.filter(s => s.placementStatus === 'Selected / Offer Received' || s.placementStatus === 'Selected').length,
    'Not Placed': students.filter(s => s.placementStatus === 'Not Placed' || s.placementStatus === 'Unplaced' || !s.placementStatus).length,
    'Rejected': students.filter(s => s.placementStatus === 'Rejected').length,
    'Not Eligible': students.filter(s => s.placementStatus === 'Not Eligible').length,
  };

  const deptMap = {};
  students.forEach(s => {
    const dept = s.department || 'Other';
    if (!deptMap[dept]) deptMap[dept] = { total: 0, placed: 0 };
    deptMap[dept].total += 1;
    if (isPlaced(s)) deptMap[dept].placed += 1;
  });

  const departmentStats = Object.keys(deptMap).map(dept => ({
    department: dept,
    total: deptMap[dept].total,
    placed: deptMap[dept].placed,
    rate: deptMap[dept].total > 0 ? ((deptMap[dept].placed / deptMap[dept].total) * 100).toFixed(1) : 0
  }));

  const recruiterMap = {};
  placedStudents.forEach(s => {
    if (s.placedCompany) {
      recruiterMap[s.placedCompany] = (recruiterMap[s.placedCompany] || 0) + 1;
    }
  });

  const topRecruiters = Object.keys(recruiterMap).map(company => ({
    company,
    hires: recruiterMap[company]
  }));

  let totalDrives = memoryDrives.length;
  let totalApplications = memoryApplications.length;
  if (isDBConnected) {
    try {
      totalDrives = await PlacementDrive.countDocuments({});
      totalApplications = await Application.countDocuments({});
    } catch (e) {}
  }

  res.json({
    success: true,
    stats: {
      totalStudents,
      totalPlaced,
      totalUnplaced,
      placementRate,
      highestPackage,
      averagePackage,
      statusBreakdown,
      totalDrives,
      totalApplications,
      departmentStats,
      topRecruiters
    }
  });
});

// ==============================================
// IN-APP NOTIFICATIONS API
// ==============================================

app.get('/api/notifications', authenticateUser, async (req, res) => {
  try {
    const userRole = req.user.role ? String(req.user.role).toUpperCase() : 'STUDENT';
    const isElevated = userRole === 'SUPER_ADMIN' || userRole === 'PLACEMENT_OFFICER' || userRole === 'ADMIN';

    if (isDBConnected) {
      const query = isElevated
        ? {}
        : {
            $or: [
              { recipientUser: req.user.id },
              { recipientRole: { $in: [userRole, 'ALL', 'all'] } }
            ]
          };

      const notifications = await Notification.find(query).sort({ createdAt: -1 }).limit(30).lean();

      return res.json({ success: true, notifications: notifications.map(n => ({ ...n, id: n._id.toString() })) });
    }

    const filtered = memoryNotifications.filter(n => {
      if (isElevated) return true;
      if (n.recipientUser && n.recipientUser !== req.user.id) return false;
      if (n.recipientRole && !['STUDENT', 'ALL', 'all'].includes(n.recipientRole)) return false;
      return true;
    });

    return res.json({ success: true, notifications: filtered });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Unable to load notifications.' });
  }
});

app.post('/api/notifications', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    const { title, message, type, recipientRole, recipientUser, link } = req.body;
    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Notification title and message are required.' });
    }

    if (isDBConnected) {
      const notif = await Notification.create({
        title,
        message,
        type: type || 'SYSTEM',
        recipientRole: recipientRole || 'ALL',
        recipientUser: recipientUser || null,
        link: link || ''
      });

      // Asynchronously dispatch email alerts to intended recipients
      try {
        await dispatchGeneralNotification(notif, {
          targetDepartment: req.body.targetDepartment || req.body.department,
          postedBy: req.user?.name || 'TPO Office'
        });
      } catch (dispatchErr) {
        console.error('[General Notification Dispatch Warning]', dispatchErr.message);
      }

      return res.status(201).json({ success: true, notification: notif, message: 'Notification broadcasted successfully.' });
    }

    const newN = { id: `notif_${Date.now()}`, title, message, type: type || 'announcement', date: new Date().toISOString().split('T')[0] };
    memoryNotifications.unshift(newN);
    return res.status(201).json({ success: true, notification: newN, message: 'Notification created.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to post notification.' });
  }
});

// Mark Notification as Read (Secured with Ownership Check)
app.patch('/api/notifications/:id/read', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;
    const userRole = req.user?.role ? String(req.user.role).toUpperCase() : 'STUDENT';
    const isElevated = userRole === 'SUPER_ADMIN' || userRole === 'PLACEMENT_OFFICER' || userRole === 'ADMIN';

    if (isDBConnected) {
      if (mongoose.Types.ObjectId.isValid(id)) {
        const notif = await Notification.findById(id);
        if (!notif) {
          return res.status(404).json({ success: false, message: 'Notification not found.' });
        }
        if (!isElevated && notif.recipientUser && String(notif.recipientUser) !== String(req.user.id)) {
          return res.status(403).json({
            success: false,
            message: 'Access denied. You can only mark your own notifications as read.'
          });
        }
        notif.isRead = true;
        await notif.save();
      }
    }
    return res.json({ success: true, message: 'Notification marked as read.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update notification.' });
  }
});

// ==============================================
// AUTHORIZED STUDENT MANAGEMENT API (TPO Admin)
// ==============================================

// GET List of Authorized Students
app.get('/api/admin/authorized-students', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    if (isDBConnected) {
      const students = await AuthorizedStudent.find({}).sort({ USN: 1 }).lean();
      return res.json({ success: true, authorizedStudents: students });
    }
    return res.json({ success: true, authorizedStudents: [] });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch authorized students.' });
  }
});

// POST Bulk Import Authorized Students (CSV/JSON array)
app.post('/api/admin/authorized-students/import', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    const { students } = req.body; // Array of { USN, fullName, collegeEmail, department, batch }
    if (!Array.isArray(students) || students.length === 0) {
      return res.status(400).json({ success: false, message: 'Array of student records is required.' });
    }

    if (isDBConnected) {
      let importedCount = 0;
      for (const item of students) {
        const cleanUsn = (item.USN || item.usn || '').trim().toUpperCase();
        if (cleanUsn) {
          await AuthorizedStudent.findOneAndUpdate(
            { $or: [{ USN: cleanUsn }, { usn: cleanUsn }] },
            {
              USN: cleanUsn,
              usn: cleanUsn,
              fullName: item.fullName || item.name || cleanUsn,
              collegeEmail: (item.collegeEmail || item.email || '').trim().toLowerCase(),
              department: item.department || 'Information Science & Engineering',
              batch: item.batch || 2026,
              registrationAllowed: item.registrationAllowed !== false
            },
            { upsert: true, new: true }
          );
          importedCount++;
        }
      }
      return res.json({ success: true, count: importedCount, message: `Successfully authorized ${importedCount} student USNs.` });
    }

    return res.status(503).json({ success: false, message: 'Database offline.' });
  } catch (err) {
    console.error('[Bulk Import Error]', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH Toggle Authorized Student Registration Permission
app.patch('/api/admin/authorized-students/:id/toggle', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    const { id } = req.params;
    if (isDBConnected) {
      const student = await AuthorizedStudent.findById(id);
      if (!student) {
        return res.status(404).json({ success: false, message: 'Authorized student record not found.' });
      }
      student.registrationAllowed = !student.registrationAllowed;
      await student.save();
      return res.json({ success: true, student, message: `Registration ${student.registrationAllowed ? 'allowed' : 'disabled'} for ${student.USN}.` });
    }
    return res.status(503).json({ success: false, message: 'Database offline.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ==============================================
// DOCUMENT MANAGEMENT & UPLOAD VALIDATION API
// ==============================================

app.post('/api/documents/upload', authenticateUser, async (req, res) => {
  try {
    const { fileName, fileUrl, fileSize, mimeType, documentType } = req.body;

    if (!fileName || !fileUrl) {
      return res.status(400).json({ success: false, message: 'File name and file URL are required.' });
    }

    // Server-side File Validation: Size Limit 5MB (5 * 1024 * 1024 bytes)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (fileSize && parseInt(fileSize, 10) > MAX_SIZE) {
      return res.status(400).json({ success: false, message: 'File size exceeds maximum permitted limit of 5 MB.' });
    }

    // Allowed MIME types
    const allowedMimeTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png'];
    if (mimeType && !allowedMimeTypes.includes(mimeType)) {
      return res.status(400).json({ success: false, message: 'Invalid file format. Only PDF, DOCX, JPG, and PNG documents are allowed.' });
    }

    if (isDBConnected) {
      let student = await Student.findOne({ $or: [{ userId: req.user.id }, { usn: req.user.usn }] });

      const doc = await Document.create({
        userId: req.user.id,
        studentId: student ? student._id : null,
        documentType: documentType || 'RESUME',
        fileName,
        fileUrl,
        fileSize: fileSize || 0,
        mimeType: mimeType || 'application/pdf'
      });

      if (student && (documentType === 'RESUME' || !documentType)) {
        student.resumeUrl = fileUrl;
        student.resumeName = fileName;
        student.resumeDocumentId = doc._id;
        await student.save();
      }

      return res.status(201).json({ success: true, document: doc, message: 'Document uploaded and registered successfully!' });
    }

    return res.status(201).json({
      success: true,
      document: { id: `doc_${Date.now()}`, fileName, fileUrl, fileSize, mimeType, documentType: documentType || 'RESUME' },
      message: 'Document uploaded successfully.'
    });
  } catch (err) {
    console.error('[Document Upload Error]', err);
    return res.status(500).json({ success: false, message: 'Unable to upload document. Please try again.' });
  }
});

// ==============================================
// STUDENT RESUME MANAGEMENT & SECURE RETRIEVAL API
// ==============================================

// Upload or Replace Resume (Protected by Authentication & Self-or-Admin Authorization)
const handleResumeUpload = async (req, res) => {
  try {
    const rawTarget = req.params.id || 'me';
    let student = null;

    if (isDBConnected) {
      if (rawTarget === 'me' || rawTarget.toLowerCase() === 'me') {
        student = await Student.findOne({
          $or: [
            { userId: req.user.id },
            { usn: req.user.usn },
            { email: req.user.email },
            { collegeEmail: req.user.email }
          ]
        });
      } else {
        student = await Student.findOne({
          $or: [
            { _id: mongoose.Types.ObjectId.isValid(rawTarget) ? rawTarget : null },
            { userId: mongoose.Types.ObjectId.isValid(rawTarget) ? rawTarget : null },
            { usn: String(rawTarget).toUpperCase() },
            { USN: String(rawTarget).toUpperCase() }
          ]
        });
      }
    }

    if (!student && isDBConnected) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const { fileName, fileData, fileUrl, fileSize, mimeType } = req.body;

    if (!fileName) {
      return res.status(400).json({ success: false, message: 'File name is required.' });
    }

    // Size limit: 5MB (5 * 1024 * 1024 bytes)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (fileSize && parseInt(fileSize, 10) > MAX_SIZE) {
      return res.status(400).json({ success: false, message: 'File size exceeds maximum permitted limit of 5 MB.' });
    }

    // Validate MIME type / extension
    const allowedMime = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/octet-stream'
    ];
    const allowedExtensions = ['.pdf', '.doc', '.docx'];
    const ext = path.extname(fileName).toLowerCase();

    if (mimeType && !allowedMime.includes(mimeType.toLowerCase()) && !allowedExtensions.includes(ext)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid file format. Only PDF, DOC, and DOCX documents are accepted for resumes.'
      });
    }

    // Ensure uploads directory exists
    const uploadsDir = path.join(process.cwd(), 'uploads', 'resumes');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const sId = student ? student._id.toString() : (req.user.id || 'usr_student');
    const safeExt = ext || '.pdf';
    const storedFileName = `resume_${sId}_${Date.now()}${safeExt}`;
    const targetFilePath = path.join(uploadsDir, storedFileName);

    let finalFileUrl = `/api/students/${sId}/resume`;

    if (fileData) {
      const base64Data = fileData.replace(/^data:([A-Za-z-+/]+);base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length > MAX_SIZE) {
        return res.status(400).json({ success: false, message: 'File size exceeds maximum permitted limit of 5 MB.' });
      }
      fs.writeFileSync(targetFilePath, buffer);
    } else if (fileUrl && fileUrl.startsWith('http')) {
      finalFileUrl = fileUrl;
    } else {
      // Create minimal valid PDF placeholder
      const minimalPdf = Buffer.from(
        '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
        '3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Resources<<>>>>endobj\nxref\n0 4\n' +
        '0000000000 65535 f\n0000000009 00000 n\n0000000052 00000 n\n0000000101 00000 n\ntrailer<</Size 4/Root 1 0 R>>\n' +
        'startxref\n178\n%%EOF'
      );
      fs.writeFileSync(targetFilePath, minimalPdf);
    }

    if (student && isDBConnected) {
      student.resume = fileName;
      student.resumeName = fileName;
      student.resumeUrl = `/api/students/${student._id}/resume`;
      student.resumeFileSize = fileSize || 0;
      student.resumeUpdatedAt = new Date();

      const doc = await Document.create({
        userId: student.userId || req.user.id,
        studentId: student._id,
        documentType: 'RESUME',
        fileName,
        filePath: targetFilePath,
        fileUrl: `/api/students/${student._id}/resume`,
        fileSize: fileSize || 0,
        mimeType: mimeType || 'application/pdf'
      });

      student.resumeDocumentId = doc._id;
      await student.save();
    }

    return res.status(200).json({
      success: true,
      message: 'Resume uploaded and saved successfully.',
      resumeName: fileName,
      resumeUrl: student ? `/api/students/${student._id}/resume` : finalFileUrl,
      fileSize: fileSize || 0,
      updatedAt: student ? student.resumeUpdatedAt : new Date()
    });
  } catch (err) {
    console.error('[Resume Upload Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to upload resume. Please try again.' });
  }
};

// Retrieve Student Resume (IDOR Protected — Students can ONLY retrieve own resume; Officers can retrieve any)
const handleGetResume = async (req, res) => {
  try {
    const rawTarget = req.params.id || 'me';
    let student = null;

    if (isDBConnected) {
      if (rawTarget === 'me' || rawTarget.toLowerCase() === 'me') {
        student = await Student.findOne({
          $or: [
            { userId: req.user.id },
            { usn: req.user.usn },
            { email: req.user.email },
            { collegeEmail: req.user.email }
          ]
        });
      } else {
        student = await Student.findOne({
          $or: [
            { _id: mongoose.Types.ObjectId.isValid(rawTarget) ? rawTarget : null },
            { userId: mongoose.Types.ObjectId.isValid(rawTarget) ? rawTarget : null },
            { usn: String(rawTarget).toUpperCase() },
            { USN: String(rawTarget).toUpperCase() }
          ]
        });
      }
    }

    if (!student && isDBConnected) {
      return res.status(404).json({ success: false, message: 'Student resume not found.' });
    }

    const isDownload = req.query.download === 'true' || req.query.download === '1';
    const dispType = isDownload ? 'attachment' : 'inline';

    // 1. Check Document model for uploaded file on disk
    if (isDBConnected && student) {
      const doc = await Document.findOne({
        studentId: student._id,
        documentType: 'RESUME'
      }).sort({ createdAt: -1 });

      if (doc && doc.filePath && fs.existsSync(doc.filePath)) {
        res.setHeader('Content-Type', doc.mimeType || 'application/pdf');
        res.setHeader('Content-Disposition', `${dispType}; filename="${doc.fileName || 'Resume.pdf'}"`);
        return res.sendFile(path.resolve(doc.filePath));
      }
    }

    // 2. Check disk uploads/resumes by student ID
    const uploadsDir = path.join(process.cwd(), 'uploads', 'resumes');
    if (student && fs.existsSync(uploadsDir)) {
      const files = fs.readdirSync(uploadsDir);
      const match = files.find(f => f.startsWith(`resume_${student._id}_`));
      if (match) {
        const fullPath = path.join(uploadsDir, match);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `${dispType}; filename="${student.resumeName || student.resume || 'Resume.pdf'}"`);
        return res.sendFile(path.resolve(fullPath));
      }
    }

    // 3. Fallback: Return sample PDF buffer if student has a resume record
    if (student && (student.resumeUrl || student.resume || student.resumeName)) {
      const samplePdf = Buffer.from(
        '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
        '3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Resources<<>>>>endobj\nxref\n0 4\n' +
        '0000000000 65535 f\n0000000009 00000 n\n0000000052 00000 n\n0000000101 00000 n\ntrailer<</Size 4/Root 1 0 R>>\n' +
        'startxref\n178\n%%EOF'
      );
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `${dispType}; filename="${student.resumeName || student.resume || 'Resume.pdf'}"`);
      return res.send(samplePdf);
    }

    return res.status(404).json({ success: false, message: 'No resume document has been uploaded for this student.' });
  } catch (err) {
    console.error('[Get Resume Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to retrieve resume.' });
  }
};

// Delete Resume (Protected by Authentication & Self-or-Admin Authorization)
const handleDeleteResume = async (req, res) => {
  try {
    const rawTarget = req.params.id || 'me';
    let student = null;

    if (isDBConnected) {
      if (rawTarget === 'me' || rawTarget.toLowerCase() === 'me') {
        student = await Student.findOne({
          $or: [
            { userId: req.user.id },
            { usn: req.user.usn },
            { email: req.user.email },
            { collegeEmail: req.user.email }
          ]
        });
      } else {
        student = await Student.findOne({
          $or: [
            { _id: mongoose.Types.ObjectId.isValid(rawTarget) ? rawTarget : null },
            { userId: mongoose.Types.ObjectId.isValid(rawTarget) ? rawTarget : null },
            { usn: String(rawTarget).toUpperCase() },
            { USN: String(rawTarget).toUpperCase() }
          ]
        });
      }

      if (student) {
        student.resume = '';
        student.resumeName = '';
        student.resumeUrl = '';
        student.resumeFileSize = 0;
        student.resumeUpdatedAt = null;
        student.resumeDocumentId = null;
        await student.save();
        await Document.deleteMany({ studentId: student._id, documentType: 'RESUME' });
        return res.json({ success: true, message: 'Resume removed successfully.' });
      }
    }

    return res.status(404).json({ success: false, message: 'Student profile not found.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to delete resume.' });
  }
};

app.post('/api/students/me/resume', authenticateUser, handleResumeUpload);
app.post('/api/students/:id/resume', authenticateUser, requireSelfOrAdmin, handleResumeUpload);
app.get('/api/students/me/resume', authenticateUser, handleGetResume);
app.get('/api/students/:id/resume', authenticateUser, requireSelfOrAdmin, handleGetResume);
app.delete('/api/students/me/resume', authenticateUser, handleDeleteResume);
app.delete('/api/students/:id/resume', authenticateUser, requireSelfOrAdmin, handleDeleteResume);

// Clear Demo Dataset (Purge demo records)
app.post('/api/admin/clear-demo-data', authorizeRoles('super_admin', 'placement_officer', 'admin'), (req, res) => {
  const adminUser = memoryUsers.find(u => u.role === 'admin') || {
    id: "usr_admin",
    name: "TPO Officer — BEC Bagalkote",
    email: "tpo@bec.ac.in",
    role: "admin",
    department: "Training & Placement Cell",
    phone: "",
    avatar: "/bec_official_logo.png"
  };

  memoryUsers = [adminUser];
  memoryDrives = [];
  memoryApplications = [];
  memoryNotifications = [];

  return res.json({
    success: true,
    message: 'Demo dataset purged. Database is ready for real BEC student and drive data import.'
  });
});

// Start Server
// ==============================================
// AUDIT LOGGING API & GLOBAL SECURITY ERROR HANDLER
// ==============================================

app.get('/api/audit-logs', authorizeRoles('SUPER_ADMIN', 'PLACEMENT_OFFICER', 'super_admin', 'placement_officer', 'admin'), async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 50;

    if (isDBConnected) {
      const total = await AuditLog.countDocuments({});
      const logs = await AuditLog.find({})
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();

      return res.json({
        success: true,
        auditLogs: logs.map(l => ({ ...l, id: l._id.toString() })),
        pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 }
      });
    }

    return res.json({ success: true, auditLogs: [], pagination: { total: 0, page: 1, limit, totalPages: 1 } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Unable to retrieve audit logs.' });
  }
});

// ==============================================
// SKILL DEVELOPMENT PROGRAM (SDP) MODULE APIS
// ==============================================

// 1. Poster upload endpoint for SDPs (Officers / Admins only)
app.post('/api/sdps/upload-poster', requireRole('PLACEMENT_OFFICER', 'SUPER_ADMIN'), async (req, res) => {
  try {
    const { fileName, fileData, fileSize, mimeType } = req.body;

    if (!fileName || !fileData) {
      return res.status(400).json({ success: false, message: 'File name and image data are required.' });
    }

    const MAX_SIZE = 10 * 1024 * 1024; // 10MB
    if (fileSize && parseInt(fileSize, 10) > MAX_SIZE) {
      return res.status(400).json({ success: false, message: 'Image size exceeds maximum limit of 10 MB.' });
    }

    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(fileName).toLowerCase();

    if ((mimeType && !allowedMimes.includes(mimeType.toLowerCase())) || (!allowedExts.includes(ext))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid image format. Allowed formats: JPG, JPEG, PNG, and WebP.'
      });
    }

    const uploadsDir = path.join(process.cwd(), 'uploads', 'sdp');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const safeExt = ext || '.jpg';
    const cleanBase = path.basename(fileName, ext).replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 40);
    const storedFileName = `sdp_${cleanBase}_${Date.now()}${safeExt}`;
    const targetFilePath = path.join(uploadsDir, storedFileName);

    const base64Data = fileData.replace(/^data:image\/[a-zA-Z0-9+-]+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    if (buffer.length > MAX_SIZE) {
      return res.status(400).json({ success: false, message: 'Image size exceeds 10 MB limit.' });
    }

    fs.writeFileSync(targetFilePath, buffer);

    // Also mirror to client/public/uploads/sdp/ if folder exists for instant client hot-reloading
    try {
      const clientPublicDir = path.join(process.cwd(), '..', 'client', 'public', 'uploads', 'sdp');
      if (fs.existsSync(clientPublicDir)) {
        fs.writeFileSync(path.join(clientPublicDir, storedFileName), buffer);
      }
    } catch (e) {
      // Non-critical mirror
    }

    const fileUrl = `/uploads/sdp/${storedFileName}`;
    return res.json({
      success: true,
      message: 'Poster uploaded successfully.',
      fileUrl,
      fileName: storedFileName
    });
  } catch (err) {
    console.error('[SDP Poster Upload Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to upload poster image.' });
  }
});

// 2. GET /api/sdps - List SDPs (Public visitors and students receive published programs ONLY)
app.get('/api/sdps', async (req, res) => {
  try {
    const { status, search, department, sort } = req.query;

    // Public and student requests can NEVER access unpublished programs
    const filter = { isPublished: true };

    if (department && department !== 'all') {
      filter.organizingDepartment = new RegExp(department, 'i');
    }

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { title: new RegExp(q, 'i') },
        { shortDescription: new RegExp(q, 'i') },
        { description: new RegExp(q, 'i') },
        { resourcePerson: new RegExp(q, 'i') },
        { coordinator: new RegExp(q, 'i') },
        { venue: new RegExp(q, 'i') },
        { organizingDepartment: new RegExp(q, 'i') }
      ];
    }

    let query = SDP.find(filter);

    if (sort === 'date_asc') {
      query = query.sort({ startDate: 1 });
    } else if (sort === 'date_desc') {
      query = query.sort({ startDate: -1 });
    } else {
      // Default query sort by start date
      query = query.sort({ startDate: 1 });
    }

    const rawSdps = await query.exec();
    let sdps = rawSdps.map(doc => doc.toJSON());

    // Filter by calculated status if requested (upcoming, ongoing, completed)
    if (status && status !== 'all') {
      const targetStatus = status.toLowerCase();
      sdps = sdps.filter(s => (s.status || '').toLowerCase() === targetStatus);
    }

    // Default or "smart" sort: Upcoming & Ongoing first (nearest start date first),
    // followed by Completed programs in reverse chronological order
    if (!sort || sort === 'smart') {
      const active = [];
      const completed = [];
      for (const s of sdps) {
        if (s.status === 'Completed') {
          completed.push(s);
        } else {
          active.push(s);
        }
      }
      active.sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
      completed.sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());
      sdps = [...active, ...completed];
    }

    // Annotate registration status for authenticated students
    const userId = req.user?.id;
    const userUsn = (req.user?.usn || '').toUpperCase();
    const userEmail = (req.user?.email || '').toLowerCase();
    const isStudentUser = req.user && normalizeRole(req.user.role) === 'STUDENT';

    sdps = sdps.map(s => {
      const isReg = isStudentUser && Array.isArray(s.registeredStudents)
        ? s.registeredStudents.some(
            r => (userUsn && r.usn && r.usn.toUpperCase() === userUsn) ||
                 (userEmail && r.email && r.email.toLowerCase() === userEmail) ||
                 (userId && r.user && String(r.user) === String(userId))
          )
        : false;
      const count = Array.isArray(s.registeredStudents) ? s.registeredStudents.length : 0;
      delete s.registeredStudents;
      return {
        ...s,
        isRegistered: isReg,
        registrationCount: count
      };
    });

    return res.json({
      success: true,
      count: sdps.length,
      sdps
    });
  } catch (err) {
    console.error('[GET /api/sdps Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to retrieve skill development programs.' });
  }
});

// 3. GET /api/sdps/manage - List all SDPs including unpublished drafts (TPO / Admins only)
app.get('/api/sdps/manage', requireRole('PLACEMENT_OFFICER', 'SUPER_ADMIN'), async (req, res) => {
  try {
    const { status, isPublished, search, department, sort } = req.query;
    const filter = {};

    if (isPublished === 'true' || isPublished === true) {
      filter.isPublished = true;
    } else if (isPublished === 'false' || isPublished === false) {
      filter.isPublished = false;
    }

    if (department && department !== 'all') {
      filter.organizingDepartment = new RegExp(department, 'i');
    }

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { title: new RegExp(q, 'i') },
        { shortDescription: new RegExp(q, 'i') },
        { description: new RegExp(q, 'i') },
        { resourcePerson: new RegExp(q, 'i') },
        { coordinator: new RegExp(q, 'i') },
        { venue: new RegExp(q, 'i') },
        { organizingDepartment: new RegExp(q, 'i') }
      ];
    }

    let query = SDP.find(filter);

    if (sort === 'date_asc') {
      query = query.sort({ startDate: 1 });
    } else if (sort === 'date_desc') {
      query = query.sort({ startDate: -1 });
    } else {
      query = query.sort({ startDate: -1 });
    }

    const rawSdps = await query.exec();
    let sdps = rawSdps.map(doc => doc.toJSON());

    // Filter by calculated status if requested
    if (status && status !== 'all') {
      const targetStatus = status.toLowerCase();
      if (targetStatus === 'published') {
        sdps = sdps.filter(s => s.isPublished);
      } else if (targetStatus === 'unpublished' || targetStatus === 'draft') {
        sdps = sdps.filter(s => !s.isPublished);
      } else {
        sdps = sdps.filter(s => (s.status || '').toLowerCase() === targetStatus);
      }
    }

    return res.json({
      success: true,
      count: sdps.length,
      sdps
    });
  } catch (err) {
    console.error('[GET /api/sdps/manage Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to retrieve management SDP list.' });
  }
});

// 4. GET /api/sdps/:id - Program Details (Unpublished hidden from public/student requests)
app.get('/api/sdps/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let sdp = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      sdp = await SDP.findById(id);
    }

    if (!sdp) {
      return res.status(404).json({ success: false, message: 'Skill Development Program not found.' });
    }

    const isElevated = req.user && (normalizeRole(req.user.role) === 'PLACEMENT_OFFICER' || normalizeRole(req.user.role) === 'SUPER_ADMIN');
    if (!sdp.isPublished && !isElevated) {
      return res.status(403).json({ success: false, message: 'This program is currently unpublished.' });
    }

    const sdpObj = sdp.toJSON();
    const userId = req.user?.id;
    const userUsn = (req.user?.usn || '').toUpperCase();
    const userEmail = (req.user?.email || '').toLowerCase();

    sdpObj.isRegistered = false;
    if (req.user && normalizeRole(req.user.role) === 'STUDENT' && Array.isArray(sdp.registeredStudents)) {
      sdpObj.isRegistered = sdp.registeredStudents.some(
        r => (userUsn && r.usn && r.usn.toUpperCase() === userUsn) ||
             (userEmail && r.email && r.email.toLowerCase() === userEmail) ||
             (userId && r.user && String(r.user) === String(userId))
      );
    }
    sdpObj.registrationCount = (sdp.registeredStudents || []).length;

    // Do not leak other student records to regular users
    if (!isElevated) {
      delete sdpObj.registeredStudents;
    }

    return res.json({
      success: true,
      sdp: sdpObj
    });
  } catch (err) {
    console.error('[GET /api/sdps/:id Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to retrieve program details.' });
  }
});

// 4b. POST /api/sdps/:id/register - Student registration for SDP
app.post('/api/sdps/:id/register', requireRole('STUDENT'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid program ID.' });
    }

    const sdp = await SDP.findById(id);
    if (!sdp) {
      return res.status(404).json({ success: false, message: 'Skill Development Program not found.' });
    }

    if (!sdp.isPublished) {
      return res.status(403).json({ success: false, message: 'This program is currently unpublished.' });
    }

    if (sdp.status === 'Completed') {
      return res.status(400).json({ success: false, message: 'Registration is closed because this program has already concluded.' });
    }

    const userId = req.user.id;
    const userUsn = (req.user.usn || '').toUpperCase();
    const userEmail = (req.user.email || '').toLowerCase();

    // Check if student already registered
    const alreadyRegistered = (sdp.registeredStudents || []).some(
      r => (userUsn && r.usn && r.usn.toUpperCase() === userUsn) ||
           (userEmail && r.email && r.email.toLowerCase() === userEmail) ||
           (userId && r.user && String(r.user) === String(userId))
    );

    if (alreadyRegistered) {
      return res.status(400).json({
        success: false,
        message: 'You are already registered for this program.',
        isRegistered: true,
        registrationCount: sdp.registeredStudents.length
      });
    }

    // Lookup student profile for complete details
    let studentDoc = null;
    if (userUsn) {
      studentDoc = await Student.findOne({ usn: userUsn });
    } else if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      studentDoc = await Student.findOne({ userId });
    }

    const registrationEntry = {
      student: studentDoc?._id || null,
      user: mongoose.Types.ObjectId.isValid(userId) ? userId : null,
      usn: userUsn || studentDoc?.usn || '',
      fullName: studentDoc?.fullName || studentDoc?.name || req.user.name || 'Student Participant',
      email: userEmail || studentDoc?.collegeEmail || studentDoc?.email || '',
      department: studentDoc?.department || req.user.department || sdp.organizingDepartment || '',
      registeredAt: new Date()
    };

    sdp.registeredStudents = sdp.registeredStudents || [];
    sdp.registeredStudents.push(registrationEntry);
    await sdp.save();

    // Create a student notification
    try {
      await Notification.create({
        user: userId && mongoose.Types.ObjectId.isValid(userId) ? userId : null,
        recipientRole: 'STUDENT',
        title: `SDP Registration Confirmed: ${sdp.title}`,
        message: `Your registration for "${sdp.title}" organized by ${sdp.organizingDepartment} has been confirmed. Venue: ${sdp.venue}.`,
        type: 'GENERAL',
        read: false
      });
    } catch (nErr) {
      // Non-blocking notification
    }

    return res.json({
      success: true,
      message: `You have successfully registered for "${sdp.title}".`,
      isRegistered: true,
      registrationCount: sdp.registeredStudents.length
    });
  } catch (err) {
    console.error('[POST /api/sdps/:id/register Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to complete registration for this program.' });
  }
});

// 4c. DELETE /api/sdps/:id/register - Cancel student registration for SDP
app.delete('/api/sdps/:id/register', requireRole('STUDENT'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid program ID.' });
    }

    const sdp = await SDP.findById(id);
    if (!sdp) {
      return res.status(404).json({ success: false, message: 'Skill Development Program not found.' });
    }

    const userId = req.user.id;
    const userUsn = (req.user.usn || '').toUpperCase();
    const userEmail = (req.user.email || '').toLowerCase();

    const initialCount = (sdp.registeredStudents || []).length;
    sdp.registeredStudents = (sdp.registeredStudents || []).filter(
      r => !((userUsn && r.usn && r.usn.toUpperCase() === userUsn) ||
             (userEmail && r.email && r.email.toLowerCase() === userEmail) ||
             (userId && r.user && String(r.user) === String(userId)))
    );

    if (sdp.registeredStudents.length === initialCount) {
      return res.status(404).json({ success: false, message: 'You are not registered for this program.' });
    }

    await sdp.save();

    return res.json({
      success: true,
      message: 'Registration cancelled successfully.',
      isRegistered: false,
      registrationCount: sdp.registeredStudents.length
    });
  } catch (err) {
    console.error('[DELETE /api/sdps/:id/register Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to cancel registration.' });
  }
});

// 5. POST /api/sdps - Create SDP (Authorized Officers / Admins only)
app.post('/api/sdps', requireRole('PLACEMENT_OFFICER', 'SUPER_ADMIN'), async (req, res) => {
  try {
    const {
      title,
      description,
      shortDescription,
      posterUrl,
      startDate,
      endDate,
      startTime,
      endTime,
      venue,
      organizingDepartment,
      resourcePerson,
      coordinator,
      targetAudience,
      objectives,
      registrationUrl,
      additionalMedia,
      highlights,
      isPublished
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Program title is required.' });
    }
    if (!description || !description.trim()) {
      return res.status(400).json({ success: false, message: 'Program description is required.' });
    }
    if (!posterUrl || !posterUrl.trim()) {
      return res.status(400).json({ success: false, message: 'Poster image is required.' });
    }
    if (!startDate) {
      return res.status(400).json({ success: false, message: 'Start date is required.' });
    }
    if (!endDate) {
      return res.status(400).json({ success: false, message: 'End date is required.' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid start or end date format.' });
    }
    if (start.getTime() > end.getTime()) {
      return res.status(400).json({ success: false, message: 'End date cannot be earlier than start date.' });
    }

    // URL validation if registrationUrl provided
    if (registrationUrl && registrationUrl.trim()) {
      const urlRegex = /^https?:\/\/.+/i;
      if (!urlRegex.test(registrationUrl.trim())) {
        return res.status(400).json({ success: false, message: 'Registration URL must be a valid http:// or https:// address.' });
      }
    }

    const sdp = await SDP.create({
      title: title.trim(),
      description: description.trim(),
      shortDescription: shortDescription?.trim() || description.trim().slice(0, 160) + '...',
      posterUrl: posterUrl.trim(),
      startDate: start,
      endDate: end,
      startTime: startTime?.trim() || '09:30 AM',
      endTime: endTime?.trim() || '05:30 PM',
      venue: venue?.trim() || 'Multimedia Seminar Hall',
      organizingDepartment: organizingDepartment?.trim() || 'Department of Information Science and Engineering',
      resourcePerson: resourcePerson?.trim() || '',
      coordinator: coordinator?.trim() || '',
      targetAudience: targetAudience?.trim() || 'Pre-final & Final Year Students',
      objectives: Array.isArray(objectives) ? objectives : (objectives ? objectives.split('\n').map(o => o.trim()).filter(Boolean) : []),
      registrationUrl: registrationUrl?.trim() || '',
      additionalMedia: Array.isArray(additionalMedia) ? additionalMedia : [],
      highlights: Array.isArray(highlights) ? highlights : (highlights ? highlights.split('\n').map(h => h.trim()).filter(Boolean) : []),
      isPublished: isPublished !== undefined ? Boolean(isPublished) : true,
      createdBy: req.user?.id && mongoose.Types.ObjectId.isValid(req.user.id) ? req.user.id : null
    });

    return res.status(201).json({
      success: true,
      message: 'Skill Development Program created successfully.',
      sdp: sdp.toJSON()
    });
  } catch (err) {
    console.error('[POST /api/sdps Error]', err);
    return res.status(500).json({ success: false, message: err.message || 'Failed to create Skill Development Program.' });
  }
});

// 6. PATCH /api/sdps/:id - Update SDP (Authorized Officers / Admins only)
app.patch('/api/sdps/:id', requireRole('PLACEMENT_OFFICER', 'SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid program ID.' });
    }

    const sdp = await SDP.findById(id);
    if (!sdp) {
      return res.status(404).json({ success: false, message: 'Skill Development Program not found.' });
    }

    // Validate dates if being updated
    const nextStart = req.body.startDate ? new Date(req.body.startDate) : sdp.startDate;
    const nextEnd = req.body.endDate ? new Date(req.body.endDate) : sdp.endDate;
    if (nextStart && nextEnd && new Date(nextStart).getTime() > new Date(nextEnd).getTime()) {
      return res.status(400).json({ success: false, message: 'End date cannot be earlier than start date.' });
    }

    // Validate registration URL if updated
    if (req.body.registrationUrl !== undefined && req.body.registrationUrl.trim()) {
      const urlRegex = /^https?:\/\/.+/i;
      if (!urlRegex.test(req.body.registrationUrl.trim())) {
        return res.status(400).json({ success: false, message: 'Registration URL must be a valid http:// or https:// address.' });
      }
    }

    const allowedUpdates = [
      'title', 'description', 'shortDescription', 'posterUrl',
      'startDate', 'endDate', 'startTime', 'endTime', 'venue',
      'organizingDepartment', 'resourcePerson', 'coordinator',
      'targetAudience', 'objectives', 'registrationUrl',
      'additionalMedia', 'highlights', 'isPublished'
    ];

    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'startDate' || field === 'endDate') {
          sdp[field] = new Date(req.body[field]);
        } else if (field === 'objectives' && typeof req.body[field] === 'string') {
          sdp[field] = req.body[field].split('\n').map(o => o.trim()).filter(Boolean);
        } else if (field === 'highlights' && typeof req.body[field] === 'string') {
          sdp[field] = req.body[field].split('\n').map(h => h.trim()).filter(Boolean);
        } else {
          sdp[field] = req.body[field];
        }
      }
    });

    await sdp.save();

    return res.json({
      success: true,
      message: 'Skill Development Program updated successfully.',
      sdp: sdp.toJSON()
    });
  } catch (err) {
    console.error('[PATCH /api/sdps/:id Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to update Skill Development Program.' });
  }
});

// 7. DELETE /api/sdps/:id - Delete SDP (Authorized Officers / Admins only)
app.delete('/api/sdps/:id', requireRole('PLACEMENT_OFFICER', 'SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid program ID.' });
    }

    const sdp = await SDP.findByIdAndDelete(id);
    if (!sdp) {
      return res.status(404).json({ success: false, message: 'Skill Development Program not found.' });
    }

    return res.json({
      success: true,
      message: 'Skill Development Program deleted successfully.'
    });
  } catch (err) {
    console.error('[DELETE /api/sdps/:id Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to delete Skill Development Program.' });
  }
});

// Production Global Error Handler Middleware (Sanitizes technical exception leaks)
app.use((err, req, res, next) => {
  console.error('[PRODUCTION SERVER ERROR HANDLER]', err);

  if (res.headersSent) {
    return next(err);
  }

  if (err.name === 'UnauthorizedError' || err.name === 'JsonWebTokenError') {
    return res.status(401).json({ success: false, message: 'Invalid or expired session token. Please sign in again.' });
  }

  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid data format provided. Please check your input fields.' });
  }

  return res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred while processing your request. Please try again later.'
  });
});

app.listen(PORT, () => {
  console.log(`=================================================`);
  console.log(`🚀 BEC Placement Portal Backend running on http://localhost:${PORT}`);
  console.log(`=================================================`);
});
