import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../../services/api';
import SDPCard from '../../components/SDPCard';
import {
  GraduationCap,
  Search,
  Filter,
  ArrowUpDown,
  Calendar,
  Sparkles,
  BookOpen,
  RefreshCw,
  AlertCircle
} from 'lucide-react';

export default function StudentSDPPage({ onViewSDPDetails }) {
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
      console.error('Failed to load SDPs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSDPs();
  }, [sortBy]);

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

      // Search query (title, resource person, description, venue)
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
      // Fallback: push to browser history so App.jsx route parser picks it up
      window.history.pushState({}, '', `/sdp/${id}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div
        className="card p-6 border-l-4 relative overflow-hidden"
        style={{
          borderLeftColor: '#1E3A5F',
          background: 'linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)'
        }}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1E3A5F] uppercase tracking-wider">
              <GraduationCap className="w-4 h-4" />
              <span>Skill Enhancement & Career Readiness</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              SDP Trainings
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
              Explore industry-aligned training programs, technical bootcamps, and career readiness workshops conducted by Basaveshwar Engineering College.
            </p>
          </div>

          <button
            onClick={loadSDPs}
            className="btn btn-secondary btn-sm flex items-center gap-1.5 text-xs text-slate-700 self-start sm:self-center"
            title="Refresh programs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card p-4 space-y-3" style={{ border: '1px solid #E2E8F0' }}>
        {/* Status Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-100">
          {[
            { id: 'all', label: 'All Programs', count: counts.all },
            { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
            { id: 'ongoing', label: 'Ongoing', count: counts.ongoing },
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
              placeholder="Search by title, resource person, venue, or topics..."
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
              <option value="all">All Departments</option>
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

      {/* Content Area */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="card overflow-hidden space-y-3"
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
        <div className="card p-12 text-center space-y-4" style={{ border: '1px solid #E2E8F0' }}>
          <div className="w-16 h-16 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
            <BookOpen className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-800">No Skill Development Programs Found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {searchQuery || statusFilter !== 'all' || departmentFilter !== 'all'
                ? 'Try adjusting your search query, status filters, or department selection.'
                : 'Programs conducted by Basaveshwar Engineering College will appear here.'}
            </p>
          </div>
          {(searchQuery || statusFilter !== 'all' || departmentFilter !== 'all') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setDepartmentFilter('all');
              }}
              className="btn btn-secondary btn-sm text-xs font-semibold"
            >
              Clear All Filters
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

    </div>
  );
}
