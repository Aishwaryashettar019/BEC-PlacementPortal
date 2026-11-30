import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import SDPCard from '../components/SDPCard';
import {
  GraduationCap, BarChart3, ArrowRight, CheckCircle2,
  Building2, TrendingUp, Users, Award, Briefcase, LogIn,
  UserPlus, Bell, Star, ShieldCheck, MapPin, Mail, Phone, Calendar,
  Menu, X, ExternalLink, ChevronRight, FileSpreadsheet, BookOpen, Sparkles
} from 'lucide-react';

const RECRUITERS = [
  { name: 'TCS (Tata Consultancy Services)', category: 'IT & Services', logo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120' },
  { name: 'Infosys Limited', category: 'Software & Consulting', logo: 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=120' },
  { name: 'Wipro Technologies', category: 'Enterprise Tech', logo: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=120' },
  { name: 'Accenture India', category: 'Global Consulting', logo: 'https://images.unsplash.com/photo-1572021335469-31706a17aaef?w=120' },
  { name: 'Cognizant (CTS)', category: 'Digital Solutions', logo: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=120' },
  { name: 'L&T Technology Services', category: 'Core Engineering', logo: 'https://images.unsplash.com/photo-1541888946425-d0fbb186a5b3?w=120' },
];

const ANNOUNCEMENTS = [
  {
    id: 1,
    date: 'Aug 22, 2026',
    title: 'Registration Open for Batch 2028 Campus Placement Drives',
    desc: 'All final year BE students (CSE, ISE, AIML, ECE, EEE, ME, CV, BT) are requested to verify their profiles, 10th/12th percentages, and BE CGPA in the student directory before drive applications open.',
    tag: 'Important Notice'
  },
  {
    id: 2,
    date: 'Aug 18, 2026',
    title: 'Pre-Placement Technical & Aptitude Bootcamps Announced',
    desc: 'Training & Placement Office in association with department coordinators is organizing 4-week intensive DSA, Aptitude, and Communication workshops in the Placement Seminar Hall.',
    tag: 'Training'
  },
  {
    id: 3,
    date: 'Aug 10, 2026',
    title: 'TCS NQT & On-Campus Recruitment Drive Preparation',
    desc: 'Mock online assessment schedules and syllabus details have been uploaded to the portal for eligible candidates with CGPA >= 6.0 and zero active backlogs.',
    tag: 'Drive Update'
  }
];

export default function LandingPage({ onGetStarted, onLoginClick, user, onGoToDashboard, onViewAllSDP, onViewSDPDetails }) {
  const [liveStats, setLiveStats] = useState(null);
  const [drives, setDrives] = useState([]);
  const [sdps, setSdps] = useState([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);

  useEffect(() => {
    api.getAnalytics().then(r => { if (r.success) setLiveStats(r.stats); }).catch(() => {});
    api.getDrives().then(r => { if (r.success) setDrives(r.drives || []); }).catch(() => {});
    api.getSDPs({ sort: 'smart' }).then(r => { if (r.success) setSdps(r.sdps || []); }).catch(() => {});
  }, []);

  const scrollToSection = (id) => {
    setActiveSection(id);
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">

      {/* ── 1. HEADER REDESIGN ── */}
      {/* Clean Single Institutional Header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          
          {/* LEFT: Official Logo & Institutional Name */}
          <div className="flex items-center gap-3.5">
            <img
              src="/bec_logo_emblem.png"
              alt="Basaveshwar Engineering College Logo"
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain flex-shrink-0"
            />
            <div>
              <h1 className="text-base sm:text-lg font-black text-[#1E3A5F] tracking-tight leading-snug">
                Basaveshwar Engineering College, Bagalkote
              </h1>
              <p className="text-2xs sm:text-xs font-semibold text-slate-600 leading-tight mt-0.5">
                Autonomous College · NAAC 'A' Grade · VTU Affiliated · AICTE Approved · ESTD 1963
              </p>
            </div>
          </div>

          {/* RIGHT: Login Action Buttons */}
          <div className="hidden lg:flex items-center gap-2 flex-shrink-0">
            {user ? (
              <button
                onClick={() => onGoToDashboard && onGoToDashboard()}
                className="px-4 py-1.5 rounded-md text-xs font-bold text-white bg-[#1E3A5F] hover:bg-[#0F172A] transition-colors flex items-center gap-2 shadow-xs border border-amber-400/40 cursor-pointer"
              >
                <GraduationCap className="w-4 h-4 text-amber-400" />
                <span>Return to Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
              </button>
            ) : (
              <>
                <button
                  onClick={() => onLoginClick && onLoginClick('student')}
                  className="px-3.5 py-1.5 rounded-md text-xs font-bold text-slate-700 hover:bg-slate-100 border border-slate-300 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 text-slate-600" />
                  Sign In
                </button>
                <button
                  onClick={() => onLoginClick && onLoginClick('student')}
                  className="px-3.5 py-1.5 rounded-md text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-600 transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Student Portal
                </button>
                <button
                  onClick={() => onLoginClick && onLoginClick('admin')}
                  className="px-3.5 py-1.5 rounded-md text-xs font-bold text-white bg-[#1E3A5F] hover:bg-[#0F172A] transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  TPO / Officer Login
                </button>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-md hover:bg-slate-100 text-slate-800"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </header>

      {/* Clean Navigation Bar Below Header */}
      <nav className="bg-[#1E3A5F] text-white sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto px-4 h-12 flex items-center justify-between">
          <div className="hidden lg:flex items-center space-x-1">
            {[
              { id: 'home', label: 'Home' },
              { id: 'placements', label: 'Placements' },
              { id: 'sdp-section', label: 'SDP Trainings' },
              { id: 'recruiters', label: 'Recruiters' },
              { id: 'students', label: 'Students' },
              { id: 'training', label: 'Training' },
              { id: 'announcements', label: 'Announcements' },
              { id: 'leadership', label: 'Leadership & TPO' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => scrollToSection(tab.id)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
                  activeSection === tab.id
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-2xs font-bold text-amber-300 uppercase tracking-widest hidden sm:block">
            Training & Placement Office (TPO)
          </div>

          <div className="lg:hidden flex items-center justify-between w-full">
            <span className="text-xs font-bold text-amber-300">Navigation Menu</span>
            <span className="text-2xs text-slate-300">Bagalkote, Karnataka</span>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#0F172A] border-t border-slate-700 px-4 py-4 space-y-2 animate-fadeIn">
            {[
              { id: 'home', label: 'Home' },
              { id: 'placements', label: 'Placement Opportunities' },
              { id: 'sdp-section', label: 'SDP Trainings' },
              { id: 'recruiters', label: 'Recruiter Partners' },
              { id: 'students', label: 'Student Portal' },
              { id: 'training', label: 'Training & Skill Cell' },
              { id: 'announcements', label: 'Latest Announcements' },
              { id: 'leadership', label: 'Leadership & TPO' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => scrollToSection(tab.id)}
                className="w-full text-left px-3 py-2 rounded-md text-xs font-bold text-slate-200 hover:bg-white/10"
              >
                {tab.label}
              </button>
            ))}

            <div className="pt-3 border-t border-slate-700 grid grid-cols-2 gap-2">
              {user ? (
                <button
                  onClick={() => { setMobileMenuOpen(false); onGoToDashboard && onGoToDashboard(); }}
                  className="col-span-2 w-full px-3 py-2 rounded-md text-xs font-bold text-white bg-[#1E3A5F] border border-amber-400/40 text-center flex items-center justify-center gap-2 cursor-pointer"
                >
                  <GraduationCap className="w-4 h-4 text-amber-400" />
                  <span>Return to Dashboard</span>
                </button>
              ) : (
                <>
                  <button
                    onClick={() => { setMobileMenuOpen(false); onLoginClick && onLoginClick('student'); }}
                    className="w-full px-3 py-2 rounded-md text-xs font-bold text-slate-950 bg-amber-500 text-center cursor-pointer"
                  >
                    Student Portal
                  </button>
                  <button
                    onClick={() => { setMobileMenuOpen(false); onLoginClick && onLoginClick('admin'); }}
                    className="w-full px-3 py-2 rounded-md text-xs font-bold text-white bg-slate-800 border border-slate-600 text-center cursor-pointer"
                  >
                    TPO Officer
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* ── 2. HERO SECTION ── */}
      <section id="home" className="relative bg-[#0F172A] text-white min-h-[500px] max-h-[550px] flex items-center justify-center overflow-hidden">
        {/* Campus Background Image with Moderate Navy Overlay */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: 'url("/bec_auditorium_hall.png")' }}
        />
        <div className="absolute inset-0 bg-[#0F172A]/80 backdrop-brightness-90" />

        <div className="relative max-w-4xl mx-auto px-4 py-12 text-center space-y-5">
          {/* Small Badge */}
          <div className="inline-flex items-center gap-2 bg-amber-500/20 border border-amber-400/40 px-3.5 py-1 rounded-full text-2xs font-extrabold text-amber-300 tracking-widest uppercase">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            OFFICIAL PLACEMENT PORTAL
          </div>

          {/* Main Heading */}
          <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight drop-shadow-md">
            Building Careers Through<br />
            <span className="text-amber-400">Campus Placements</span>
          </h2>

          {/* Supporting Text */}
          <p className="text-sm sm:text-base text-slate-200 max-w-2xl mx-auto leading-relaxed font-normal">
            Official placement platform of Basaveshwar Engineering College, Bagalkote, connecting students with recruiters, placement opportunities, training programs, and career resources.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            {user ? (
              <button
                onClick={() => onGoToDashboard && onGoToDashboard()}
                className="w-full sm:w-auto px-6 py-3 rounded-md text-xs font-black text-white bg-[#1E3A5F] hover:bg-[#0F172A] border border-amber-400/50 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <GraduationCap className="w-4 h-4 text-amber-400" />
                <span>Return to Dashboard</span>
                <ArrowRight className="w-4 h-4 text-slate-300" />
              </button>
            ) : (
              <>
                <button
                  onClick={() => onLoginClick && onLoginClick('student')}
                  className="w-full sm:w-auto px-6 py-3 rounded-md text-xs font-black text-slate-950 bg-amber-500 hover:bg-amber-400 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Student Portal Sign In
                </button>
                <button
                  onClick={() => onLoginClick && onLoginClick('admin')}
                  className="w-full sm:w-auto px-6 py-3 rounded-md text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/30 transition-all flex items-center justify-center gap-2 backdrop-blur-xs cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  TPO / Officer Portal Sign In
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ── 3. STATISTICS SECTION (Zero-Safe & Data-Driven) ── */}
      <section className="bg-white border-b border-slate-200 py-8 shadow-xs">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 text-center">
            
            {/* Stat 1: Registered Students */}
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-3xl sm:text-4xl font-black text-[#1E3A5F]">
                {liveStats?.totalStudents || 605}
              </p>
              <p className="text-xs font-bold text-slate-600 uppercase tracking-wider mt-1">
                Students Registered
              </p>
            </div>

            {/* Stat 2: Active Recruiters */}
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-3xl sm:text-4xl font-black text-[#1E3A5F]">
                8+
              </p>
              <p className="text-xs font-bold text-slate-600 uppercase tracking-wider mt-1">
                Recruitment Partners
              </p>
            </div>

            {/* Stat 3: Engineering Departments */}
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-3xl sm:text-4xl font-black text-[#1E3A5F]">
                8
              </p>
              <p className="text-xs font-bold text-slate-600 uppercase tracking-wider mt-1">
                Academic Branches
              </p>
            </div>

            {/* Stat 4: Placement Status Placeholder (Zero-safe) */}
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col justify-center items-center">
              {liveStats?.highestPackage && liveStats.highestPackage > 0 ? (
                <>
                  <p className="text-3xl sm:text-4xl font-black text-amber-600">
                    ₹{liveStats.highestPackage} LPA
                  </p>
                  <p className="text-xs font-bold text-slate-600 uppercase tracking-wider mt-1">Highest Package</p>
                </>
              ) : (
                <>
                  <p className="text-xs font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
                    Batch 2028 In Progress
                  </p>
                  <p className="text-2xs text-slate-500 mt-1 font-medium text-center">
                    Placement statistics will be updated by the TPO Department
                  </p>
                </>
              )}
            </div>

          </div>
        </div>
      </section>

      {/* ── 5. PLACEMENT OPPORTUNITIES SECTION ── */}
      <section id="placements" className="max-w-7xl mx-auto px-4 py-16 space-y-8">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#1E3A5F]">
            Placement Opportunities
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
            Current recruitment drives, skill development programs, and training initiatives for final year students.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          
          {/* Card 1: Live Placement Drives */}
          <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-4 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center text-amber-800 mb-3">
                <Briefcase className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#1E3A5F]">Campus Recruitment Drives</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Explore active drive listings with auto-checked CGPA, branch, and backlog eligibility rules.
              </p>
            </div>

            {drives.length > 0 ? (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <span className="text-2xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md inline-block">
                  {drives.length} Active Drives Listed
                </span>
                <button
                  onClick={() => onLoginClick && onLoginClick('student')}
                  className="w-full text-xs font-bold text-[#1E3A5F] hover:text-amber-700 flex items-center justify-between pt-1"
                >
                  <span>View Drive Listings</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs text-slate-500 italic">No upcoming placement drives currently scheduled.</p>
              </div>
            )}
          </div>

          {/* Card 2: Recruiter Companies */}
          <div id="recruiters" className="bg-white rounded-lg border border-slate-200 p-6 space-y-4 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-800 mb-3">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#1E3A5F]">Recruiter Companies</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Leading IT enterprises, product companies, and core engineering firms recruiting from BEC.
              </p>
            </div>
            <div className="pt-2 border-t border-slate-100">
              <button
                onClick={() => scrollToSection('recruiter-grid')}
                className="w-full text-xs font-bold text-[#1E3A5F] hover:text-amber-700 flex items-center justify-between pt-1"
              >
                <span>View Partner Companies</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Card 3: Training & Skill Development */}
          <div id="training" className="bg-white rounded-lg border border-slate-200 p-6 space-y-4 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-800 mb-3">
                <BookOpen className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#1E3A5F]">Training & Skill Cell</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Structured pre-placement training covering Data Structures, Quantitative Aptitude, and GDs.
              </p>
            </div>
            <div className="pt-2 border-t border-slate-100">
              <span className="text-2xs font-extrabold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md">
                Ongoing Bootcamps
              </span>
            </div>
          </div>

        </div>
      </section>

      {/* ── NEW: SKILL DEVELOPMENT PROGRAMS (SDP) SECTION ── */}
      <section id="sdp-section" className="bg-gradient-to-br from-slate-900 to-[#0F172A] border-y border-slate-800 py-16">
        <div className="max-w-7xl mx-auto px-4 space-y-8">
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-amber-400/10 text-amber-300 border border-amber-400/30 mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Training &amp; Placement Cell Initiatives</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Skill Development Programs
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 font-medium mt-1 max-w-xl">
                Industry-aligned workshops, technical bootcamps, and career readiness training organized at BEC for engineering students.
              </p>
            </div>

            {sdps.length > 0 && (
              <button
                onClick={() => onViewAllSDP && onViewAllSDP()}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-white bg-amber-500 hover:bg-amber-400 transition-colors shadow-md cursor-pointer flex-shrink-0"
              >
                <span>View All SDPs</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* SDP Cards */}
          {sdps.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <div className="w-14 h-14 mx-auto rounded-full bg-slate-800 flex items-center justify-center">
                <GraduationCap className="w-7 h-7 text-slate-500" />
              </div>
              <p className="text-sm text-slate-400 font-medium">No skill development programs published at this time.</p>
              <p className="text-xs text-slate-500">Check back soon for upcoming training initiatives.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {sdps.slice(0, 6).map((sdp) => (
                <SDPCard
                  key={sdp.id || sdp._id}
                  sdp={sdp}
                  onViewDetails={(s) => {
                    const id = s._id || s.id;
                    if (onViewSDPDetails) onViewSDPDetails(id);
                  }}
                />
              ))}
            </div>
          )}

          {/* View All button at bottom if more than 3 programs */}
          {sdps.length > 3 && (
            <div className="text-center pt-2">
              <button
                onClick={() => onViewAllSDP && onViewAllSDP()}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-xs font-bold text-[#1E3A5F] bg-white hover:bg-slate-100 transition-colors shadow-md cursor-pointer"
              >
                <GraduationCap className="w-4 h-4 text-[#1E3A5F]" />
                <span>View All {sdps.length} Skill Development Programs</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ── 6. LATEST ANNOUNCEMENTS SECTION ── */}
      <section id="announcements" className="bg-slate-100 border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#1E3A5F]">
                Latest Announcements
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                Official notices and updates from the Training & Placement Department.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {ANNOUNCEMENTS.map(item => (
              <div key={item.id} className="bg-white rounded-lg border border-slate-200 p-5 space-y-3 shadow-xs flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-2xs">
                    <span className="font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                      {item.tag}
                    </span>
                    <span className="font-semibold text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {item.date}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#1E3A5F] leading-snug">{item.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
                <button
                  onClick={() => setSelectedAnnouncement(item)}
                  className="text-xs font-bold text-[#1E3A5F] hover:text-amber-700 flex items-center gap-1 pt-2 border-t border-slate-100"
                >
                  View Details <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 7. RECRUITERS GRID ── */}
      <section id="recruiter-grid" className="max-w-7xl mx-auto px-4 py-16 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-black text-[#1E3A5F]">
            Major Recruitment Partners
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 font-medium">
            Renowned corporate recruiters hiring engineering graduates from Basaveshwar Engineering College.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {RECRUITERS.map((r, i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-lg p-4 text-center space-y-2 shadow-xs hover:border-amber-400 transition-colors">
              <div className="w-12 h-12 mx-auto rounded-md bg-slate-50 border border-slate-100 flex items-center justify-center p-2">
                <Building2 className="w-6 h-6 text-[#1E3A5F]" />
              </div>
              <p className="text-xs font-bold text-[#1E3A5F] truncate">{r.name}</p>
              <p className="text-2xs text-slate-500 font-medium">{r.category}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── LEADERSHIP & TPO SECTION ── */}
      <section id="leadership" className="bg-white border-t border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4">
          <div className="card overflow-hidden border border-slate-200 bg-slate-50 shadow-xs">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              
              {/* Dean Photo */}
              <div className="lg:col-span-5 relative bg-slate-200 flex items-center justify-center p-4">
                <img
                  src="/dr_sg_kambalimath_dean.png"
                  alt="Dr. S. G. Kambalimath, Dean - Career Guidance and Placement"
                  className="w-full h-auto max-h-[360px] object-cover rounded-lg shadow-xs"
                />
              </div>

              {/* Leadership Text */}
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-4">
                <div className="inline-flex items-center gap-2 text-2xs font-extrabold uppercase tracking-wider text-amber-800 bg-amber-100 border border-amber-200 px-3 py-1 rounded-full w-fit">
                  Placement Cell Leadership
                </div>
                
                <h3 className="text-2xl font-black text-[#1E3A5F]">
                  Dr. S. G. Kambalimath
                </h3>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Dean — Career Guidance & Placement Department
                </p>

                <p className="text-xs text-slate-700 leading-relaxed border-l-4 border-amber-500 pl-4 py-1.5 bg-white rounded-r-md">
                  "Our Placement Office at Basaveshwar Engineering College Bagalkote is dedicated to training high-caliber engineers equipped with technical depth, analytical capability, and corporate aptitude."
                </p>

                <div className="grid grid-cols-2 gap-3 text-xs text-slate-700 pt-1 font-medium">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>Aptitude & Technical Bootcamps</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>Soft Skills & GD Practice</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>Mock Technical Interviews</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>On-Campus Drive Execution</span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="bg-[#0F172A] text-white py-12 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-12 gap-8 mb-8">
          
          <div className="md:col-span-6 space-y-3">
            <div className="flex items-center gap-3">
              <img
                src="/bec_logo_emblem.png"
                alt="BEC Logo"
                className="w-10 h-10 object-contain bg-white rounded-lg p-1"
              />
              <div>
                <p className="text-sm font-black text-white">Basaveshwar Engineering College (Autonomous)</p>
                <p className="text-xs text-slate-400">Bagalkote - 587102, Karnataka, India · ESTD 1963</p>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-lg">
              Autonomous College under B.V.V. Sangha. Permanently affiliated to Visvesvaraya Technological University (VTU), Belagavi. Recognized by AICTE, New Delhi & Accredited by NAAC with 'A' Grade (2024–2029).
            </p>
          </div>

          <div className="md:col-span-6 space-y-2 text-xs text-slate-300 flex flex-col justify-center">
            <p className="font-bold text-amber-400 text-sm mb-1">Career Guidance & Placement Department</p>
            <p className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-amber-400" /> S. Nijalingappa Vidyanagar, Bagalkote - 587102</p>
            <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-amber-400" /> +91 8354 237200 / TPO Placement Desk</p>
            <p className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-amber-400" /> placement@becbgk.edu / tpo.bec@gmail.com</p>
          </div>

        </div>

        <div className="max-w-7xl mx-auto px-4 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-2xs text-slate-500 gap-2">
          <p>© 2026 Basaveshwar Engineering College · Training & Placement Cell. All rights reserved.</p>
          <p>Autonomous Institution under B.V.V. Sangha, Bagalkote</p>
        </div>
      </footer>

      {/* Announcement Details Modal */}
      {selectedAnnouncement && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-lg max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-2xs font-extrabold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-md">
                {selectedAnnouncement.tag}
              </span>
              <button
                onClick={() => setSelectedAnnouncement(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <p className="text-2xs text-slate-400 font-semibold">{selectedAnnouncement.date}</p>
              <h3 className="text-base font-bold text-[#1E3A5F] mt-1">{selectedAnnouncement.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed mt-3">{selectedAnnouncement.desc}</p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedAnnouncement(null)}
                className="btn btn-secondary btn-sm"
              >
                Close Notice
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
