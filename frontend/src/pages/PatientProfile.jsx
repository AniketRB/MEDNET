import { useState, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Pencil, Trash2, Save, X } from 'lucide-react'
import { patientAPI } from '../services/api'
import toast from 'react-hot-toast'

export default function PatientProfile() {
  const { patientId } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [patient, setPatient] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(searchParams.get('edit') === 'true')
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)

  const load = async () => {
    try {
      const res = await patientAPI.get(patientId)
      setPatient(res.data)
      setForm(res.data)
    } catch {
      toast.error('Patient not found')
      navigate('/patients')
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [patientId])

  const handleSave = async () => {
    setSaving(true)
    try {
      await patientAPI.update(patientId, form)
      toast.success('Patient updated successfully')
      setEditing(false)
      load()
    } catch {
      toast.error('Failed to update patient')
    }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!window.confirm(`Permanently delete ${patient.full_name}? All face data will be removed.`)) return
    try {
      await patientAPI.delete(patientId)
      toast.success('Patient deleted')
      navigate('/patients')
    } catch {
      toast.error('Delete failed')
    }
  }

  const handleForm = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }))

  if (loading) return <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>Loading...</div>
  if (!patient) return null

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-secondary" style={{ padding: '8px 12px' }} onClick={() => navigate('/patients')}>
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="page-title">{patient.full_name}</div>
            <div className="page-subtitle">{patient.patient_id}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {editing ? (
            <>
              <button className="btn btn-secondary" onClick={() => setEditing(false)}><X size={16} /> Cancel</button>
              <button className="btn btn-success" onClick={handleSave} disabled={saving}>
                {saving ? <><div className="spinner" /> Saving...</> : <><Save size={16} /> Save Changes</>}
              </button>
            </>
          ) : (
            <>
              <button className="btn btn-secondary" onClick={() => setEditing(true)}><Pencil size={16} /> Edit</button>
              <button className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} /> Delete</button>
            </>
          )}
        </div>
      </div>

      <div className="profile-layout">
        {/* Left: Avatar + stats */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ textAlign: 'center' }}>
            {patient.profile_picture_url ? (
              <img src={patient.profile_picture_url} alt="" className="profile-avatar" />
            ) : (
              <div className="profile-avatar-placeholder">{patient.full_name?.[0]}</div>
            )}
            <div style={{ fontSize: 18, fontWeight: 700 }}>{patient.full_name}</div>
            <div style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>{patient.patient_id}</div>
            <span className={`badge badge-${patient.category}`} style={{ marginTop: 8 }}>{patient.category}</span>
          </div>

          <div className="card">
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>FACE EMBEDDINGS</div>
            {patient.embeddings?.map(emb => (
              <div key={emb.face_id} style={{
                padding: '8px 0', borderBottom: '1px solid var(--border)',
                display: 'flex', justifyContent: 'space-between', fontSize: 12
              }}>
                <span style={{ color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{emb.face_id}</span>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="badge badge-info">{emb.angle_label}</span>
                  <span style={{ color: 'var(--success)' }}>{(emb.quality_score * 100).toFixed(0)}%</span>
                </div>
              </div>
            ))}
            <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-muted)' }}>
              {patient.embedding_count} embeddings stored
            </div>
          </div>
        </div>

        {/* Right: Details */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Personal Information</div>
            {editing ? (
              <div className="form-grid">
                {[
                  { label: 'Full Name', name: 'full_name', type: 'text' },
                  { label: 'Date of Birth', name: 'date_of_birth', type: 'date' },
                  { label: 'Contact Number', name: 'contact_number', type: 'text' },
                  { label: 'Emergency Contact', name: 'emergency_contact', type: 'text' },
                  { label: 'Emergency Contact Name', name: 'emergency_contact_name', type: 'text' },
                  { label: 'ABHA ID', name: 'abha_id', type: 'text' },
                  { label: 'Insurance ID', name: 'insurance_id', type: 'text' },
                  { label: 'Primary Doctor', name: 'primary_doctor', type: 'text' },
                  { label: 'Department', name: 'department', type: 'text' },
                ].map(({ label, name, type }) => (
                  <div key={name} className="form-group">
                    <label className="form-label">{label}</label>
                    <input className="form-input" name={name} type={type} value={form[name] || ''} onChange={handleForm} />
                  </div>
                ))}
                <div className="form-group">
                  <label className="form-label">Gender</label>
                  <select className="form-select" name="gender" value={form.gender || ''} onChange={handleForm}>
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                    <option value="O">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Blood Group</label>
                  <select className="form-select" name="blood_group" value={form.blood_group || ''} onChange={handleForm}>
                    {['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="form-select" name="category" value={form.category || ''} onChange={handleForm}>
                    <option value="cash">Cash</option>
                    <option value="insurance">Insurance</option>
                    <option value="corporate">Corporate</option>
                  </select>
                </div>
              </div>
            ) : (
              <div>
                {[
                  ['Full Name', patient.full_name],
                  ['Date of Birth', patient.date_of_birth],
                  ['Age', `${patient.age} years`],
                  ['Gender', patient.gender === 'M' ? 'Male' : patient.gender === 'F' ? 'Female' : 'Other'],
                  ['Contact Number', patient.contact_number],
                  ['Blood Group', patient.blood_group],
                  ['Category', patient.category],
                  ['Primary Doctor', patient.primary_doctor || '—'],
                  ['Department', patient.department || '—'],
                  ['ABHA ID', patient.abha_id || '—'],
                  ['Insurance ID', patient.insurance_id || '—'],
                  ['Emergency Contact', patient.emergency_contact || '—'],
                  ['Emergency Contact Name', patient.emergency_contact_name || '—'],
                  ['Last Visit', patient.last_visit ? new Date(patient.last_visit).toLocaleString() : 'No visits yet'],
                  ['Registered On', new Date(patient.created_at).toLocaleDateString()],
                ].map(([label, value]) => (
                  <div key={label} className="info-row">
                    <span className="info-label">{label}</span>
                    <span className="info-value">{value}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
