import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Eye, Pencil, Trash2, UserPlus } from 'lucide-react'
import { patientAPI } from '../services/api'
import toast from 'react-hot-toast'

export default function Patients() {
  const navigate = useNavigate()
  const [patients, setPatients] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [bloodGroup, setBloodGroup] = useState('')
  const [deleting, setDeleting] = useState(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await patientAPI.list({ search, category, blood_group: bloodGroup })
      setPatients(res.data.patients)
      setTotal(res.data.total)
    } catch {
      toast.error('Failed to load patients')
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [search, category, bloodGroup])

  const handleDelete = async (patientId, name) => {
    if (!window.confirm(`Delete patient ${name}? This will permanently remove all their data and face embeddings.`)) return
    setDeleting(patientId)
    try {
      await patientAPI.delete(patientId)
      toast.success('Patient deleted successfully')
      load()
    } catch {
      toast.error('Failed to delete patient')
    }
    setDeleting(null)
  }

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div className="page-title">Registered Patients</div>
          <div className="page-subtitle">{total} patients in database</div>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/register')}>
          <UserPlus size={16} /> Register New
        </button>
      </div>

      {/* Filters */}
      <div className="search-bar">
        <div className="search-input-wrapper">
          <Search size={16} className="search-icon" />
          <input
            className="search-input"
            placeholder="Search by name or patient ID..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className="form-select" style={{ width: 150 }} value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">All Categories</option>
          <option value="cash">Cash</option>
          <option value="insurance">Insurance</option>
          <option value="corporate">Corporate</option>
        </select>
        <select className="form-select" style={{ width: 130 }} value={bloodGroup} onChange={e => setBloodGroup(e.target.value)}>
          <option value="">All Blood Groups</option>
          {['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Patient</th>
              <th>ID</th>
              <th>Age</th>
              <th>Blood Group</th>
              <th>Category</th>
              <th>Doctor</th>
              <th>Department</th>
              <th>Faces</th>
              <th>Last Visit</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading...</td></tr>
            ) : patients.length === 0 ? (
              <tr>
                <td colSpan={10}>
                  <div className="empty-state">
                    <div className="empty-state-icon">👥</div>
                    <div className="empty-state-text">No patients found</div>
                    <div className="empty-state-sub">Register your first patient to get started</div>
                  </div>
                </td>
              </tr>
            ) : patients.map(p => (
              <tr key={p.patient_id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {p.profile_picture_url ? (
                      <img src={p.profile_picture_url} alt="" className="table-avatar" />
                    ) : (
                      <div className="table-avatar-placeholder">{p.full_name?.[0]}</div>
                    )}
                    <div>
                      <div style={{ fontWeight: 500 }}>{p.full_name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.gender === 'M' ? 'Male' : p.gender === 'F' ? 'Female' : 'Other'}</div>
                    </div>
                  </div>
                </td>
                <td><span style={{ fontFamily: 'monospace', color: 'var(--accent)' }}>{p.patient_id}</span></td>
                <td>{p.age}</td>
                <td><span className="badge badge-info">{p.blood_group}</span></td>
                <td><span className={`badge badge-${p.category}`}>{p.category}</span></td>
                <td style={{ color: 'var(--text-secondary)' }}>{p.primary_doctor || '—'}</td>
                <td style={{ color: 'var(--text-secondary)' }}>{p.department || '—'}</td>
                <td>
                  <span style={{ color: p.embedding_count >= 3 ? 'var(--success)' : 'var(--warning)', fontWeight: 600 }}>
                    {p.embedding_count}
                  </span>
                </td>
                <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                  {p.last_visit ? new Date(p.last_visit).toLocaleDateString() : 'Never'}
                </td>
                <td>
                  <div className="action-btns">
                    <button className="btn btn-secondary" style={{ padding: '6px 10px' }} onClick={() => navigate(`/patients/${p.patient_id}`)}>
                      <Eye size={14} />
                    </button>
                    <button className="btn btn-secondary" style={{ padding: '6px 10px' }} onClick={() => navigate(`/patients/${p.patient_id}?edit=true`)}>
                      <Pencil size={14} />
                    </button>
                    <button
                      className="btn btn-danger"
                      style={{ padding: '6px 10px' }}
                      onClick={() => handleDelete(p.patient_id, p.full_name)}
                      disabled={deleting === p.patient_id}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
