import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Calendar,
  Clock,
  MapPin,
  Building,
  UserCheck,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export default function SDPCard({ sdp, onViewDetails }) {
  const { user, isStudent } = useAuth();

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

  const primaryPoster = formatPosterUrl(sdp.posterUrl);
  const localFallback = '/uploads/sdp/poster_nextjs_fullstack.jpg';
  const onlineFallback = 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=800&q=80';

  const [imgSrc, setImgSrc] = useState(primaryPoster || localFallback);

  useEffect(() => {
    setImgSrc(formatPosterUrl(sdp.posterUrl) || localFallback);
  }, [sdp.posterUrl]);

  const handleImageError = () => {
    if (imgSrc !== localFallback) {
      setImgSrc(localFallback);
    } else if (imgSrc !== onlineFallback) {
      setImgSrc(onlineFallback);
    }
  };

  // Format date cleanly
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const status = sdp.status || 'Upcoming';
  const isCompleted = status === 'Completed';
  const isRegistered = Boolean(sdp.isRegistered);

  const getStatusBadge = (st) => {
    switch (st) {
      case 'Ongoing':
        return {
          bg: '#F0FDF4',
          border: '#86EFAC',
          text: '#15803D',
          dot: '#16A34A',
          label: 'Ongoing Now',
          icon: Sparkles
        };
      case 'Completed':
        return {
          bg: '#F1F5F9',
          border: '#CBD5E1',
          text: '#475569',
          dot: '#64748B',
          label: 'Completed',
          icon: CheckCircle2
        };
      case 'Upcoming':
      default:
        return {
          bg: '#EFF6FF',
          border: '#93C5FD',
          text: '#1D4ED8',
          dot: '#2563EB',
          label: 'Upcoming',
          icon: AlertCircle
        };
    }
  };

  const badge = getStatusBadge(status);
  const StatusIcon = badge.icon;

  const handleCardClick = () => {
    if (onViewDetails) {
      onViewDetails(sdp);
    }
  };

  return (
    <div
      className="card flex flex-col justify-between overflow-hidden transition-all duration-200 hover:shadow-card-lg hover:-translate-y-0.5 group"
      style={{
        borderRadius: '12px',
        border: '1px solid #E2E8F0',
        backgroundColor: '#FFFFFF',
      }}
    >
      {/* Poster Image Area */}
      <div
        className="relative w-full aspect-[16/9] bg-slate-900/10 overflow-hidden cursor-pointer"
        onClick={handleCardClick}
        title="Click to view full program details"
      >
        <img
          src={imgSrc}
          alt={sdp.title}
          onError={handleImageError}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        {/* Status Badge Tag */}
        <div className="absolute top-3 right-3 z-10">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold shadow-xs backdrop-blur-md"
            style={{
              backgroundColor: badge.bg,
              borderColor: badge.border,
              borderWidth: '1px',
              color: badge.text
            }}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{
                backgroundColor: badge.dot,
                animation: status === 'Ongoing' ? 'pulse 2s infinite' : 'none'
              }}
            />
            <StatusIcon className="w-3 h-3" />
            <span>{badge.label}</span>
          </span>
        </div>

        {/* Discrete Department Badge Tag (Top-Left) */}
        {sdp.organizingDepartment && (
          <div className="absolute top-3 left-3 z-10 max-w-[65%]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold shadow-xs backdrop-blur-md bg-slate-900/80 text-white truncate border border-white/20">
              <Building className="w-3 h-3 flex-shrink-0 text-cyan-300" />
              <span className="truncate">{sdp.organizingDepartment}</span>
            </span>
          </div>
        )}
      </div>

      {/* Card Content */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-2.5">
          {/* Title */}
          <h3
            className="text-base font-bold text-slate-900 leading-snug line-clamp-2 hover:text-[#1E3A5F] transition-colors cursor-pointer"
            onClick={handleCardClick}
            title={sdp.title}
          >
            {sdp.title}
          </h3>

          {/* Short Description */}
          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
            {sdp.shortDescription || sdp.description}
          </p>

          {/* Metadata Grid */}
          <div className="pt-2 space-y-1.5 border-t border-slate-100 text-xs text-slate-600">
            {/* Date & Time */}
            <div className="flex items-center gap-2 text-slate-700">
              <Calendar className="w-3.5 h-3.5 flex-shrink-0 text-[#1E3A5F]" />
              <span className="font-semibold text-slate-800">
                {formatDate(sdp.startDate)}
                {sdp.endDate && formatDate(sdp.startDate) !== formatDate(sdp.endDate) ? ` – ${formatDate(sdp.endDate)}` : ''}
              </span>
              {sdp.startTime && (
                <span className="text-slate-400 text-[11px] flex items-center gap-1 ml-auto">
                  <Clock className="w-3 h-3" />
                  {sdp.startTime}
                </span>
              )}
            </div>

            {/* Venue */}
            {sdp.venue && (
              <div className="flex items-center gap-2 truncate">
                <MapPin className="w-3.5 h-3.5 flex-shrink-0 text-red-500" />
                <span className="truncate font-medium">{sdp.venue}</span>
              </div>
            )}

            {/* Resource Person */}
            {sdp.resourcePerson && (
              <div className="flex items-center gap-2 truncate text-slate-700">
                <UserCheck className="w-3.5 h-3.5 flex-shrink-0 text-indigo-600" />
                <span className="truncate font-semibold text-slate-900">{sdp.resourcePerson}</span>
              </div>
            )}
          </div>
        </div>

        {/* Action Row */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            onClick={handleCardClick}
            className="btn btn-secondary btn-sm flex items-center gap-1.5 flex-1 justify-center py-2 text-xs font-semibold cursor-pointer hover:border-[#1E3A5F] hover:text-[#1E3A5F] transition-all"
            title="Open complete program details"
          >
            <span>View Details</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          {isRegistered && (
            <span
              className="inline-flex items-center gap-1 py-1 px-2.5 rounded-lg text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 flex-shrink-0"
              title="You are registered for this training"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Registered</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
