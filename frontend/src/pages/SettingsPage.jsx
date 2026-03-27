import { useState, useEffect } from 'react'
import { patientAPI } from '../services/api'
import toast from 'react-hot-toast'

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    high_threshold: '0.82',
    medium_threshold: '0.65',
    default_camera: '0',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    patientAPI.settings().then(res => {
      setSettings(res.data)
      setLoading(false)
    })
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      await patientAPI.updateSettings(settings)
      toast.success('Settings saved!')
    } catch {
      toast.error('Failed to save settings')
    }
    setSaving(false)
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Loading...</div>

  return (
    <div>
      <div className="page-header">
        <div className="page-title">System Settings</div>
        <div className="page-subtitle">Configure recognition thresholds</div>
      </div>

      <div className="card" style={{ maxWidth: 600 }}>
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 20 }}>Recognition Thresholds</div>

        <div className="form-group">
          <label className="form-label">High Confidence Threshold (Auto Match)</label>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <input type="range" min="0.5" max="1" step="0.01"
              value={settings.high_threshold}
              onChange={e => setSettings(p => ({ ...p, high_threshold: e.target.value }))}
              style={{ flex: 1, accentColor: 'var(--success)' }}
            />
            <span style={{ width: 50, textAlign: 'right', color: 'var(--success)', fontWeight: 700 }}>
              {(parseFloat(settings.high_threshold) * 100).toFixed(0)}%
            </span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Above this — auto match, no confirmation needed</div>
        </div>

        <div className="form-group">
          <label className="form-label">Medium Confidence Threshold (Staff Confirmation)</label>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <input type="range" min="0.3" max="0.9" step="0.01"
              value={settings.medium_threshold}
              onChange={e => setSettings(p => ({ ...p, medium_threshold: e.target.value }))}
              style={{ flex: 1, accentColor: 'var(--warning)' }}
            />
            <span style={{ width: 50, textAlign: 'right', color: 'var(--warning)', fontWeight: 700 }}>
              {(parseFloat(settings.medium_threshold) * 100).toFixed(0)}%
            </span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Between medium and high — staff must confirm</div>
        </div>

        <div style={{ padding: 16, background: 'var(--bg-primary)', borderRadius: 8, marginBottom: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>THRESHOLD PREVIEW</div>
          <div style={{ display: 'flex', height: 24, borderRadius: 6, overflow: 'hidden' }}>
            <div style={{ width: `${parseFloat(settings.medium_threshold) * 100}%`, background: 'var(--danger)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: 'white' }}>Unknown</div>
            <div style={{ width: `${(parseFloat(settings.high_threshold) - parseFloat(settings.medium_threshold)) * 100}%`, background: 'var(--warning)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: 'white' }}>Confirm</div>
            <div style={{ flex: 1, background: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: 'white' }}>Auto Match</div>
          </div>
        </div>

        <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </div>
  )
}
