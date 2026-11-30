import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import SDPCard from '../components/SDPCard';
import {
  GraduationCap,
  Search,
  Filter,
  ArrowUpDown,
  Calendar,
  Sparkles,
  BookOpen,
  RefreshCw,
  ArrowLeft,
  LogIn,
  Home,
  Building,
  CheckCircle2,
  ChevronRight,
  Shield,
  Award
} from 'lucide-react';

export default function PublicSDPPage({ onNavigateHome, onNavigateLogin, onGoToDashboard, onViewSDPDetails }) {
  const { user, isOfficer } = useAuth();
  const [sdps, setSdps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all, upcoming, ongoing, completed
  const [sortBy, setSortBy] = useState('smart'); // smart, date_desc, date_asc
  const [departmentFilter, setDepartmentFilter] = useState('all');

  const loadSDPs = async () => {
    setLoading(true);
    try {
      const res = await api.getSDPs({
        sort: sortBy
      });
      if (res.success) {
        setSdps(res.sdps || []);
      }
    } catch (err) {
      console.error('Failed to load public SDPs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSDPs();
  }, [sortBy]);

  // Deep-linking: check query string for ?id= and navigate to /sdp/:id
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get('id');
    if (idParam) {
      handleOpenDetails({ _id: idParam });
    }
  }, []);

  // Unique departments for filter dropdown
  const departments = useMemo(() => {
    const set = new Set();
    sdps.forEach((s) => {
      if (s.organizingDepartment) set.add(s.organizingDepartment);
    });
    return Array.from(set);
  }, [sdps]);

  // Client-side filtering
  const filteredSDPs = useMemo(() => {
    return sdps.filter((sdp) => {
      // Status filter
      if (statusFilter !== 'all') {
        const sStatus = (sdp.status || '').toLowerCase();
        if (sStatus !== statusFilter.toLowerCase()) return false;
      }

      // Department filter
      if (departmentFilter !== 'all') {
        if (sdp.organizingDepartment !== departmentFilter) return false;
      }

      // Search query (title, resource person, description, venue, coordinator)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const titleMatch = (sdp.title || '').toLowerCase().includes(q);
        const descMatch = (sdp.description || '').toLowerCase().includes(q);
        const rpMatch = (sdp.resourcePerson || '').toLowerCase().includes(q);
        const venueMatch = (sdp.venue || '').toLowerCase().includes(q);
        const coordMatch = (sdp.coordinator || '').toLowerCase().includes(q);
        if (!titleMatch && !descMatch && !rpMatch && !venueMatch && !coordMatch) {
          return false;
        }
      }

      return true;
    });
  }, [sdps, statusFilter, departmentFilter, searchQuery]);

  // Counts for tabs
  const counts = useMemo(() => {
    return {
      all: sdps.length,
      upcoming: sdps.filter((s) => s.status === 'Upcoming').length,
      ongoing: sdps.filter((s) => s.status === 'Ongoing').length,
      completed: sdps.filter((s) => s.status === 'Completed').length
    };
  }, [sdps]);

  const handleOpenDetails = (sdp) => {
    const id = sdp._id || sdp.id;
    if (onViewSDPDetails) {
      onViewSDPDetails(id);
    } else {
      // Fallback: use pushState to navigate
      window.history.pushState({}, '', `/sdp/${id}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col justify-between">
      {/* ── Institutional Header ── */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          {/* Logo & Title */}
          <div
            className="flex items-center gap-3 cursor-pointer group"
            onClick={onNavigateHome}
            title="Return to Public Home"
          >
            <img
              src="/bec_logo_emblem.png"
              alt="Basaveshwar Engineering College Logo"
              className="w-10 h-10 sm:w-12 sm:h-12 object-contain flex-shrink-0 group-hover:scale-105 transition-transform"
            />
            <div>
              <h1 className="text-sm sm:text-base font-black text-[#1E3A5F] tracking-tight leading-snug">
                Basaveshwar Engineering College, Bagalkote
              </h1>
              <p className="text-[10px] sm:text-xs font-semibold text-slate-500 leading-tight">
                Placement & Training Cell · Skill Development Programs (SDP)
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={onNavigateHome}
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:text-[#1E3A5F] hover:bg-slate-100 transition-colors flex items-center gap-1.5 border border-slate-200 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5 text-[#1E3A5F]" />
              <span className="hidden sm:inline">Portal Home</span>
            </button>

            {user ? (
              <button
                onClick={onGoToDashboard}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-[#1E3A5F] hover:bg-[#0F172A] transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5 text-amber-400" />
                <span>My Dashboard</span>
              </button>
            ) : (
              <button
                onClick={onNavigateLogin}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-[#1E3A5F] hover:bg-[#0F172A] transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-400" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ── Main Content Container ── */}
      <main className="max-w-7xl mx-auto px-4 py-8 space-y-6 flex-1 w-full animate-fadeIn">
        {/* Breadcrumb navigation */}
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <button
            onClick={onNavigateHome}
            className="hover:text-[#1E3A5F] hover:underline cursor-pointer flex items-center gap-1"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>
          <span>/</span>
          <span className="text-slate-800 font-bold">Skill Development Programs (SDP)</span>
        </div>

        {/* Hero Section Banner */}
        <div
          className="card p-6 sm:p-8 border-l-4 relative overflow-hidden"
          style={{
            borderLeftColor: '#1E3A5F',
            background: 'linear-gradient(135deg, #FFFFFF 0%, #F1F5F9 100%)',
            borderTop: '1px solid #E2E8F0',
            borderRight: '1px solid #E2E8F0',
            borderBottom: '1px solid #E2E8F0',
            borderRadius: '16px'
          }}
        >
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100/80 text-amber-900 border border-amber-200">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>Institutional Skill Development & Capacity Building</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#1E3A5F] tracking-tight">
                Skill Development Programs (SDP)
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                Explore comprehensive skill enhancement initiatives, technical workshops, bootcamps, and industry-oriented training sessions organized at Basaveshwar Engineering College, Bagalkote. Designed to elevate practical knowledge and campus placement readiness.
              </p>
            </div>

            {/* Quick Stat Chips */}
            <div className="flex flex-wrap sm:flex-nowrap gap-3 self-stretch md:self-auto">
              <div className="bg-white px-4 py-3 rounded-xl border border-slate-200 shadow-2xs text-center flex-1 sm:flex-none min-w-[100px]">
                <p className="text-2xs font-extrabold text-slate-500 uppercase tracking-wider">Total Programs</p>
                <p className="text-xl font-black text-[#1E3A5F] mt-0.5">{counts.all}</p>
              </div>
              <div className="bg-white px-4 py-3 rounded-xl border border-blue-200 shadow-2xs text-center flex-1 sm:flex-none min-w-[100px]">
                <p className="text-2xs font-extrabold text-blue-600 uppercase tracking-wider">Upcoming</p>
                <p className="text-xl font-black text-blue-700 mt-0.5">{counts.upcoming}</p>
              </div>
              <div className="bg-white px-4 py-3 rounded-xl border border-slate-200 shadow-2xs text-center flex-1 sm:flex-none min-w-[100px]">
                <p className="text-2xs font-extrabold text-slate-600 uppercase tracking-wider">Completed</p>
                <p className="text-xl font-black text-slate-800 mt-0.5">{counts.completed}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="card p-4 space-y-3" style={{ border: '1px solid #E2E8F0', borderRadius: '12px', backgroundColor: '#FFFFFF' }}>
          {/* Status Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-100">
            {[
              { id: 'all', label: 'All Programs', count: counts.all },
              { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
              { id: 'ongoing', label: 'Ongoing Now', count: counts.ongoing },
              { id: 'completed', label: 'Completed', count: counts.completed }
            ].map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#1E3A5F] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                      isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search, Department, and Sort Controls */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
            {/* Search Box */}
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search programs by title, trainer, venue, or topics..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1E3A5F] focus:ring-1 focus:ring-[#1E3A5F] bg-white"
              />
            </div>

            {/* Department Filter */}
            <div className="md:col-span-3">
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="w-full py-2 px-3 rounded-lg border border-slate-200 text-xs text-slate-700 focus:outline-none focus:border-[#1E3A5F] bg-white cursor-pointer"
              >
                <option value="all">All Organizing Departments</option>
                {departments.map((dept, idx) => (
                  <option key={idx} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Dropdown */}
            <div className="md:col-span-3">
              <div className="relative">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-700 focus:outline-none focus:border-[#1E3A5F] bg-white cursor-pointer"
                >
                  <option value="smart">Upcoming & Active First</option>
                  <option value="date_desc">Date: Newest First</option>
                  <option value="date_asc">Date: Oldest First</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Content Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="card overflow-hidden space-y-3 bg-white"
                style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
              >
                <div className="skeleton w-full aspect-[16/9]" />
                <div className="p-4 space-y-2">
                  <div className="skeleton h-4 w-3/4 rounded" />
                  <div className="skeleton h-3 w-full rounded" />
                  <div className="skeleton h-3 w-1/2 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredSDPs.length === 0 ? (
          <div className="card p-12 text-center space-y-4 bg-white" style={{ border: '1px solid #E2E8F0', borderRadius: '12px' }}>
            <div className="w-16 h-16 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
              <BookOpen className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-800">No Skill Development Programs Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {searchQuery || statusFilter !== 'all' || departmentFilter !== 'all'
                  ? 'No programs matched your current search filters. Try adjusting your query or resetting filters.'
                  : 'Currently no programs are scheduled. Please check back later.'}
              </p>
            </div>
            {(searchQuery || statusFilter !== 'all' || departmentFilter !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                  setDepartmentFilter('all');
                }}
                className="btn btn-secondary btn-sm text-xs font-semibold cursor-pointer"
              >
                Reset All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredSDPs.map((sdp) => (
              <SDPCard
                key={sdp.id || sdp._id}
                sdp={sdp}
                onViewDetails={handleOpenDetails}
              />
            ))}
          </div>
        )}
      </main>

      {/* ── Institutional Footer ── */}
      <footer className="bg-[#0F172A] text-slate-400 text-xs py-8 border-t border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/bec_logo_emblem.png"
              alt="BEC Emblem"
              className="w-8 h-8 object-contain opacity-80"
            />
            <div>
              <p className="text-white font-bold text-xs">Basaveshwar Engineering College, Bagalkote</p>
              <p className="text-slate-400 text-[11px]">Training & Placement Office · Autonomous Institution</p>
            </div>
          </div>
          <div className="text-center sm:text-right">
            <p className="text-slate-400 text-[11px]">
              NAAC 'A' Grade · Affiliated to VTU Belagavi · ESTD 1963
            </p>
            <p className="text-slate-500 text-[10px] mt-0.5">
              © {new Date().getFullYear()} BEC Placement Portal. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

    </div>
  );
}
