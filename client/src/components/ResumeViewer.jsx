import React, { useState } from 'react';
import { FileText, Download, ExternalLink, ShieldCheck, AlertCircle, RefreshCw } from 'lucide-react';
import Modal from './Modal';

// Helper: Parse Google Drive URLs dynamically to generate embeddable preview, download, and open links
export function parseResumeDocument(url, fileName) {
  if (!url || typeof url !== 'string') {
    return {
      hasResume: false,
      isGoogleDrive: false,
      previewUrl: '',
      downloadUrl: '',
      openUrl: '',
      displayName: fileName || 'Resume.pdf'
    };
  }

  const cleanUrl = url.trim();
  const fileIdMatch = cleanUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
                      cleanUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/) ||
                      cleanUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);

  if (fileIdMatch && fileIdMatch[1]) {
    const fileId = fileIdMatch[1];
    return {
      hasResume: true,
      isGoogleDrive: true,
      fileId,
      previewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
      openUrl: `https://drive.google.com/file/d/${fileId}/view?usp=sharing`,
      displayName: (fileName && !fileName.startsWith('http')) ? fileName : 'Google Drive Resume.pdf'
    };
  }

  if (cleanUrl.includes('drive.google.com') || cleanUrl.includes('docs.google.com')) {
    const previewUrl = cleanUrl.replace(/\/view(\?.*)?$/, '/preview');
    return {
      hasResume: true,
      isGoogleDrive: true,
      fileId: null,
      previewUrl,
      downloadUrl: cleanUrl,
      openUrl: cleanUrl,
      displayName: (fileName && !fileName.startsWith('http')) ? fileName : 'Google Drive Resume.pdf'
    };
  }

  // Local or standard direct URL
  const token = typeof window !== 'undefined' ? localStorage.getItem('bec_jwt_token') : null;
  let finalUrl = cleanUrl;
  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    const sep = cleanUrl.includes('?') ? '&' : '?';
    finalUrl = token ? `${cleanUrl}${sep}token=${encodeURIComponent(token)}` : cleanUrl;
  }

  return {
    hasResume: true,
    isGoogleDrive: false,
    fileId: null,
    previewUrl: finalUrl,
    downloadUrl: finalUrl,
    openUrl: finalUrl,
    displayName: (fileName && !fileName.startsWith('http')) ? fileName : 'Resume.pdf'
  };
}

export default function ResumeViewer({ isOpen, onClose, student }) {
  if (!student) return null;

  const [iframeError, setIframeError] = useState(false);
  const rawUrl = student.resumeUrl || student.resume || '';
  const parsed = parseResumeDocument(rawUrl, student.resumeName);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Resume Document — ${student.name}`} maxWidth="max-w-4xl">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

        {/* Candidate summary */}
        <div className="flex flex-col sm:flex-row items-start gap-4 p-4 rounded-lg" style={{ backgroundColor: '#F8FAFC', border: '1.5px solid #CBD5E1' }}>
          <img
            src={student.avatar || '/bec_logo_emblem.png'}
            alt={student.name}
            className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
            style={{ border: '1px solid #94A3B8' }}
            onError={(e) => { e.target.src = '/bec_logo_emblem.png'; }}
          />
          <div className="flex-1 min-w-0">
            <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0F172A' }}>{student.name}</h4>
            <p style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginTop: '0.125rem' }}>
              <span className="font-mono">{student.usn}</span> · {student.department}
            </p>
            <div className="flex flex-wrap gap-2 mt-2">
              <span className="badge badge-blue font-bold">CGPA: {student.cgpa}</span>
              <span className="badge badge-gray font-bold">Backlogs: {student.backlogs ?? 0}</span>
              {student.placementStatus && student.placementStatus !== 'Not Placed' && student.placementStatus !== 'NOT_PLACED' && (
                <span className="badge badge-green font-bold flex items-center gap-1">
                  <ShieldCheck style={{ width: '0.75rem', height: '0.75rem' }} />
                  {student.placementStatus} {student.placedCompany ? `@ ${student.placedCompany}` : ''}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Skills */}
        {student.skills?.length > 0 && (
          <div>
            <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>
              Candidate Skills
            </p>
            <div className="flex flex-wrap gap-1.5">
              {student.skills.map((s, i) => (
                <span key={i} className="badge badge-gray text-xs font-semibold" style={{ color: '#0F172A' }}>{s}</span>
              ))}
            </div>
          </div>
        )}

        {/* Resume preview / download */}
        {parsed.hasResume ? (
          <div>
            <div className="flex items-center justify-between mb-2">
              <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Resume Document {parsed.isGoogleDrive && <span className="text-blue-700 font-normal ml-1">(Google Drive Hosted)</span>}
              </p>
              {parsed.isGoogleDrive && (
                <span className="text-xs text-slate-500 font-medium hidden sm:inline">
                  Embedded preview powered by Google Docs Viewer
                </span>
              )}
            </div>

            <div style={{ border: '1.5px solid #CBD5E1', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
              {/* Header Action Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3" style={{ backgroundColor: '#F1F5F9', borderBottom: '1.5px solid #CBD5E1' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: '#0F172A' }}>
                  <FileText style={{ width: '1.125rem', height: '1.125rem', color: '#1E3A5F', flexShrink: 0 }} />
                  <span style={{ fontWeight: 700, color: '#0F172A' }} className="truncate">
                    {parsed.displayName}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={parsed.openUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm btn-secondary flex items-center gap-1.5 font-semibold"
                    style={{ backgroundColor: '#FFFFFF', color: '#1E3A5F', border: '1.5px solid #94A3B8' }}
                  >
                    <ExternalLink style={{ width: '0.875rem', height: '0.875rem' }} />
                    Open Resume
                  </a>
                  <a
                    href={parsed.downloadUrl}
                    target={parsed.isGoogleDrive ? '_blank' : '_self'}
                    rel="noopener noreferrer"
                    download={parsed.displayName}
                    className="btn btn-sm btn-primary flex items-center gap-1.5 font-semibold"
                    style={{ backgroundColor: '#1E3A5F', color: '#FFFFFF', border: '1.5px solid #1E3A5F' }}
                  >
                    <Download style={{ width: '0.875rem', height: '0.875rem' }} />
                    Download
                  </a>
                </div>
              </div>

              {/* Embedded Document Preview / Fallback Card */}
              {iframeError ? (
                <div style={{ padding: '3rem 1.5rem', textAlign: 'center', backgroundColor: '#F8FAFC' }}>
                  <AlertCircle style={{ width: '2.5rem', height: '2.5rem', color: '#D97706', margin: '0 auto 0.75rem' }} />
                  <p style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A' }}>
                    Resume preview is unavailable.
                  </p>
                  <p style={{ fontSize: '0.8125rem', color: '#475569', marginTop: '0.25rem', maxWidth: '28rem', margin: '0.25rem auto 1.25rem' }}>
                    {parsed.isGoogleDrive
                      ? 'The document requires Google authentication or strict viewing permissions. Please open the resume directly in Google Drive.'
                      : 'The file format cannot be rendered in this browser frame.'}
                  </p>
                  <div className="flex justify-center gap-3">
                    <a
                      href={parsed.openUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm btn-primary inline-flex items-center gap-1.5 font-bold"
                      style={{ backgroundColor: '#1E3A5F' }}
                    >
                      <ExternalLink style={{ width: '0.875rem', height: '0.875rem' }} />
                      Open Resume in New Tab
                    </a>
                    <button
                      type="button"
                      onClick={() => setIframeError(false)}
                      className="btn btn-sm btn-secondary inline-flex items-center gap-1.5 font-bold"
                    >
                      <RefreshCw style={{ width: '0.875rem', height: '0.875rem' }} />
                      Retry Preview
                    </button>
                  </div>
                </div>
              ) : (
                <div className="relative w-full" style={{ minHeight: '520px', backgroundColor: '#525659' }}>
                  <iframe
                    src={parsed.previewUrl}
                    title="Student Resume Document Preview"
                    className="w-full border-0"
                    style={{ height: '540px', display: 'block' }}
                    onError={() => setIframeError(true)}
                  />
                  {parsed.isGoogleDrive && (
                    <div className="p-2 bg-slate-100 border-t border-slate-300 text-center text-xs text-slate-700 flex items-center justify-center gap-2">
                      <span>Previewing Google Drive document. If blank or blocked by browser permissions:</span>
                      <a
                        href={parsed.openUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-blue-700 hover:underline inline-flex items-center gap-1"
                      >
                        Open in Google Drive <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div style={{ padding: '2.5rem', textAlign: 'center', backgroundColor: '#F8FAFC', borderRadius: '8px', border: '1.5px dashed #CBD5E1' }}>
            <FileText style={{ width: '2.5rem', height: '2.5rem', color: '#64748B', margin: '0 auto 0.5rem' }} />
            <p style={{ fontSize: '0.875rem', fontWeight: 600, color: '#0F172A' }}>No resume uploaded yet</p>
            <p style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.25rem' }}>Upload or attach a verified resume to enable preview.</p>
          </div>
        )}

      </div>
    </Modal>
  );
}
