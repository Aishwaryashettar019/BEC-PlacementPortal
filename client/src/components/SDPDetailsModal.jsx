import React, { useState } from 'react';
import Modal from './Modal';
import {
  Calendar,
  Clock,
  MapPin,
  Building,
  UserCheck,
  Users,
  CheckCircle,
  ExternalLink,
  Target,
  Award,
  Sparkles,
  Maximize2,
  FileText,
  Eye,
  EyeOff,
  Link as LinkIcon,
  Image as ImageIcon,
  RefreshCw,
  AlertCircle
} from 'lucide-react';

export default function SDPDetailsModal({
  isOpen,
  onClose,
  sdp,
  loading = false,
  error = null,
  onViewDedicatedPage = null
}) {
  const [showFullPoster, setShowFullPoster] = useState(false);

  // Safe normalization of poster URL
  const formatPosterUrl = (url) => {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
      return trimmed;
    }
    return trimmed.startsWith('/') ? trimmed : '/' + trimmed;
  };

  const localFallback = '/uploads/sdp/poster_nextjs_fullstack.jpg';
  const onlineFallback = 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1200&q=80';

  const [imgSrc, setImgSrc] = useState(localFallback);

  React.useEffect(() => {
    if (sdp?.posterUrl) {
      setImgSrc(formatPosterUrl(sdp.posterUrl) || localFallback);
    } else {
      setImgSrc(localFallback);
    }
  }, [sdp?.posterUrl]);

  const handleImageError = () => {
    if (imgSrc !== localFallback) {
      setImgSrc(localFallback);
    } else if (imgSrc !== onlineFallback) {
      setImgSrc(onlineFallback);
    }
  };

  if (!isOpen) return null;

  // Loading State
  if (loading && !sdp) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="Loading Program Details..." maxWidth="max-w-xl">
        <div className="py-12 px-4 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-[#1E3A5F]">
            <RefreshCw className="w-7 h-7 animate-spin" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-slate-800">Retrieving SDP Information</h4>
            <p className="text-xs text-slate-500">Fetching latest program record from college database...</p>
          </div>
        </div>
      </Modal>
    );
  }

  // Error State
  if (error && !sdp) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="Program Details Unavailable" maxWidth="max-w-md">
        <div className="py-8 px-4 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-red-50 flex items-center justify-center text-red-500">
            <AlertCircle className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-slate-800">Unable to Load Details</h4>
            <p className="text-xs text-slate-500">{error || 'The requested SDP could not be loaded.'}</p>
          </div>
          <div className="pt-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>
    );
  }

  if (!sdp) return null;

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const status = sdp.status || 'Upcoming';
  const isCompleted = status === 'Completed';
  const isOngoing = status === 'Ongoing';
  const isPublished = sdp.isPublished !== undefined ? sdp.isPublished : true;

  const posterSrc = imgSrc;
  const rawRegistrationUrl = sdp.registrationUrl ? sdp.registrationUrl.trim() : '';

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title={sdp.title} maxWidth="max-w-4xl">
        <div className="space-y-6">
          {/* Top Status & Department Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Building className="w-4 h-4 text-[#1E3A5F]" />
              <span>{sdp.organizingDepartment || 'Department of Information Science and Engineering'}</span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Publication Status Badge */}
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border ${
                  isPublished
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                    : 'bg-amber-50 text-amber-700 border-amber-300'
                }`}
              >
                {isPublished ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5 text-amber-600" />}
                <span>{isPublished ? 'Published' : 'Draft / Unpublished'}</span>
              </span>

              {/* Lifecycle Status Badge */}
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                  isOngoing
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                    : isCompleted
                    ? 'bg-slate-100 text-slate-700 border border-slate-300'
                    : 'bg-blue-50 text-blue-700 border border-blue-300'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isOngoing ? 'bg-emerald-500 animate-ping' : isCompleted ? 'bg-slate-500' : 'bg-blue-500'
                  }`}
                />
                <span>{status}</span>
              </span>
            </div>
          </div>

          {/* Layout: Poster (left) + Key Highlights (right) */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Left: Poster preview + Admin Registration URL Reference */}
            <div className="md:col-span-5 space-y-3">
              <div
                className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm group cursor-pointer"
                onClick={() => setShowFullPoster(true)}
                title="Click to view full size poster"
              >
                <img
                  src={posterSrc}
                  alt={sdp.title}
                  onError={handleImageError}
                  className="w-full h-auto object-contain max-h-[360px] mx-auto bg-slate-900/5 group-hover:scale-102 transition-transform duration-200"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white font-medium text-xs gap-1.5 backdrop-blur-xs">
                  <Maximize2 className="w-4 h-4" />
                  <span>Expand Poster</span>
                </div>
              </div>

              {/* Administrative Reference: Registration URL (Ordinary non-clickable text only) */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-[#1E3A5F]" />
                  <span>Registration Link (Configured)</span>
                </span>
                {rawRegistrationUrl ? (
                  <div className="text-xs font-mono text-slate-700 select-all break-all bg-white p-2.5 rounded-lg border border-slate-200">
                    {rawRegistrationUrl}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic bg-white p-2 rounded-lg border border-slate-200">
                    No external link configured (Internal portal registration)
                  </p>
                )}
                <p className="text-[10px] text-slate-400">
                  Note: Provided for TPO administrative reference. Editable via Edit SDP.
                </p>
              </div>
            </div>

            {/* Right: Key Session Info */}
            <div className="md:col-span-7 space-y-4">
              {/* Timing & Venue Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#1E3A5F]" /> Program Dates
                  </span>
                  <p className="text-xs font-bold text-slate-900">
                    {formatDate(sdp.startDate)}
                  </p>
                  {sdp.endDate && formatDate(sdp.startDate) !== formatDate(sdp.endDate) && (
                    <p className="text-xs font-semibold text-slate-700">
                      to {formatDate(sdp.endDate)}
                    </p>
                  )}
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#1E3A5F]" /> Timings & Duration
                  </span>
                  <p className="text-xs font-bold text-slate-900">
                    {sdp.startTime || '09:30 AM'} – {sdp.endTime || '05:30 PM'}
                  </p>
                  <p className="text-[11px] text-slate-500">Daily Intensive Sessions</p>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-red-500" /> Venue & Campus Location
                  </span>
                  <p className="text-xs font-bold text-slate-900">
                    {sdp.venue || 'Multimedia Seminar Hall, BEC Bagalkote'}
                  </p>
                </div>
              </div>

              {/* Resource Person & Coordinator */}
              <div className="p-4 rounded-xl border border-indigo-100 bg-indigo-50/50 space-y-3">
                {sdp.resourcePerson && (
                  <div>
                    <span className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5" /> Resource Person / Expert Trainer
                    </span>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">{sdp.resourcePerson}</p>
                  </div>
                )}

                {sdp.coordinator && (
                  <div className="pt-2 border-t border-indigo-100/70">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> Program Coordinators & Leadership
                    </span>
                    <p className="text-xs font-medium text-slate-800 mt-0.5">{sdp.coordinator}</p>
                  </div>
                )}

                {sdp.targetAudience && (
                  <div className="pt-2 border-t border-indigo-100/70">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                      <Target className="w-3.5 h-3.5 text-emerald-600" /> Eligibility / Target Audience
                    </span>
                    <p className="text-xs font-medium text-slate-800 mt-0.5">{sdp.targetAudience}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full Program Description */}
          <div className="space-y-2 pt-2 border-t border-slate-200">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#1E3A5F]" />
              <span>Program Overview & Details</span>
            </h4>
            <div className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 p-4 rounded-xl border border-slate-200 font-normal">
              {sdp.description}
            </div>
          </div>

          {/* Objectives / Topics Covered */}
          {sdp.objectives && sdp.objectives.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Target className="w-4 h-4 text-[#1E3A5F]" />
                <span>Objectives & Topics Covered</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sdp.objectives.map((obj, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg border border-slate-200 bg-white flex items-start gap-2.5 text-xs text-slate-800"
                  >
                    <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-600 mt-0.5" />
                    <span>{obj}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Event Highlights (For Completed Programs) */}
          {sdp.highlights && sdp.highlights.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" />
                <span>Event Highlights & Outcomes</span>
              </h4>
              <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200 space-y-2">
                {sdp.highlights.map((hl, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-amber-900">
                    <Sparkles className="w-3.5 h-3.5 flex-shrink-0 text-amber-600 mt-0.5" />
                    <span>{hl}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Additional Media / Documents */}
          {sdp.additionalMedia && sdp.additionalMedia.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#1E3A5F]" />
                <span>Additional Photos & Documents</span>
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {sdp.additionalMedia.map((media, idx) => (
                  <a
                    key={idx}
                    href={media.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#1E3A5F] hover:shadow-xs transition-all flex items-center gap-2 text-xs font-medium text-slate-700 truncate"
                  >
                    <FileText className="w-3.5 h-3.5 flex-shrink-0 text-[#1E3A5F]" />
                    <span className="truncate">{media.title || `Media Attachment ${idx + 1}`}</span>
                    <ExternalLink className="w-3 h-3 flex-shrink-0 text-slate-400 ml-auto" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Modal Action Bar with Close Button */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
            {onViewDedicatedPage ? (
              <button
                onClick={() => {
                  onClose();
                  onViewDedicatedPage(sdp._id || sdp.id);
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-bold text-[#1E3A5F] hover:bg-slate-100 border border-slate-300 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Open Dedicated View</span>
              </button>
            ) : <div />}

            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer"
            >
              Close Details
            </button>
          </div>
        </div>
      </Modal>

      {/* Full-Size Poster Lightbox Modal */}
      {showFullPoster && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fadeIn"
          onClick={() => setShowFullPoster(false)}
        >
          <div className="relative max-w-5xl max-h-[92vh] flex flex-col items-center">
            <button
              onClick={() => setShowFullPoster(false)}
              className="absolute -top-10 right-0 text-white hover:text-slate-200 text-sm font-bold px-3 py-1 rounded bg-white/20 backdrop-blur-md"
            >
              Close ✕
            </button>
            <img
              src={posterSrc}
              alt={sdp.title}
              className="max-h-[85vh] max-w-full rounded-lg shadow-2xl object-contain border border-white/20"
              onClick={(e) => e.stopPropagation()}
            />
            <p className="text-white text-xs font-semibold mt-2.5 text-center drop-shadow-md">
              {sdp.title} · Basaveshwar Engineering College, Bagalkote
            </p>
          </div>
        </div>
      )}
    </>
  );
}
