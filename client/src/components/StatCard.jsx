import React from 'react';

// Maps color prop → icon bg/text + value text (using standard Tailwind + inline fallback)
const COLOR_MAP = {
  blue:    { iconBg: '#DBEAFE', iconText: '#1E40AF', valueCls: '#1E3A5F' },
  green:   { iconBg: '#DCFCE7', iconText: '#15803D', valueCls: '#16A34A' },
  amber:   { iconBg: '#FEF3C7', iconText: '#B45309', valueCls: '#D97706' },
  red:     { iconBg: '#FEE2E2', iconText: '#B91C1C', valueCls: '#DC2626' },
  purple:  { iconBg: '#F3E8FF', iconText: '#7C3AED', valueCls: '#7C3AED' },
  emerald: { iconBg: '#DCFCE7', iconText: '#15803D', valueCls: '#16A34A' },
  navy:    { iconBg: '#DBEAFE', iconText: '#1E3A5F', valueCls: '#1E3A5F' },
};

export default function StatCard({ title, value, subtitle, icon: Icon, color = 'blue', trend }) {
  const style = COLOR_MAP[color] || COLOR_MAP.blue;

  return (
    <div className="card p-5 flex items-start justify-between hover:shadow-md transition-shadow duration-150">
      <div className="flex-1 min-w-0">
        <p style={{ fontSize: '0.7rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          {title}
        </p>
        <p style={{ fontSize: '1.5rem', fontWeight: 700, color: style.valueCls, marginTop: '0.25rem', lineHeight: 1.2 }}>
          {value}
        </p>
        {subtitle && (
          <p style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            {trend && <span style={{ color: '#16A34A', fontWeight: 700 }}>{trend}</span>}
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{subtitle}</span>
          </p>
        )}
      </div>
      {Icon && (
        <div style={{
          width: '2.5rem', height: '2.5rem', borderRadius: '0.5rem', flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          marginLeft: '0.75rem',
          backgroundColor: style.iconBg,
        }}>
          <Icon style={{ width: '1.25rem', height: '1.25rem', color: style.iconText }} />
        </div>
      )}
    </div>
  );
}
