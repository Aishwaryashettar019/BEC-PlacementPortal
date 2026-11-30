import React from 'react';
import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, children, maxWidth = 'max-w-2xl' }) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 animate-fadeIn"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={`bg-white w-full ${maxWidth} rounded-xl border border-surface-200 shadow-card-lg flex flex-col max-h-[90vh]`}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-200 flex-shrink-0" style={{ borderColor: '#E2E8F0' }}>
          <h3 style={{ fontSize: '0.9375rem', fontWeight: 700, color: '#0F172A' }}>{title}</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-md hover:bg-surface-100"
            style={{ color: '#475569', border: 'none', background: 'transparent', cursor: 'pointer' }}
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 text-sm" style={{ color: '#334155' }}>
          {children}
        </div>

      </div>
    </div>
  );
}
