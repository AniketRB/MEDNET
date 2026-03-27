import { useState, useEffect } from 'react'
import { patientAPI } from '../services/api'

export default function QualityDashboard() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({ good: 0, poor: 0, total: 0 })

  useEffect(() => {
    patientAPI.enrollmentQuality().then(res => {
      const patients = res.data.patients
      setData(patients)
      setStats({
        total: patients.length,
        good: patients.filter(p => !p.needs_reenroll).length,
        poor: patients.filter(p => p.needs_reenroll).length,
      })
      setLoading(false)
    })
  }, [])

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Enrollment Quality</div>
        <div className="page-subtitle">Face embedding quality per patient</div>
      </div>

      <div className="stats-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 24 }}>
        {[
          { label: 'Total Patients', value: stats.total, color: 'var(--accent)' },
          { label: 'Good Enrollment', value: stats.good, color: 'var(--success)' },
          { label: 'Needs Re-enrollment', value: stats.poor, color: 'var(--warning)' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-label">{s.label}</div>
            <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Patient</th>
              <th>ID</th>
              <th>Embeddings</th>
              <th>Avg Quality</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading...</td></tr>
            ) : data.map(p => (
              <tr key={p.patient_id}>
                <td style={{ fontWeight: 500 }}>{p.full_name}</td>
                <td><span style={{ fontFamily: 'monospace', color: 'var(--accent)', fontSize: 12 }}>{p.patient_id}</span></td>
                <td>
                  <span style={{ color: p.embedding_count >= 3 ? 'var(--success)' : 'var(--warning)', fontWeight: 600 }}>
                    {p.embedding_count}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="confidence-meter" style={{ width: 80 }}>
                      <div className="confidence-fill" style={{
                        width: `${p.avg_quality_score * 100}%`,
                        background: p.avg_quality_score >= 0.7 ? 'var(--success)' : p.avg_quality_score >= 0.5 ? 'var(--warning)' : 'var(--danger)'
                      }} />
                    </div>
                    <span style={{ fontSize: 12 }}>{(p.avg_quality_score * 100).toFixed(0)}%</span>
                  </div>
                </td>
                <td>
                  <span className={`badge ${p.needs_reenroll ? 'badge-medium' : 'badge-high'}`}>
                    {p.needs_reenroll ? 'Re-enroll' : 'Good'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
