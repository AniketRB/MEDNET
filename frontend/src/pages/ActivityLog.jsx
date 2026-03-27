import { useState, useEffect } from 'react'
import { patientAPI } from '../services/api'

export default function ActivityLog() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    patientAPI.scanLogs().then(res => {
      setLogs(res.data.logs)
      setLoading(false)
    })
  }, [])

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Scan Activity Log</div>
        <div className="page-subtitle">All recognition attempts with timestamps</div>
      </div>
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Patient</th>
              <th>Patient ID</th>
              <th>Camera</th>
              <th>Confidence</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading...</td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan={6}><div className="empty-state"><div className="empty-state-icon">📋</div><div className="empty-state-text">No scan activity yet</div></div></td></tr>
            ) : logs.map(log => (
              <tr key={log.id}>
                <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{new Date(log.timestamp).toLocaleString()}</td>
                <td>{log.patient_name}</td>
                <td><span style={{ fontFamily: 'monospace', color: 'var(--accent)', fontSize: 12 }}>{log.patient_id || '—'}</span></td>
                <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{log.camera_id}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="confidence-meter" style={{ width: 60 }}>
                      <div className="confidence-fill" style={{
                        width: `${log.confidence_score * 100}%`,
                        background: log.confidence_score >= 0.82 ? 'var(--success)' : log.confidence_score >= 0.65 ? 'var(--warning)' : 'var(--danger)'
                      }} />
                    </div>
                    <span style={{ fontSize: 12 }}>{(log.confidence_score * 100).toFixed(1)}%</span>
                  </div>
                </td>
                <td>
                  <span className={`badge badge-${log.match_status === 'matched' ? 'high' : log.match_status === 'unknown' ? 'medium' : 'low'}`}>
                    {log.match_status}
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
