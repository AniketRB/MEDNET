import { useState, useRef, useCallback, useEffect } from 'react'
import Webcam from 'react-webcam'
import { useDropzone } from 'react-dropzone'
import { Camera, Upload, CheckCircle, XCircle, ChevronRight, ChevronLeft, UserPlus, Video } from 'lucide-react'
import toast from 'react-hot-toast'
import { patientAPI, scannerAPI } from '../services/api'
import { useNavigate } from 'react-router-dom'

const CAPTURE_ANGLES = [
  { key: 'front', label: 'Face Forward',  instruction: 'Look straight at the camera' },
  { key: 'left',  label: 'Slight Left',   instruction: 'Turn your head slightly to the left' },
  { key: 'right', label: 'Slight Right',  instruction: 'Turn your head slightly to the right' },
  { key: 'up',    label: 'Slight Up',     instruction: 'Tilt your head slightly upward' },
]

const STEPS = ['Patient Details', 'Face Capture', 'Review & Submit']

export default function Register() {
  const navigate = useNavigate()
  const webcamRef = useRef(null)
  const [step, setStep] = useState(0)
  const [captureMode, setCaptureMode] = useState('live')
  const [currentAngle, setCurrentAngle] = useState(0)
  const [captures, setCaptures] = useState({})
  const [uploadedFrames, setUploadedFrames] = useState([])
  const [verifying, setVerifying] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Camera selection
  const [cameras, setCameras] = useState([])
  const [selectedCamera, setSelectedCamera] = useState('')

  useEffect(() => {
    navigator.mediaDevices.enumerateDevices().then(devices => {
      const videoDevices = devices.filter(d => d.kind === 'videoinput')
      setCameras(videoDevices)
      if (videoDevices.length > 0) setSelectedCamera(videoDevices[0].deviceId)
    })
  }, [])

  const [form, setForm] = useState({
    full_name: '', date_of_birth: '', gender: '',
    contact_number: '', blood_group: '', primary_doctor: '',
    department: '', category: 'cash', insurance_id: '',
    abha_id: '', emergency_contact: '', emergency_contact_name: '',
  })

  const handleForm = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }))

  const captureFrame = useCallback(async () => {
    if (!webcamRef.current) return
    const imageSrc = webcamRef.current.getScreenshot()
    if (!imageSrc) return
    setVerifying(true)
    try {
      const res = await scannerAPI.verifyFace(imageSrc)
      if (res.data.valid) {
        const angleKey = CAPTURE_ANGLES[currentAngle].key
        setCaptures(p => ({ ...p, [angleKey]: imageSrc }))
        toast.success(`${CAPTURE_ANGLES[currentAngle].label} captured! Quality: ${(res.data.quality_score * 100).toFixed(0)}%`)
        if (currentAngle < CAPTURE_ANGLES.length - 1) setCurrentAngle(p => p + 1)
      } else {
        toast.error(res.data.message)
      }
    } catch {
      toast.error('Verification failed. Try again.')
    }
    setVerifying(false)
  }, [currentAngle])

  const { getRootProps, getInputProps } = useDropzone({
    accept: { 'image/*': [] },
    maxFiles: 8,
    onDrop: async (files) => {
      const results = []
      for (const file of files) {
        const b64 = await fileToBase64(file)
        setVerifying(true)
        try {
          const res = await scannerAPI.verifyFace(b64)
          results.push({ image: b64, valid: res.data.valid, message: res.data.message, quality: res.data.quality_score })
        } catch {
          results.push({ image: b64, valid: false, message: 'Verification failed' })
        }
        setVerifying(false)
      }
      setUploadedFrames(p => [...p, ...results])
    }
  })

  const fileToBase64 = (file) => new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target.result)
    reader.readAsDataURL(file)
  })

  const validCaptures = captureMode === 'live'
    ? Object.entries(captures).map(([angle, image]) => ({ angle, image }))
    : uploadedFrames.filter(f => f.valid).map(f => ({ angle: 'uploaded', image: f.image }))

  const canSubmit = validCaptures.length >= 2

  const handleSubmit = async () => {
    if (!canSubmit) { toast.error('At least 2 valid face captures required.'); return }
    setSubmitting(true)
    try {
      const profilePicture = captureMode === 'live'
        ? captures['front'] || validCaptures[0]?.image
        : validCaptures[0]?.image
      const payload = {
        ...form,
        profile_picture_base64: profilePicture,
        frames: JSON.stringify(validCaptures),
      }
      const res = await patientAPI.register(payload)
      toast.success(`Patient registered! ID: ${res.data.patient.patient_id}`)
      navigate(`/patients/${res.data.patient.patient_id}`)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Registration failed.')
    }
    setSubmitting(false)
  }

  const validateStep0 = () => {
    const required = ['full_name', 'date_of_birth', 'gender', 'contact_number', 'blood_group']
    return required.every(f => form[f])
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Register Patient</div>
        <div className="page-subtitle">Multi-angle face capture for accurate recognition</div>
      </div>

      {/* Steps */}
      <div className="steps-bar">
        {STEPS.map((label, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <div className={`step ${step === i ? 'active' : step > i ? 'done' : ''}`}>
              <div className="step-circle">{step > i ? <CheckCircle size={16} /> : i + 1}</div>
              <span className="step-label">{label}</span>
            </div>
            {i < STEPS.length - 1 && <div className={`step-line ${step > i ? 'done' : ''}`} />}
          </div>
        ))}
      </div>

      {/* Step 0: Patient Details */}
      {step === 0 && (
        <div className="card">
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 20 }}>Patient Information</div>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input className="form-input" name="full_name" value={form.full_name} onChange={handleForm} placeholder="Enter full name" />
            </div>
            <div className="form-group">
              <label className="form-label">Date of Birth *</label>
              <input className="form-input" type="date" name="date_of_birth" value={form.date_of_birth} onChange={handleForm} />
            </div>
            <div className="form-group">
              <label className="form-label">Gender *</label>
              <select className="form-select" name="gender" value={form.gender} onChange={handleForm}>
                <option value="">Select gender</option>
                <option value="M">Male</option>
                <option value="F">Female</option>
                <option value="O">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Contact Number *</label>
              <input className="form-input" name="contact_number" value={form.contact_number} onChange={handleForm} placeholder="+91 XXXXX XXXXX" />
            </div>
            <div className="form-group">
              <label className="form-label">Blood Group *</label>
              <select className="form-select" name="blood_group" value={form.blood_group} onChange={handleForm}>
                <option value="">Select blood group</option>
                {['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Category</label>
              <select className="form-select" name="category" value={form.category} onChange={handleForm}>
                <option value="cash">Cash</option>
                <option value="insurance">Insurance</option>
                <option value="corporate">Corporate</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Primary Doctor</label>
              <input className="form-input" name="primary_doctor" value={form.primary_doctor} onChange={handleForm} placeholder="Dr. Name" />
            </div>
            <div className="form-group">
              <label className="form-label">Department</label>
              <input className="form-input" name="department" value={form.department} onChange={handleForm} placeholder="e.g. Cardiology" />
            </div>
            <div className="form-group">
              <label className="form-label">ABHA ID</label>
              <input className="form-input" name="abha_id" value={form.abha_id} onChange={handleForm} />
            </div>
            <div className="form-group">
              <label className="form-label">Insurance ID</label>
              <input className="form-input" name="insurance_id" value={form.insurance_id} onChange={handleForm} />
            </div>
            <div className="form-group">
              <label className="form-label">Emergency Contact</label>
              <input className="form-input" name="emergency_contact" value={form.emergency_contact} onChange={handleForm} placeholder="+91 XXXXX XXXXX" />
            </div>
            <div className="form-group">
              <label className="form-label">Emergency Contact Name</label>
              <input className="form-input" name="emergency_contact_name" value={form.emergency_contact_name} onChange={handleForm} />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
            <button
              className="btn btn-primary"
              onClick={() => validateStep0() ? setStep(1) : toast.error('Please fill in all required fields')}
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 1: Face Capture */}
      {step === 1 && (
        <div>
          {/* Mode toggle */}
          <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
            <button className={`btn ${captureMode === 'live' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setCaptureMode('live')}>
              <Camera size={16} /> Live Capture
            </button>
            <button className={`btn ${captureMode === 'upload' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setCaptureMode('upload')}>
              <Upload size={16} /> Upload Photos
            </button>
          </div>

          {captureMode === 'live' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 24 }}>
              <div>
                {/* Camera selector bar */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <Video size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <select
                    className="form-select"
                    style={{ flex: 1 }}
                    value={selectedCamera}
                    onChange={e => setSelectedCamera(e.target.value)}
                  >
                    {cameras.length === 0 && <option value="">No cameras found</option>}
                    {cameras.map((cam, i) => (
                      <option key={cam.deviceId} value={cam.deviceId}>
                        {cam.label || `Camera ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Camera feed — tall enough to be usable */}
                <div
                  className="camera-wrapper scanning"
                  style={{ height: 'min(60vh, 520px)', borderRadius: 12, position: 'relative' }}
                >
                  {selectedCamera ? (
                    <Webcam
                      ref={webcamRef}
                      screenshotFormat="image/jpeg"
                      screenshotQuality={0.9}
                      videoConstraints={{ deviceId: selectedCamera, width: 1280, height: 720 }}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      mirrored={false}
                    />
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', flexDirection: 'column', gap: 12 }}>
                      <Camera size={48} />
                      <span>No camera available</span>
                    </div>
                  )}
                  <div className="scan-status-bar" style={{ color: 'var(--accent)' }}>
                    {verifying
                      ? <><div className="spinner" /> Verifying face...</>
                      : currentAngle < CAPTURE_ANGLES.length
                        ? CAPTURE_ANGLES[currentAngle]?.instruction
                        : '✓ All angles captured'
                    }
                  </div>
                </div>

                <button
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', marginTop: 12, padding: 14, fontSize: 15 }}
                  onClick={captureFrame}
                  disabled={verifying || currentAngle >= CAPTURE_ANGLES.length || !selectedCamera}
                >
                  {verifying
                    ? <><div className="spinner" /> Verifying...</>
                    : currentAngle < CAPTURE_ANGLES.length
                      ? <><Camera size={18} /> Capture — {CAPTURE_ANGLES[currentAngle]?.label}</>
                      : <><CheckCircle size={18} /> All Angles Done</>
                  }
                </button>
              </div>

              {/* Angle checklist */}
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 12 }}>CAPTURED ANGLES</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {CAPTURE_ANGLES.map((angle, i) => (
                    <div key={angle.key} style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: 12, borderRadius: 8,
                      background: currentAngle === i ? 'var(--accent-light)' : 'var(--bg-card)',
                      border: `1px solid ${currentAngle === i ? 'var(--border-accent)' : 'var(--border)'}`,
                    }}>
                      {captures[angle.key] ? (
                        <img src={captures[angle.key]} alt="" style={{ width: 52, height: 52, borderRadius: 6, objectFit: 'cover', border: '2px solid var(--success)' }} />
                      ) : (
                        <div style={{ width: 52, height: 52, borderRadius: 6, background: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13, fontWeight: 700 }}>
                          {i + 1}
                        </div>
                      )}
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 500 }}>{angle.label}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{angle.instruction}</div>
                      </div>
                      {captures[angle.key]
                        ? <CheckCircle size={18} color="var(--success)" />
                        : currentAngle === i
                          ? <div className="spinner" style={{ borderTopColor: 'var(--accent)', width: 16, height: 16 }} />
                          : <div style={{ width: 18 }} />}
                    </div>
                  ))}
                </div>

                {Object.keys(captures).length > 0 && (
                  <div style={{ marginTop: 16, padding: 12, background: 'var(--success-light)', borderRadius: 8, border: '1px solid rgba(16,185,129,0.3)', fontSize: 13, color: 'var(--success)' }}>
                    {Object.keys(captures).length} / {CAPTURE_ANGLES.length} angles captured
                    {canSubmit && ' — ready to continue!'}
                  </div>
                )}
              </div>
            </div>
          )}

          {captureMode === 'upload' && (
            <div>
              <div {...getRootProps()} style={{
                border: '2px dashed var(--border)', borderRadius: 12,
                padding: '48px', textAlign: 'center', cursor: 'pointer',
                background: 'var(--bg-card)', marginBottom: 20,
                transition: 'border-color 0.15s',
              }}>
                <input {...getInputProps()} />
                <Upload size={40} style={{ color: 'var(--text-muted)', margin: '0 auto 12px' }} />
                <div style={{ fontSize: 15, fontWeight: 500 }}>Drop photos here or click to upload</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                  Upload 3–8 photos · Different angles recommended · Max 8 files
                </div>
              </div>
              {uploadedFrames.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                  {uploadedFrames.map((frame, i) => (
                    <div key={i} style={{ borderRadius: 8, overflow: 'hidden', border: `2px solid ${frame.valid ? 'var(--success)' : 'var(--danger)'}`, position: 'relative' }}>
                      <img src={frame.image} alt="" style={{ width: '100%', aspectRatio: 1, objectFit: 'cover' }} />
                      <div style={{ position: 'absolute', top: 6, right: 6, background: frame.valid ? 'var(--success)' : 'var(--danger)', borderRadius: '50%', padding: 2 }}>
                        {frame.valid ? <CheckCircle size={16} color="white" /> : <XCircle size={16} color="white" />}
                      </div>
                      {frame.quality && (
                        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.7)', fontSize: 10, padding: '2px 6px', color: 'white' }}>
                          Quality: {(frame.quality * 100).toFixed(0)}%
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
            <button className="btn btn-secondary" onClick={() => setStep(0)}>
              <ChevronLeft size={16} /> Back
            </button>
            <button
              className="btn btn-primary"
              onClick={() => canSubmit ? setStep(2) : toast.error('Capture at least 2 angles first')}
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Review & Submit */}
      {step === 2 && (
        <div className="card">
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 20 }}>Review & Confirm</div>
          <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 24 }}>
            <div>
              {validCaptures[0] && (
                <img src={validCaptures[0].image} alt="Profile"
                  style={{ width: '100%', borderRadius: 12, border: '2px solid var(--accent)', objectFit: 'cover', aspectRatio: 1 }} />
              )}
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', marginTop: 8 }}>
                {validCaptures.length} face capture{validCaptures.length !== 1 ? 's' : ''} ready
              </div>
            </div>
            <div>
              {[
                ['Full Name', form.full_name],
                ['Date of Birth', form.date_of_birth],
                ['Gender', form.gender === 'M' ? 'Male' : form.gender === 'F' ? 'Female' : 'Other'],
                ['Contact', form.contact_number],
                ['Blood Group', form.blood_group],
                ['Category', form.category],
                ['Doctor', form.primary_doctor || '—'],
                ['Department', form.department || '—'],
                ['ABHA ID', form.abha_id || '—'],
                ['Emergency Contact', form.emergency_contact || '—'],
              ].map(([label, value]) => (
                <div key={label} className="info-row">
                  <span className="info-label">{label}</span>
                  <span className="info-value">{value}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
            <button className="btn btn-secondary" onClick={() => setStep(1)}><ChevronLeft size={16} /> Back</button>
            <button className="btn btn-success" onClick={handleSubmit} disabled={submitting}>
              {submitting ? <><div className="spinner" /> Registering...</> : <><UserPlus size={16} /> Complete Registration</>}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
