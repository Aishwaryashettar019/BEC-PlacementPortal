/**
 * BEC Placement Portal — Eligibility Utility
 * 
 * Single source of truth for student eligibility calculations
 * adhering to the BEC Placement Policy.
 */

// Helper: Auto-assign slot from CTC per BEC placement policy
export function getSlotFromCTC(ctc) {
  if (ctc >= 8) return { slot: 1, slotLabel: 'Super Dream' };
  if (ctc >= 5.5) return { slot: 2, slotLabel: 'Dream' };
  if (ctc >= 3.0) return { slot: 3, slotLabel: 'Standard' };
  return { slot: 4, slotLabel: 'Core / Product' };
}

// Backend Automatic Eligibility Engine (BEC Placement Policy)
export function calculateStudentEligibility(student, drive) {
  const reasons = [];

  if (!student || !drive) {
    return { isEligible: false, reasons: ['Student profile or drive details not available'] };
  }

  // 1. BEC Placement Policy: Backlogs Rule
  // "Students having backlog of 4 or more courses are not permitted to register for placement."
  const studentBacklogs = student.backlogs !== undefined ? parseInt(student.backlogs, 10) : (student.activeBacklogs || student.currentBacklogs || 0);
  if (studentBacklogs >= 4) {
    reasons.push(`BEC Policy: Students having 4 or more active backlogs are not permitted for campus placement (You have ${studentBacklogs} active backlogs).`);
  }

  // 2. Drive-Specific Backlog Limit
  const driveMaxBacklogs = drive.maxBacklogs !== undefined ? parseInt(drive.maxBacklogs, 10) : (drive.maximumBacklogs !== undefined ? parseInt(drive.maximumBacklogs, 10) : 0);
  if (studentBacklogs > driveMaxBacklogs) {
    reasons.push(`Drive backlog limit: Maximum allowed is ${driveMaxBacklogs} backlog(s) (You have ${studentBacklogs}).`);
  }

  // 3. BEC Placement Policy: Slot De-registration and Upgrade Rules
  const pStatus = (student.placementStatus || '').toUpperCase();
  const isPlaced = ['PLACED', 'SELECTED', 'OFFER_RECEIVED', 'SELECTED / OFFER RECEIVED'].some(s => pStatus.includes(s));

  if (isPlaced) {
    const placedPkg = parseFloat(student.placedPackage) || 0;
    const placedSlot = student.placedSlot || (placedPkg >= 8 ? 1 : placedPkg >= 5.5 ? 2 : placedPkg >= 3.0 ? 3 : (placedPkg > 0 ? 4 : 0));
    const driveSlot = parseInt(drive.slot, 10) || (drive.packageLpa >= 8 ? 1 : drive.packageLpa >= 5.5 ? 2 : drive.packageLpa >= 3.0 ? 3 : 4);

    if (placedSlot === 1) {
      // Slot 1 (Super Dream): "students selected in this slot will be de-registered from rest of the placement process."
      reasons.push(`BEC Policy: You are placed in Slot 1 Super Dream (${student.placedCompany || 'Offer Received'} · ₹${placedPkg} LPA) and de-registered from all remaining placement drives.`);
    } else if (placedSlot === 2) {
      // Slot 2 (Dream): "If a student gets selected in slot-2, he/she will be eligible for higher priority slots."
      if (driveSlot !== 1 && driveSlot !== 4) {
        reasons.push(`BEC Policy: You are placed in Slot 2 Dream (${student.placedCompany || 'Offer Received'} · ₹${placedPkg} LPA). You can only apply for higher priority Slot 1 (Super Dream) drives.`);
      }
    } else if (placedSlot === 3) {
      // Slot 3 (Standard): "If a student gets selected in slot-3, he/she will be eligible for higher priority slots."
      if (driveSlot !== 1 && driveSlot !== 2 && driveSlot !== 4) {
        reasons.push(`BEC Policy: You are placed in Slot 3 Standard (${student.placedCompany || 'Offer Received'} · ₹${placedPkg} LPA). You can only apply for higher priority Slot 1 or Slot 2 drives.`);
      }
    } else if (placedSlot === 4) {
      // Slot 4: Core / Product Company Offer (Any CTC)
      if (drive.packageLpa && drive.packageLpa <= placedPkg) {
        reasons.push(`BEC Policy: You are already placed in Core/Product at ${student.placedCompany || 'Recruiter'} (₹${placedPkg} LPA). You can only apply to offers with higher CTC.`);
      }
    }
  }

  // 4. Minimum CGPA Check
  const minCgpa = drive.minCgpa !== undefined ? parseFloat(drive.minCgpa) : (drive.minimumCGPA !== undefined ? parseFloat(drive.minimumCGPA) : 0);
  const studentCgpa = student.cgpa !== undefined ? parseFloat(student.cgpa) : 0;
  if (studentCgpa < minCgpa) {
    reasons.push(`CGPA requirement not met: Minimum ${minCgpa.toFixed(2)} required (Your CGPA: ${studentCgpa.toFixed(2)}).`);
  }

  // 5. Eligible Branches / Departments Check
  const branches = (drive.eligibleBranches && drive.eligibleBranches.length > 0) ? drive.eligibleBranches : (drive.eligibleDepartments || []);
  if (branches && branches.length > 0) {
    const isAll = branches.some(b => ['All', 'All Branches', 'All Departments'].includes(b));
    if (!isAll) {
      const studentDept = (student.department || student.branch || '').trim();
      const clean = str => str.toLowerCase().replace(/[^a-z0-9]/g, '');
      const sNorm = clean(studentDept);

      const isMatch = branches.some(b => {
        const bNorm = clean(b);
        return sNorm.includes(bNorm) || bNorm.includes(sNorm) ||
          (sNorm.includes('information') && (bNorm.includes('ise') || bNorm.includes('is'))) ||
          (sNorm.includes('computer') && (bNorm.includes('cse') || bNorm.includes('cs'))) ||
          (sNorm.includes('artificial') && (bNorm.includes('aiml') || bNorm.includes('ai'))) ||
          (sNorm.includes('electronics') && (bNorm.includes('ece') || bNorm.includes('ec'))) ||
          (sNorm.includes('electrical') && (bNorm.includes('eee') || bNorm.includes('ee'))) ||
          (sNorm.includes('mechanical') && (bNorm.includes('me'))) ||
          (sNorm.includes('civil') && (bNorm.includes('cv')));
      });

      if (!isMatch) {
        reasons.push(`Branch not eligible: ${studentDept || 'Unspecified'} is not in the eligible branches list.`);
      }
    }
  }

  // 6. Minimum 10th Percentage Check
  const min10 = parseFloat(drive.minTenthPercentage) || 0;
  if (min10 > 0) {
    const student10 = parseFloat(student.tenthPercentage) || 0;
    if (student10 < min10) {
      reasons.push(`10th percentage requirement not met: Minimum ${min10}% required (Yours: ${student10}%).`);
    }
  }

  // 7. Minimum 12th / Diploma Percentage Check
  const min12 = parseFloat(drive.minTwelfthPercentage) || 0;
  if (min12 > 0) {
    const student12 = Math.max(parseFloat(student.twelfthPercentage) || 0, parseFloat(student.diplomaPercentage) || 0);
    if (student12 < min12) {
      reasons.push(`12th/Diploma percentage requirement not met: Minimum ${min12}% required (Yours: ${student12}%).`);
    }
  }

  // 8. Passout Batch Check
  const driveYear = parseInt(drive.passoutYear || drive.graduationYear || drive.batch || drive.targetBatch, 10);
  if (driveYear) {
    const studentYear = parseInt(student.batch || student.passoutYear || student.graduationYear, 10);
    if (studentYear && studentYear !== driveYear) {
      reasons.push(`Target batch mismatch: Drive is for Batch ${driveYear} (Your batch: ${studentYear}).`);
    }
  }

  return {
    isEligible: reasons.length === 0,
    reasons
  };
}
