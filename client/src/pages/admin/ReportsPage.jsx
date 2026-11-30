import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { FileSpreadsheet, Printer, Award, Users, History } from 'lucide-react';

export default function ReportsPage() {
  const [stats, setStats] = useState(null);
  const [students, setStudents] = useState([]);
  const [historyData, setHistoryData] = useState(null);

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const [analyticsRes, studentsRes, historyRes] = await Promise.all([
        api.getAnalytics(), api.getStudents(), api.getPlacementHistory()
      ]);
      if (analyticsRes.success) setStats(analyticsRes.stats || analyticsRes);
      if (studentsRes.success) setStudents(studentsRes.students || []);
      if (historyRes.success) setHistoryData(historyRes);
    } catch (err) { console.error(err); }
  };

  const activeBatch = students.find(s => s.batch)?.batch || 2028;

  const placedList = students.filter(s =>
    ['Placed', 'Selected / Offer Received', 'Selected', 'PLACED', 'SELECTED'].includes(s.placementStatus) &&
    Boolean(s.placedCompany && s.placedCompany.trim())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }} className="animate-fadeIn">

      {/* Controls - hidden on print */}
      <div className="card p-4 no-print" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
        <div>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileSpreadsheet style={{ width: '1.25rem', height: '1.25rem', color: '#1E3A5F' }} />
            Official Placement Report & Audit Logs
          </h2>
          <p style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.25rem' }}>
            Basaveshwar Engineering College · {activeBatch} Placement Batch
          </p>
        </div>
        <button onClick={() => window.print()} className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }}>
          <Printer style={{ width: '0.875rem', height: '0.875rem' }} /> Print / Save PDF
        </button>
      </div>

      {/* Printable report sheet */}
      <div style={{
        backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px',
        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.07)', padding: '2rem',
        display: 'flex', flexDirection: 'column', gap: '2rem'
      }} className="print:shadow-none print:border-none">

        {/* Letterhead Header */}
        <div style={{ textAlign: 'center', paddingBottom: '1.5rem', borderBottom: '2px solid #0F172A' }}>
          <p style={{ fontSize: '0.72rem', fontWeight: 700, color: '#B45309', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
            B. V. V. Sangha's
          </p>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0F172A', textTransform: 'uppercase', letterSpacing: '-0.02em', margin: '0.25rem 0' }}>
            Basaveshwar Engineering College, Bagalkote
          </h1>
          <p style={{ fontSize: '0.875rem', fontWeight: 700, color: '#1E3A5F' }}>
            Department of Information Science and Engineering
          </p>
          <p style={{ fontSize: '0.72rem', color: '#475569', fontFamily: 'monospace', marginTop: '0.25rem' }}>
            Graduation Batch: {activeBatch} | Campus Placement Portal — Official Audit Report
          </p>
        </div>

        {/* Executive Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '1rem', padding: '1rem', backgroundColor: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
          {[
            { label: 'Total Registered', value: stats?.totalStudents || students.length || 0, color: '#0F172A' },
            { label: 'Students Placed',  value: stats?.totalPlaced ?? placedList.length,   color: '#15803D' },
            { label: 'Unplaced Students', value: stats?.totalUnplaced ?? ((stats?.totalStudents || students.length || 0) - (stats?.totalPlaced ?? placedList.length)), color: '#DC2626' },
            { label: 'Placement Rate',   value: `${stats?.placementRate || 0}%`, color: '#B45309' },
            {
              label: 'Highest Package',
              value: stats?.highestPackage && Number(stats.highestPackage) > 0 ? `₹ ${stats.highestPackage} LPA` : 'Not available',
              color: '#1E3A5F'
            },
          ].map(item => (
            <div key={item.label}>
              <span style={{ fontSize: '0.65rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block' }}>
                {item.label}
              </span>
              <p style={{ fontSize: '1.35rem', fontWeight: 800, fontFamily: 'monospace', color: item.color, marginTop: '0.125rem' }}>
                {item.value}
              </p>
            </div>
          ))}
        </div>

        {/* Current Placement Offers Summary */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <Award style={{ width: '1.25rem', height: '1.25rem', color: '#15803D' }} />
            <h3 style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0F172A', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Current Batch Placement Offers ({placedList.length} Students)
            </h3>
          </div>

          <div style={{ border: '1px solid #E2E8F0', borderRadius: '8px', overflow: 'hidden' }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Candidate Name</th>
                  <th>USN</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Company & Role</th>
                  <th>Offer Status</th>
                  <th className="text-right">Package</th>
                </tr>
              </thead>
              <tbody>
                {placedList.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', color: '#64748B', padding: '2rem', fontSize: '0.875rem' }}>
                      No placed students recorded yet
                    </td>
                  </tr>
                ) : placedList.map((s, i) => (
                  <tr key={i}>
                    <td style={{ color: '#64748B' }}>{i + 1}</td>
                    <td style={{ fontWeight: 700, color: '#0F172A' }}>{s.name || s.fullName}</td>
                    <td style={{ fontFamily: 'monospace', color: '#1E3A5F', fontWeight: 600 }}>{s.usn}</td>
                    <td style={{ color: '#334155' }}>{s.department}</td>
                    <td><span style={{ fontSize: '0.7rem', fontWeight: 700, color: s.placementStatus === 'Placed' ? '#16A34A' : '#B45309' }}>{s.placementStatus}</span></td>
                    <td>
                      <div style={{ fontWeight: 700, color: '#15803D' }}>{s.placedCompany || '—'}</div>
                      <div style={{ fontSize: '0.7rem', color: '#64748B' }}>{s.placedRole || 'Software Development'}</div>
                    </td>
                    <td style={{ fontSize: '0.72rem', color: '#B45309', fontWeight: 600 }}>{s.offerStatus || 'Letter Received'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: '#0F172A' }}>
                      {s.placedPackage && Number(s.placedPackage) > 0 ? `₹ ${s.placedPackage} LPA` : 'Not specified'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Historical Batches Archive */}
        {historyData?.historicalYears && historyData.historicalYears.length > 0 ? (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <History style={{ width: '1.25rem', height: '1.25rem', color: '#1E3A5F' }} />
              <h3 style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0F172A', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Historical Placement Archives
              </h3>
            </div>
            <div style={{ border: '1px solid #E2E8F0', borderRadius: '8px', overflow: 'hidden' }}>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Academic Year</th>
                    <th>Eligible Candidates</th>
                    <th>Total Placed</th>
                    <th>Placement Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {historyData.historicalYears.map((h, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 700, color: '#0F172A', fontFamily: 'monospace' }}>{h.academicYear}</td>
                      <td style={{ fontFamily: 'monospace', color: '#334155' }}>{h.totalEligible}</td>
                      <td style={{ fontWeight: 700, color: '#15803D', fontFamily: 'monospace' }}>{h.totalPlaced}</td>
                      <td style={{ fontWeight: 800, color: '#1E3A5F' }}>{h.placementRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <History style={{ width: '1.25rem', height: '1.25rem', color: '#1E3A5F' }} />
              <h3 style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0F172A', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Historical Placement Archives
              </h3>
            </div>
            <div style={{ border: '1px dashed #CBD5E1', borderRadius: '8px', padding: '1.5rem', textAlign: 'center', color: '#64748B', fontSize: '0.875rem', backgroundColor: '#F8FAFC' }}>
              No historical placement archive data available
            </div>
          </div>
        )}

        {/* Official Signatures (Two-Column Layout: Left TPO, Right Principal) */}
        <div style={{
          paddingTop: '2.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          fontSize: '0.75rem',
          color: '#475569',
          borderTop: '2px solid #0F172A'
        }}>
          <div style={{ textAlign: 'center', minWidth: '240px' }}>
            <p style={{ fontWeight: 700, color: '#0F172A', marginBottom: '2.5rem' }}>Dr. S. G. Kambalimath</p>
            <p style={{ borderTop: '1px solid #0F172A', paddingTop: '0.25rem', paddingLeft: '1rem', paddingRight: '1rem' }}>
              Training & Placement Officer (TPO)
            </p>
          </div>
          <div style={{ textAlign: 'center', minWidth: '240px' }}>
            <p style={{ fontWeight: 700, color: '#0F172A', marginBottom: '2.5rem' }}>Dr. B. R. Hiremath</p>
            <p style={{ borderTop: '1px solid #0F172A', paddingTop: '0.25rem', paddingLeft: '1rem', paddingRight: '1rem' }}>
              Principal · Basaveshwar Engineering College
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
