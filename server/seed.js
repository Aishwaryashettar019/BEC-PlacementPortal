import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import connectDB from './config/db.js';

import User from './models/User.js';
import Student from './models/Student.js';
import Admin from './models/Admin.js';
import AuthorizedStudent from './models/AuthorizedStudent.js';
import Company from './models/Company.js';
import PlacementDrive from './models/PlacementDrive.js';
import Application from './models/Application.js';
import Placement from './models/Placement.js';

dotenv.config();

async function runSeed() {
  console.log('--- DEVELOPMENT SEED SCRIPT STARTING ---');
  
  const connected = await connectDB();
  if (!connected) {
    console.error('❌ Cannot seed database. MongoDB connection failed.');
    process.exit(1);
  }

  try {
    // const adminEmail = process.env.SUPER_ADMIN_EMAIL || 'admin@placement.edu';
    // const adminPassword = process.env.SUPER_ADMIN_PASSWORD || 'SuperAdminSecretPass123!';
    const adminEmail = process.env.SUPER_ADMIN_EMAIL;
const adminPassword = process.env.SUPER_ADMIN_PASSWORD;

if (!adminEmail || !adminPassword) {
  throw new Error('SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be configured in .env');
}
    const superAdminHash = await bcrypt.hash(adminPassword, 10);

    // 1. Super Admin
    let superAdmin = await User.findOne({ email: adminEmail });
    if (!superAdmin) {
      superAdmin = await User.create({
        username: adminEmail.toLowerCase(),
        email: adminEmail,
        passwordHash: superAdminHash,
        name: 'Super Administrator',
        role: 'SUPER_ADMIN',
        accountStatus: 'ACTIVE',
        department: 'Placement Cell',
      });
      console.log(`[SEED] Created Super Admin user: ${adminEmail}`);
    } else {
      console.log(`[SEED] Super Admin user already exists: ${adminEmail}`);
    }

    let superAdminRecord = await Admin.findOne({ email: adminEmail });
    if (!superAdminRecord) {
      await Admin.create({
        userId: superAdmin._id,
        name: 'Super Administrator',
        email: adminEmail,
        role: 'SUPER_ADMIN',
        accountStatus: 'ACTIVE',
      });
      console.log(`[SEED] Created Super Admin record: ${adminEmail}`);
    }

    // 2. Placement Officer
    // const tpoEmail = 'tpo@placement.edu';
    // const tpoHash = await bcrypt.hash('TpoPass123!', 10);
    const tpoEmail = process.env.TPO_EMAIL;
const tpoPassword = process.env.TPO_PASSWORD;

if (!tpoEmail || !tpoPassword) {
  throw new Error('TPO_EMAIL and TPO_PASSWORD must be configured in .env');
}

const tpoHash = await bcrypt.hash(tpoPassword, 10);
    let tpoUser = await User.findOne({ email: tpoEmail });
    if (!tpoUser) {
      tpoUser = await User.create({
        username: tpoEmail.toLowerCase(),
        email: tpoEmail,
        passwordHash: tpoHash,
        name: 'Placement Officer',
        role: 'PLACEMENT_OFFICER',
        accountStatus: 'ACTIVE',
        department: 'Training & Placement',
      });
      console.log(`[SEED] Created Placement Officer user: ${tpoEmail}`);
    }

    let tpoRecord = await Admin.findOne({ email: tpoEmail });
    if (!tpoRecord) {
      await Admin.create({
        userId: tpoUser._id,
        name: 'Placement Officer',
        email: tpoEmail,
        role: 'PLACEMENT_OFFICER',
        accountStatus: 'ACTIVE',
      });
    }

    // 3. Authorized Students — Real students are imported via Excel import, no dummy students seeded.

    // 4. Sample Companies (Dev Data)
    const sampleCompanies = [
      { companyName: 'Google', website: 'https://google.com', industry: 'Technology', location: 'Bengaluru', recruiterName: 'Tech Recruiter', recruiterEmail: 'campus@google.com', isActive: true },
      { companyName: 'Microsoft', website: 'https://microsoft.com', industry: 'Software', location: 'Bengaluru', recruiterName: 'University Recruiter', recruiterEmail: 'careers@microsoft.com', isActive: true },
      { companyName: 'TCS', website: 'https://tcs.com', industry: 'IT Services', location: 'Bengaluru', recruiterName: 'Campus Lead', recruiterEmail: 'campus@tcs.com', isActive: true }
    ];

    const companyDocs = [];
    for (const comp of sampleCompanies) {
      const doc = await Company.findOneAndUpdate(
        { companyName: comp.companyName },
        comp,
        { upsert: true, new: true }
      );
      companyDocs.push(doc);
    }
    console.log(`[SEED] Seeded ${companyDocs.length} Companies.`);

    // 5. Sample Placement Drives (Dev Data)
    const sampleDrives = [
      {
        companyId: companyDocs[0]._id,
        companyName: companyDocs[0].companyName,
        jobRole: 'Software Engineer',
        jobDescription: 'Frontend & Backend Systems Engineering',
        ctc: 24,
        packageLpa: 24,
        location: 'Bengaluru',
        driveDate: '2026-09-15',
        applicationDeadline: '2026-09-10',
        eligibleDepartments: ['Computer Science & Engineering', 'Information Science & Engineering'],
        minimumCGPA: 7.5,
        maximumBacklogs: 0,
        requiredSkills: ['React', 'Node.js', 'MongoDB', 'Data Structures'],
        graduationYear: 2026,
        vacancies: 5,
        selectionProcess: ['Online Test', 'Technical Interview', 'HR Interview'],
        status: 'OPEN',
        createdBy: tpoUser._id,
      },
      {
        companyId: companyDocs[1]._id,
        companyName: companyDocs[1].companyName,
        jobRole: 'Cloud Solution Engineer',
        jobDescription: 'Azure Cloud Architecture & DevOps',
        ctc: 20,
        packageLpa: 20,
        location: 'Bengaluru',
        driveDate: '2026-10-01',
        applicationDeadline: '2026-09-25',
        eligibleDepartments: ['Computer Science & Engineering', 'Information Science & Engineering', 'Electronics & Communication'],
        minimumCGPA: 7.0,
        maximumBacklogs: 1,
        requiredSkills: ['C#', 'Azure', 'Networking', 'Python'],
        graduationYear: 2026,
        vacancies: 8,
        selectionProcess: ['Online Assessment', 'Technical Round', 'HR Round'],
        status: 'OPEN',
        createdBy: tpoUser._id,
      }
    ];

    for (const drive of sampleDrives) {
      await PlacementDrive.findOneAndUpdate(
        { companyName: drive.companyName, jobRole: drive.jobRole },
        drive,
        { upsert: true, new: true }
      );
    }
    console.log(`[SEED] Seeded Placement Drives.`);

    console.log('✅ Development seed process completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error during development seed:', err);
    process.exit(1);
  }
}

runSeed();
