// =====================================================================
// BEC Placement Portal — Authentic Institutional Data
// Basaveshwar Engineering College (Autonomous), Bagalkote - 587102
// B. V. V. Sangha  |  ESTD: 1963  |  NAAC 'A' Grade 2024-2029
// =====================================================================

export const becDepartments = [
  "Electronics & Communication Engineering",   // EC
  "Computer Science & Engineering",             // CS
  "Information Science & Engineering",          // IS
  "Artificial Intelligence & Machine Learning", // AIML
  "Mechanical Engineering",                     // ME
  "Electrical & Electronics Engineering",       // EE
  "Civil Engineering",                          // CV / Civil
  "Biotechnology",                              // BT
  "Industrial & Production Engineering",        // IPE
  "Electronics & Computer Engineering"          // E&CE
];

// =====================================================================
// REAL 2026 BATCH — DEPARTMENT-WISE PLACEMENT STATISTICS
// Source: Official BEC Placement Cell Chart (uploaded by institution)
// =====================================================================
export const bec2026BatchStats = {
  batch: 2026,
  totalEligible: 670,
  totalPlaced: 332,
  totalOffers: 450,
  placementRate: ((332 / 670) * 100).toFixed(1),   // ≈ 49.6 %
  departments: [
    { code: "EC",  name: "Electronics & Communication Engineering",   eligible: 121, placed: 60,  offers: 87  },
    { code: "CS",  name: "Computer Science & Engineering",            eligible: 116, placed: 65,  offers: 99  },
    { code: "IS",  name: "Information Science & Engineering",         eligible: 110, placed: 50,  offers: 70  },
    { code: "AIML",name: "Artificial Intelligence & Machine Learning",eligible:  52, placed: 22,  offers: 31  },
    { code: "ME",  name: "Mechanical Engineering",                    eligible:  49, placed: 32,  offers: 40  },
    { code: "EE",  name: "Electrical & Electronics Engineering",      eligible:  55, placed: 30,  offers: 44  },
    { code: "BT",  name: "Biotechnology",                             eligible:  13, placed:  0,  offers:  0  },
    { code: "CV",  name: "Civil Engineering",                         eligible:  79, placed: 41,  offers: 47  },
    { code: "MCA", name: "MCA",                                       eligible:  39, placed:  3,  offers:  3  },
    { code: "MBA", name: "MBA",                                       eligible:  36, placed: 29,  offers: 29  }
  ]
};

// =====================================================================
// ADMIN / TPO ACCOUNT  (Do NOT invent names — will be updated by admin)
// =====================================================================
export const initialUsers = [
  {
    id: "usr_admin",
    name: "TPO Officer — BEC Bagalkote",
    email: "tpo@bec.ac.in",
    role: "admin",
    department: "Training & Placement Cell",
    phone: "",
    avatar: "/bec_official_logo.png"
  }
  // Student records are imported via CSV/JSON bulk importer.
  // DO NOT add dummy/invented student records here.
];

// =====================================================================
// PLACEMENT DRIVES  (seed with generic examples; TPO adds real drives)
// =====================================================================
export const initialDrives = [
  {
    id: "drv_001",
    companyName: "Google India",
    companyLogo: "https://upload.wikimedia.org/wikipedia/commons/2/2f/Google_2015_logo.svg",
    jobTitle: "Software Development Engineer (SDE-1)",
    jobRole: "Full Time",
    packageLpa: 24.0,
    location: "Bengaluru / Hyderabad",
    deadline: "2026-09-15",
    driveDate: "2026-09-20",
    minCgpa: 8.5,
    maxBacklogs: 0,
    passoutYear: 2028,
    graduationYear: 2028,
    slot: 1,
    slotLabel: "Super Dream",
    minTenthPercentage: 70,
    minTwelfthPercentage: 70,
    eligibleBranches: [
      "Information Science & Engineering",
      "Computer Science & Engineering",
      "Artificial Intelligence & Machine Learning"
    ],
    description: "Google India campus drive for BEC Bagalkote engineering students. SDE roles focusing on scalable cloud microservices, ML pipelines, and high-performance algorithms.",
    selectionProcess: [
      "Online Coding Challenge (LeetCode Medium-Hard)",
      "Technical Round 1 (DS & Algorithms)",
      "Technical Round 2 (System Architecture)",
      "HR / Googliness Assessment"
    ],
    status: "Active",
    postedDate: "2026-08-10"
  },
  {
    id: "drv_002",
    companyName: "TCS (Tata Consultancy Services)",
    companyLogo: "https://upload.wikimedia.org/wikipedia/commons/b/b1/Tata_Consultancy_Services_Logo.svg",
    jobTitle: "Digital & Ninja Systems Engineer",
    jobRole: "Full Time",
    packageLpa: 7.5,
    location: "Pan India",
    deadline: "2026-09-10",
    driveDate: "2026-09-14",
    minCgpa: 6.5,
    maxBacklogs: 1,
    passoutYear: 2028,
    graduationYear: 2028,
    slot: 2,
    slotLabel: "Dream",
    minTenthPercentage: 60,
    minTwelfthPercentage: 60,
    eligibleBranches: [
      "Information Science & Engineering",
      "Computer Science & Engineering",
      "Artificial Intelligence & Machine Learning",
      "Electronics & Communication Engineering",
      "Electrical & Electronics Engineering",
      "Mechanical Engineering",
      "Civil Engineering"
    ],
    description: "TCS National Qualifier Test (NQT) campus drive at Basaveshwar Engineering College Bagalkote. High scorers get upgraded to TCS Digital (7.5 LPA).",
    selectionProcess: [
      "TCS NQT Cognitive & Technical Assessment",
      "Technical Interview",
      "Managerial & HR Round"
    ],
    status: "Active",
    postedDate: "2026-08-01"
  },
  {
    id: "drv_003",
    companyName: "Bosch Global Software",
    companyLogo: "https://upload.wikimedia.org/wikipedia/commons/1/16/Bosch-logo.svg",
    jobTitle: "Embedded & Automotive Software Engineer",
    jobRole: "Full Time",
    packageLpa: 8.0,
    location: "Bengaluru / Coimbatore",
    deadline: "2026-09-05",
    driveDate: "2026-09-09",
    minCgpa: 7.0,
    maxBacklogs: 0,
    passoutYear: 2028,
    graduationYear: 2028,
    slot: 1,
    slotLabel: "Super Dream",
    minTenthPercentage: 65,
    minTwelfthPercentage: 65,
    eligibleBranches: [
      "Electronics & Communication Engineering",
      "Information Science & Engineering",
      "Computer Science & Engineering",
      "Artificial Intelligence & Machine Learning",
      "Mechanical Engineering"
    ],
    description: "Bosch campus recruitment for Automotive IoT, ECU Software development, Autonomous driving software, and Embedded C applications.",
    selectionProcess: [
      "Aptitude & Technical Domain Test",
      "Technical Interview",
      "HR Discussion"
    ],
    status: "Active",
    postedDate: "2026-08-05"
  },
  {
    id: "drv_004",
    companyName: "Infosys",
    companyLogo: "https://upload.wikimedia.org/wikipedia/commons/9/95/Infosys_logo.svg",
    jobTitle: "Power Programmer & Specialist Engineer",
    jobRole: "Full Time",
    packageLpa: 9.5,
    location: "Bengaluru / Mysuru",
    deadline: "2026-09-25",
    driveDate: "2026-10-02",
    minCgpa: 7.5,
    maxBacklogs: 0,
    passoutYear: 2028,
    graduationYear: 2028,
    slot: 1,
    slotLabel: "Super Dream",
    minTenthPercentage: 65,
    minTwelfthPercentage: 65,
    eligibleBranches: [
      "Information Science & Engineering",
      "Computer Science & Engineering",
      "Artificial Intelligence & Machine Learning",
      "Electronics & Communication Engineering"
    ],
    description: "Infosys HackWithInfy campus drive for specialized engineering roles. Hands-on coding proficiency in Java/Python/C++ required.",
    selectionProcess: [
      "HackWithInfy Coding Round",
      "Advanced Technical Interview",
      "HR Discussion"
    ],
    status: "Active",
    postedDate: "2026-08-15"
  },
  {
    id: "drv_005",
    companyName: "Wipro Technologies",
    companyLogo: "https://upload.wikimedia.org/wikipedia/commons/a/a0/Wipro_Primary_Logo_Color_RGB.svg",
    jobTitle: "Project Engineer (Elite NLTH)",
    jobRole: "Full Time",
    packageLpa: 4.5,
    location: "Bengaluru / Hyderabad / Pune",
    deadline: "2026-09-30",
    driveDate: "2026-10-08",
    minCgpa: 6.0,
    maxBacklogs: 1,
    passoutYear: 2028,
    graduationYear: 2028,
    slot: 3,
    slotLabel: "Standard",
    minTenthPercentage: 60,
    minTwelfthPercentage: 60,
    eligibleBranches: [
      "Information Science & Engineering",
      "Computer Science & Engineering",
      "Artificial Intelligence & Machine Learning",
      "Electronics & Communication Engineering",
      "Electrical & Electronics Engineering",
      "Mechanical Engineering",
      "Civil Engineering"
    ],
    description: "Wipro National Level Talent Hunt campus drive for engineering graduates. Open to multiple disciplines with foundational problem-solving and coding skills.",
    selectionProcess: [
      "Online Aptitude & Coding Test",
      "Business Discussion / Technical",
      "HR Interview"
    ],
    status: "Active",
    postedDate: "2026-08-18"
  },
  {
    id: "drv_006",
    companyName: "L&T Technology Services",
    companyLogo: "https://upload.wikimedia.org/wikipedia/commons/e/e5/L%26T_Technology_Services_logo.svg",
    jobTitle: "Core Embedded & Design Engineer",
    jobRole: "Full Time",
    packageLpa: 6.0,
    location: "Bengaluru / Mysuru",
    deadline: "2026-10-05",
    driveDate: "2026-10-12",
    minCgpa: 6.75,
    maxBacklogs: 0,
    passoutYear: 2028,
    graduationYear: 2028,
    slot: 4,
    slotLabel: "Core / Product",
    minTenthPercentage: 65,
    minTwelfthPercentage: 65,
    eligibleBranches: [
      "Electronics & Communication Engineering",
      "Electrical & Electronics Engineering",
      "Mechanical Engineering",
      "Information Science & Engineering",
      "Computer Science & Engineering"
    ],
    description: "L&T Technology Services campus recruitment for Core and Product Engineering domains: Embedded Systems, Industrial Automation, and Mechanical CAD/CAE.",
    selectionProcess: [
      "Domain Specific Written Test",
      "Technical Interview (Panel)",
      "HR Interview"
    ],
    status: "Active",
    postedDate: "2026-08-20"
  }
];

export const initialApplications = [];

export const initialNotifications = [
  {
    id: "notif_001",
    title: "Google India SDE-1 Campus Drive — Batch 2028",
    message: "Google India is conducting campus placement for SDE-1 (24 LPA) for ISE, CSE, and AIML students with CGPA ≥ 8.5. Register on the portal before September 15, 2026.",
    date: "2026-08-10",
    type: "drive",
    target: "all"
  },
  {
    id: "notif_002",
    title: "TCS NQT Registration — Last Date September 10",
    message: "Reminder: Complete your TCS NQT application on the BEC Placement Portal before September 10, 2026. Eligible for all core engineering branches with CGPA ≥ 6.5.",
    date: "2026-08-15",
    type: "reminder",
    target: "all"
  }
];

