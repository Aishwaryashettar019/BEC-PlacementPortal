import React, { useState, useEffect, useMemo, useRef } from 'react';
import { api } from '../../services/api';
import { useNotifications } from '../../context/NotificationContext';
import Modal from '../../components/Modal';
import SDPDetailsModal from '../../components/SDPDetailsModal';
import {
  GraduationCap,
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Upload,
  Calendar,
  Clock,
  MapPin,
  Building,
  UserCheck,
  CheckCircle,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  ImageIcon,
  X,
  Sparkles,
  Link as LinkIcon
} from 'lucide-react';

const INITIAL_FORM = {
  title: '',
  shortDescription: '',
  description: '',
  posterUrl: '',
  startDate: '',
  endDate: '',
  startTime: '09:30 AM',
  endTime: '05:30 PM',
  venue: 'Multimedia Seminar Hall, BEC Bagalkote',
  organizingDepartment: 'Department of Information Science and Engineering',
  resourcePerson: '',
  coordinator: '',
  targetAudience: 'Pre-final & Final Year Students',
  objectivesText: '',
  highlightsText: '',
  registrationUrl: '',
  isPublished: true
};

export default function ManageSDP({ onViewSDPDetails }) {
  const { showToast } = useNotifications();
  const [sdps, setSdps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all, upcoming, ongoing, completed, published, draft
  const [sortBy, setSortBy] = useState('date_desc');

  // Robust image URL formatter
  const formatPosterUrl = (url) => {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
      return trimmed;
    }
    return trimmed.startsWith('/') ? trimmed : '/' + trimmed;
  };

  const fallbackPoster = '/uploads/sdp/poster_nextjs_fullstack.jpg';

  // Form Modal state
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Poster upload state
  const [posterFile, setPosterFile] = useState(null);
  const [posterPreview, setPosterPreview] = useState('');
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const fileInputRef = useRef(null);

  // Delete modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingSDP, setDeletingSDP] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Preview Details Modal state
  const [previewSDP, setPreviewSDP] = useState(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(null);

  const handleOpenPreview = async (sdp) => {
    if (!sdp) return;
    const id = sdp._id || sdp.id;
    setPreviewSDP(sdp);
    setPreviewModalOpen(true);
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const res = await api.getSDPById(id);
      const sdpData = res?.sdp || res?.data || (res?._id || res?.title ? res : null);
      if (sdpData) {
        setPreviewSDP(sdpData);
      }
    } catch (err) {
      console.error('[Error fetching SDP preview details]:', err);
      // Fallback to currently selected record
    } finally {
      setPreviewLoading(false);
    }
  };

  const loadSDPs = async () => {
    setLoading(true);
    try {
      const res = await api.getManageSDPs({
        sort: sortBy
      });
      if (res.success) {
        setSdps(res.sdps || []);
      }
    } catch (err) {
      showToast('Error', err.message || 'Failed to fetch SDPs', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSDPs();
  }, [sortBy]);

  // Statistics
  const stats = useMemo(() => {
    return {
      total: sdps.length,
      upcoming: sdps.filter((s) => s.status === 'Upcoming').length,
      ongoing: sdps.filter((s) => s.status === 'Ongoing').length,
      completed: sdps.filter((s) => s.status === 'Completed').length,
      published: sdps.filter((s) => s.isPublished).length,
      drafts: sdps.filter((s) => !s.isPublished).length
    };
  }, [sdps]);

  // Filtered list
  const filteredSDPs = useMemo(() => {
    return sdps.filter((s) => {
      if (statusFilter === 'published' && !s.isPublished) return false;
      if (statusFilter === 'draft' && s.isPublished) return false;
      if (['upcoming', 'ongoing', 'completed'].includes(statusFilter)) {
        if ((s.status || '').toLowerCase() !== statusFilter) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const tMatch = (s.title || '').toLowerCase().includes(q);
        const dMatch = (s.organizingDepartment || '').toLowerCase().includes(q);
        const rMatch = (s.resourcePerson || '').toLowerCase().includes(q);
        const vMatch = (s.venue || '').toLowerCase().includes(q);
        if (!tMatch && !dMatch && !rMatch && !vMatch) return false;
      }
      return true;
    });
  }, [sdps, statusFilter, searchQuery]);

  // Handle Form Opening (Create vs Edit)
  const handleOpenCreate = () => {
    setEditingId(null);
    setFormData(INITIAL_FORM);
    setPosterPreview('');
    setPosterFile(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (sdp) => {
    setEditingId(sdp.id || sdp._id);
    setFormData({
      title: sdp.title || '',
      shortDescription: sdp.shortDescription || '',
      description: sdp.description || '',
      posterUrl: sdp.posterUrl || '',
      startDate: sdp.startDate ? new Date(sdp.startDate).toISOString().split('T')[0] : '',
      endDate: sdp.endDate ? new Date(sdp.endDate).toISOString().split('T')[0] : '',
      startTime: sdp.startTime || '09:30 AM',
      endTime: sdp.endTime || '05:30 PM',
      venue: sdp.venue || 'Multimedia Seminar Hall, BEC Bagalkote',
      organizingDepartment: sdp.organizingDepartment || 'Department of Information Science and Engineering',
      resourcePerson: sdp.resourcePerson || '',
      coordinator: sdp.coordinator || '',
      targetAudience: sdp.targetAudience || 'Pre-final & Final Year Students',
      objectivesText: Array.isArray(sdp.objectives) ? sdp.objectives.join('\n') : '',
      highlightsText: Array.isArray(sdp.highlights) ? sdp.highlights.join('\n') : '',
      registrationUrl: sdp.registrationUrl || '',
      isPublished: sdp.isPublished !== undefined ? sdp.isPublished : true
    });
    setPosterPreview(sdp.posterUrl || '');
    setPosterFile(null);
    setFormModalOpen(true);
  };

  // Handle Poster File Selection & Client-Side Validation
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate type: JPG, JPEG, PNG, WebP
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type.toLowerCase())) {
      showToast('Invalid File Type', 'Please upload a JPG, JPEG, PNG, or WebP image.', 'error');
      return;
    }

    // Validate size (10 MB max)
    const MAX_SIZE = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      showToast('File Too Large', 'Poster image size must not exceed 10 MB.', 'error');
      return;
    }

    setPosterFile(file);

    // Generate instant local preview using FileReader
    const reader = new FileReader();
    reader.onload = () => {
      setPosterPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Upload poster helper
  const uploadPosterIfNeeded = async () => {
    if (!posterFile) {
      return formData.posterUrl;
    }

    setUploadingPoster(true);
    try {
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const base64Data = reader.result;
            const res = await api.uploadSDPPoster({
              fileName: posterFile.name,
              fileData: base64Data,
              fileSize: posterFile.size,
              mimeType: posterFile.type
            });

            if (res.success && res.fileUrl) {
              resolve(res.fileUrl);
            } else {
              reject(new Error(res.message || 'Failed to upload poster.'));
            }
          } catch (err) {
            reject(err);
          }
        };
        reader.onerror = (e) => reject(e);
        reader.readAsDataURL(posterFile);
      });
    } finally {
      setUploadingPoster(false);
    }
  };

  // Handle Submit (Create or Update)
  const handleSubmitForm = async (e) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      showToast('Validation Error', 'Program title is required.', 'error');
      return;
    }
    if (!formData.description.trim()) {
      showToast('Validation Error', 'Program description is required.', 'error');
      return;
    }
    if (!formData.startDate || !formData.endDate) {
      showToast('Validation Error', 'Start and end dates are required.', 'error');
      return;
    }

    const sDate = new Date(formData.startDate);
    const eDate = new Date(formData.endDate);
    if (isNaN(sDate.getTime()) || isNaN(eDate.getTime())) {
      showToast('Validation Error', 'Please enter valid start and end dates.', 'error');
      return;
    }
    if (sDate.getTime() > eDate.getTime()) {
      showToast('Validation Error', 'End date cannot be earlier than start date.', 'error');
      return;
    }

    if (formData.registrationUrl && formData.registrationUrl.trim()) {
      const urlRegex = /^https?:\/\/.+/i;
      if (!urlRegex.test(formData.registrationUrl.trim())) {
        showToast('Validation Error', 'Registration URL must be a valid web address starting with http:// or https://', 'error');
        return;
      }
    }

    if (!posterPreview && !formData.posterUrl) {
      showToast('Validation Error', 'A poster image is required.', 'error');
      return;
    }

    setFormSubmitting(true);
    try {
      // 1. Upload file if new one was chosen
      let finalPosterUrl = formData.posterUrl;
      if (posterFile) {
        finalPosterUrl = await uploadPosterIfNeeded();
      }

      if (!finalPosterUrl) {
        throw new Error('Poster URL could not be determined.');
      }

      const payload = {
        title: formData.title.trim(),
        shortDescription: formData.shortDescription.trim() || formData.description.trim().slice(0, 160) + '...',
        description: formData.description.trim(),
        posterUrl: finalPosterUrl,
        startDate: formData.startDate,
        endDate: formData.endDate,
        startTime: formData.startTime.trim(),
        endTime: formData.endTime.trim(),
        venue: formData.venue.trim(),
        organizingDepartment: formData.organizingDepartment.trim(),
        resourcePerson: formData.resourcePerson.trim(),
        coordinator: formData.coordinator.trim(),
        targetAudience: formData.targetAudience.trim(),
        objectives: formData.objectivesText.split('\n').map((o) => o.trim()).filter(Boolean),
        highlights: formData.highlightsText.split('\n').map((h) => h.trim()).filter(Boolean),
        registrationUrl: formData.registrationUrl.trim(),
        isPublished: Boolean(formData.isPublished)
      };

      if (editingId) {
        const res = await api.updateSDP(editingId, payload);
        if (res.success) {
          showToast('Program Updated', `"${payload.title}" updated successfully!`, 'success');
        }
      } else {
        const res = await api.createSDP(payload);
        if (res.success) {
          showToast('Program Created', `"${payload.title}" created successfully!`, 'success');
        }
      }

      setFormModalOpen(false);
      await loadSDPs();
    } catch (err) {
      console.error(err);
      showToast('Submission Failed', err.message || 'Unable to save program.', 'error');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Toggle Publish Status Directly
  const handleTogglePublish = async (sdp) => {
    const id = sdp.id || sdp._id;
    const newStatus = !sdp.isPublished;
    try {
      const res = await api.updateSDP(id, { isPublished: newStatus });
      if (res.success) {
        showToast(
          newStatus ? 'Program Published' : 'Program Unpublished',
          `"${sdp.title}" is now ${newStatus ? 'visible to students' : 'hidden (draft)'}.`,
          'success'
        );
        await loadSDPs();
      }
    } catch (err) {
      showToast('Error', err.message || 'Could not update publication status.', 'error');
    }
  };

  // Delete Action
  const handleConfirmDelete = async () => {
    if (!deletingSDP) return;
    const id = deletingSDP.id || deletingSDP._id;
    setDeleting(true);
    try {
      const res = await api.deleteSDP(id);
      if (res.success) {
        showToast('Program Deleted', `"${deletingSDP.title}" removed successfully.`, 'success');
        setDeleteModalOpen(false);
        setDeletingSDP(null);
        await loadSDPs();
      }
    } catch (err) {
      showToast('Delete Error', err.message || 'Failed to delete program.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header and Statistics Banner */}
      <div
        className="card p-6 border-l-4 relative overflow-hidden"
        style={{
          borderLeftColor: '#1E3A5F',
          background: 'linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)'
        }}
      >
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1E3A5F] uppercase tracking-wider">
              <GraduationCap className="w-4 h-4" />
              <span>Training & Placement Cell · SDP Administration</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Skill Development Program (SDP) Management
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
              Create, edit, manage posters, and publish college-wide skill development initiatives and training workshops.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start lg:self-center">
            <button
              onClick={loadSDPs}
              className="btn btn-secondary btn-sm flex items-center gap-1.5 text-xs text-slate-700"
              title="Refresh SDP records"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              onClick={handleOpenCreate}
              className="btn btn-primary btn-sm flex items-center gap-2 px-4 py-2 text-xs font-bold shadow-md"
              style={{ backgroundColor: '#1E3A5F' }}
            >
              <Plus className="w-4 h-4" />
              <span>Add New SDP</span>
            </button>
          </div>
        </div>

        {/* Quick Stat Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-6 pt-5 border-t border-slate-200">
          <div className="bg-white p-3 rounded-lg border border-slate-200">
            <p className="text-[11px] font-bold text-slate-500 uppercase">Total Programs</p>
            <p className="text-lg font-black text-slate-900">{stats.total}</p>
          </div>
          <div className="bg-white p-3 rounded-lg border border-slate-200">
            <p className="text-[11px] font-bold text-blue-600 uppercase">Upcoming</p>
            <p className="text-lg font-black text-blue-700">{stats.upcoming}</p>
          </div>
          <div className="bg-white p-3 rounded-lg border border-slate-200">
            <p className="text-[11px] font-bold text-emerald-600 uppercase">Ongoing</p>
            <p className="text-lg font-black text-emerald-700">{stats.ongoing}</p>
          </div>
          <div className="bg-white p-3 rounded-lg border border-slate-200">
            <p className="text-[11px] font-bold text-slate-500 uppercase">Completed</p>
            <p className="text-lg font-black text-slate-700">{stats.completed}</p>
          </div>
          <div className="bg-white p-3 rounded-lg border border-slate-200">
            <p className="text-[11px] font-bold text-indigo-600 uppercase">Published</p>
            <p className="text-lg font-black text-indigo-700">{stats.published}</p>
          </div>
          <div className="bg-white p-3 rounded-lg border border-slate-200">
            <p className="text-[11px] font-bold text-amber-600 uppercase">Drafts</p>
            <p className="text-lg font-black text-amber-700">{stats.drafts}</p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card p-4 space-y-3" style={{ border: '1px solid #E2E8F0' }}>
        {/* Status Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-100">
          {[
            { id: 'all', label: 'All Programs', count: stats.total },
            { id: 'upcoming', label: 'Upcoming', count: stats.upcoming },
            { id: 'ongoing', label: 'Ongoing', count: stats.ongoing },
            { id: 'completed', label: 'Completed', count: stats.completed },
            { id: 'published', label: 'Published', count: stats.published },
            { id: 'draft', label: 'Unpublished', count: stats.drafts }
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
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

        {/* Search & Sort Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
          <div className="sm:col-span-8 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search programs by title, resource person, department, venue..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1E3A5F] bg-white"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full py-2 px-3 rounded-lg border border-slate-200 text-xs text-slate-700 focus:outline-none focus:border-[#1E3A5F] bg-white cursor-pointer"
            >
              <option value="date_desc">Start Date: Newest First</option>
              <option value="date_asc">Start Date: Oldest First</option>
            </select>
          </div>
        </div>
      </div>

      {/* Program Management List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card p-4 skeleton h-24 rounded-xl" />
          ))}
        </div>
      ) : filteredSDPs.length === 0 ? (
        <div className="card p-12 text-center space-y-4" style={{ border: '1px solid #E2E8F0' }}>
          <div className="w-16 h-16 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
            <GraduationCap className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-800">No Skill Development Programs Found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              No programs match the current filter criteria or none have been added yet.
            </p>
          </div>
          <button
            onClick={handleOpenCreate}
            className="btn btn-primary btn-sm mx-auto flex items-center gap-2 text-xs font-bold"
            style={{ backgroundColor: '#1E3A5F' }}
          >
            <Plus className="w-4 h-4" />
            <span>Create First SDP</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSDPs.map((sdp) => {
            const id = sdp.id || sdp._id;
            const status = sdp.status || 'Upcoming';
            const isOngoing = status === 'Ongoing';
            const isCompleted = status === 'Completed';

            return (
              <div
                key={id}
                className="card p-4 transition-all hover:shadow-card-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                style={{
                  borderRadius: '12px',
                  border: '1px solid #E2E8F0',
                  backgroundColor: '#FFFFFF'
                }}
              >
                {/* Left: Thumbnail + Core Info */}
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  {/* Poster Thumbnail */}
                  <div
                    className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-lg overflow-hidden bg-slate-100 flex-shrink-0 border border-slate-200 cursor-pointer group"
                    onClick={() => handleOpenPreview(sdp)}
                    title="Click to view full details"
                  >
                    <img
                      src={formatPosterUrl(sdp.posterUrl) || fallbackPoster}
                      alt={sdp.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      onError={(e) => {
                        e.target.src = fallbackPoster;
                      }}
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold">
                      View
                    </div>
                  </div>

                  {/* Program Summary */}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          isOngoing
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                            : isCompleted
                            ? 'bg-slate-100 text-slate-700 border-slate-300'
                            : 'bg-blue-50 text-blue-700 border-blue-300'
                        }`}
                      >
                        {status}
                      </span>

                      <button
                        onClick={() => handleTogglePublish(sdp)}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 cursor-pointer transition-colors ${
                          sdp.isPublished
                            ? 'bg-green-50 text-green-700 border-green-300 hover:bg-green-100'
                            : 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100'
                        }`}
                        title="Click to toggle publication status"
                      >
                        {sdp.isPublished ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{sdp.isPublished ? 'Published' : 'Draft / Hidden'}</span>
                      </button>
                    </div>

                    <h4
                      className="text-sm sm:text-base font-bold text-slate-900 truncate hover:text-[#1E3A5F] cursor-pointer"
                      onClick={() => handleOpenPreview(sdp)}
                      title={sdp.title}
                    >
                      {sdp.title}
                    </h4>

                    <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-slate-600">
                      <span className="flex items-center gap-1 font-semibold text-slate-800">
                        <Calendar className="w-3.5 h-3.5 text-[#1E3A5F]" />
                        {new Date(sdp.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        {sdp.endDate && ` – ${new Date(sdp.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
                      </span>

                      {sdp.venue && (
                        <span className="flex items-center gap-1 truncate text-slate-600">
                          <MapPin className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
                          <span className="truncate">{sdp.venue}</span>
                        </span>
                      )}

                      {sdp.resourcePerson && (
                        <span className="flex items-center gap-1 truncate text-indigo-700 font-medium">
                          <UserCheck className="w-3.5 h-3.5 flex-shrink-0" />
                          <span className="truncate">{sdp.resourcePerson}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-2 self-end md:self-center flex-shrink-0">
                  <button
                    onClick={() => handleOpenPreview(sdp)}
                    className="p-2 rounded-lg border border-slate-200 hover:border-[#1E3A5F] hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
                    title="View Full Program Details"
                  >
                    <Eye className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleOpenEdit(sdp)}
                    className="p-2 rounded-lg border border-slate-200 hover:border-blue-600 hover:bg-blue-50 text-blue-700 transition-colors"
                    title="Edit SDP"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => {
                      setDeletingSDP(sdp);
                      setDeleteModalOpen(true);
                    }}
                    className="p-2 rounded-lg border border-slate-200 hover:border-red-600 hover:bg-red-50 text-red-600 transition-colors"
                    title="Delete SDP"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit SDP Modal Form */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => !formSubmitting && setFormModalOpen(false)}
        title={editingId ? 'Edit Skill Development Program' : 'Add New Skill Development Program (SDP)'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSubmitForm} className="space-y-5">
          {/* Section 1: Basic Information */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 border-b pb-1">
              <GraduationCap className="w-3.5 h-3.5 text-[#1E3A5F]" />
              <span>Program Information</span>
            </h4>

            {/* Title */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Program Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Coding for Technical Interview Success"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            {/* Short Description */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Short Summary (Card Preview)
              </label>
              <input
                type="text"
                placeholder="One-sentence teaser displayed on student cards..."
                value={formData.shortDescription}
                onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            {/* Full Description */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Full Description <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                rows={4}
                placeholder="Comprehensive program details, agenda, and benefits..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
          </div>

          {/* Section 2: Poster Upload & Preview */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 border-b pb-1">
              <ImageIcon className="w-3.5 h-3.5 text-[#1E3A5F]" />
              <span>Poster Image Upload <span className="text-red-500">*</span></span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              {/* Upload Drop Area */}
              <div className="md:col-span-7 space-y-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 hover:border-[#1E3A5F] rounded-xl p-5 text-center cursor-pointer transition-colors bg-slate-50/60 hover:bg-slate-50 space-y-2"
                >
                  <div className="w-10 h-10 mx-auto rounded-full bg-blue-50 text-[#1E3A5F] flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      {posterFile ? posterFile.name : 'Click to select or upload SDP poster'}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Accepts JPG, JPEG, PNG, WebP (Max: 10 MB)
                    </p>
                  </div>
                </div>

                {/* Direct Poster URL fallback */}
                <div className="pt-1">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Or Enter Poster Image Path / URL:
                  </label>
                  <input
                    type="text"
                    placeholder="/uploads/sdp/poster_name.jpg or https://..."
                    value={formData.posterUrl}
                    onChange={(e) => {
                      setFormData({ ...formData, posterUrl: e.target.value });
                      if (!posterFile) setPosterPreview(e.target.value);
                    }}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
              </div>

              {/* Live Preview Box */}
              <div className="md:col-span-5">
                <p className="text-[11px] font-bold text-slate-600 mb-1">Live Poster Preview</p>
                <div className="w-full aspect-[16/10] rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center relative">
                  {posterPreview ? (
                    <img
                      src={formatPosterUrl(posterPreview) || posterPreview}
                      alt="Poster Preview"
                      className="w-full h-full object-cover"
                      onError={() => setPosterPreview('')}
                    />
                  ) : (
                    <div className="text-center p-4 text-slate-400">
                      <ImageIcon className="w-8 h-8 mx-auto mb-1 opacity-50" />
                      <span className="text-[11px]">No poster selected</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Schedule, Timings, & Venue */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 border-b pb-1">
              <Calendar className="w-3.5 h-3.5 text-[#1E3A5F]" />
              <span>Schedule, Venue & Department</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Start Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  End Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Start Time</label>
                <input
                  type="text"
                  placeholder="e.g., 09:30 AM"
                  value={formData.startTime}
                  onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">End Time</label>
                <input
                  type="text"
                  placeholder="e.g., 05:30 PM"
                  value={formData.endTime}
                  onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Venue</label>
                <input
                  type="text"
                  placeholder="e.g., Multimedia Seminar Hall, BEC Bagalkote"
                  value={formData.venue}
                  onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Organizing Department</label>
                <input
                  type="text"
                  placeholder="e.g., Department of Information Science and Engineering"
                  value={formData.organizingDepartment}
                  onChange={(e) => setFormData({ ...formData, organizingDepartment: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Resource Persons & Coordinators */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 border-b pb-1">
              <UserCheck className="w-3.5 h-3.5 text-[#1E3A5F]" />
              <span>Resource Persons & Leadership</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Resource Person / Trainer</label>
                <input
                  type="text"
                  placeholder="e.g., Mr. Deepak Mehta (HAEGL Technologies)"
                  value={formData.resourcePerson}
                  onChange={(e) => setFormData({ ...formData, resourcePerson: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Program Coordinator(s)</label>
                <input
                  type="text"
                  placeholder="e.g., Dr. S. R. Patil, Prof. P. K. Deshpande"
                  value={formData.coordinator}
                  onChange={(e) => setFormData({ ...formData, coordinator: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Target Audience / Eligibility</label>
                <input
                  type="text"
                  placeholder="e.g., Pre-final and Final Year Engineering Students (ISE, CSE, AIML)"
                  value={formData.targetAudience}
                  onChange={(e) => setFormData({ ...formData, targetAudience: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            </div>
          </div>

          {/* Section 5: Objectives & Highlights */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 border-b pb-1">
              <CheckCircle className="w-3.5 h-3.5 text-[#1E3A5F]" />
              <span>Objectives & Outcomes (One per line)</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Objectives / Topics Covered
                </label>
                <textarea
                  rows={3}
                  placeholder="Topic 1&#10;Topic 2&#10;Topic 3"
                  value={formData.objectivesText}
                  onChange={(e) => setFormData({ ...formData, objectivesText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Event Highlights & Outcomes (Completed SDPs)
                </label>
                <textarea
                  rows={3}
                  placeholder="Outcome 1&#10;Over 180 students participated&#10;Outcome 3"
                  value={formData.highlightsText}
                  onChange={(e) => setFormData({ ...formData, highlightsText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            </div>

            {/* Registration URL */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Registration Form Link / URL (Optional)
              </label>
              <input
                type="url"
                placeholder="https://forms.gle/..."
                value={formData.registrationUrl}
                onChange={(e) => setFormData({ ...formData, registrationUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            {/* Publication Status Toggle */}
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-900">Publish Program</p>
                <p className="text-[11px] text-slate-500">
                  When enabled, this program is instantly visible to all students on their SDP page.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isPublished}
                  onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1E3A5F]"></div>
              </label>
            </div>
          </div>

          {/* Form Action Buttons */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={formSubmitting}
              onClick={() => setFormModalOpen(false)}
              className="btn btn-secondary btn-sm px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={formSubmitting || uploadingPoster}
              className="btn btn-primary btn-sm px-5 py-2 text-xs font-bold shadow-md flex items-center gap-2"
              style={{ backgroundColor: '#1E3A5F' }}
            >
              {(formSubmitting || uploadingPoster) && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingId ? 'Save Changes' : 'Create Program'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => !deleting && setDeleteModalOpen(false)}
        title="Confirm Program Deletion"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3 text-red-800 text-xs">
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600 mt-0.5" />
            <div>
              <p className="font-bold">Are you sure you want to delete this program?</p>
              <p className="mt-1 text-red-700">
                "{deletingSDP?.title}" will be permanently removed from MongoDB.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              disabled={deleting}
              onClick={() => setDeleteModalOpen(false)}
              className="btn btn-secondary btn-sm text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="btn btn-danger btn-sm text-xs font-bold flex items-center gap-1.5"
            >
              {deleting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>Delete Permanently</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Program Student Details Preview Modal */}
      <SDPDetailsModal
        isOpen={previewModalOpen}
        onClose={() => {
          setPreviewModalOpen(false);
          setPreviewSDP(null);
          setPreviewLoading(false);
          setPreviewError(null);
        }}
        sdp={previewSDP}
        loading={previewLoading}
        error={previewError}
        onViewDedicatedPage={onViewSDPDetails}
      />
    </div>
  );
}
