import { useState, useEffect, useRef, useCallback } from 'react'
import Webcam from 'react-webcam'
import { Camera, UserPlus, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { scannerAPI } from '../services/api'
import toast from 'react-hot-toast'

const SCAN_INTERVAL = 1500

export default function Scanner() {
  const webcamRef = useRef(null)
  const canvasRef = useRef(null)
  const intervalRef = useRef(null)
  const navigate = useNavigate()

  const [cameras, setCameras] = useState([])
  const [selectedCamera, setSelectedCamera] = useState('')
  const [scanStatus, setScanStatus] = useState('scanning')
  const [result, setResult] = useState(null)
  const [isScanning] = useState(true)
  const [lastScanTime, setLastScanTime] = useState(null)
  const [bbox, setBbox] = useState(null)
  const [confidenceScore, setConfidenceScore] = useState(0)

  useEffect(() => {
    navigator.mediaDevices.enumerateDevices().then(devices => {
      const videoDevices = devices.filter(d => d.kind === 'videoinput')
      setCameras(videoDevices)
      if (videoDevices.length > 0) setSelectedCamera(videoDevices[0].deviceId)
    })
  }, [])

  // Keep canvas dimensions in sync with the wrapper div
  const syncCanvasSize = useCallback(() => {
    const canvas = canvasRef.current
    if (canvas && canvas.parentElement) {
      canvas.width = canvas.parentElement.clientWidth
      canvas.height = canvas.parentElement.clientHeight
    }
  }, [])

  useEffect(() => {
    syncCanvasSize()
    window.addEventListener('resize', syncCanvasSize)
    return () => window.removeEventListener('resize', syncCanvasSize)
  }, [syncCanvasSize])

  // Redraw bounding box whenever bbox / status / score changes
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    if (!bbox || bbox.length < 4) return

    const video = webcamRef.current?.video
    const vidW = video?.videoWidth || 1280
    const vidH = video?.videoHeight || 720
    const scaleX = canvas.width / vidW
    const scaleY = canvas.height / vidH

    const [x1, y1, x2, y2] = bbox
    const rx = x1 * scaleX
    const ry = y1 * scaleY
    const rw = (x2 - x1) * scaleX
    const rh = (y2 - y1) * scaleY

    const color = scanStatus === 'matched' ? '#10b981'
      : scanStatus === 'unknown' ? '#f59e0b'
      : '#3b82f6'

    // Glowing rect
    ctx.shadowColor = color
    ctx.shadowBlur = 16
    ctx.strokeStyle = color
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.roundRect(rx, ry, rw, rh, 8)
    ctx.stroke()

    // Corner brackets
    ctx.shadowBlur = 0
    ctx.lineWidth = 4
    const cl = 18
    ;[
      [[rx + cl, ry],     [rx, ry],         [rx, ry + cl]],
      [[rx + rw - cl, ry],[rx + rw, ry],     [rx + rw, ry + cl]],
      [[rx, ry + rh - cl],[rx, ry + rh],     [rx + cl, ry + rh]],
      [[rx + rw, ry + rh - cl],[rx + rw, ry + rh],[rx + rw - cl, ry + rh]],
    ].forEach(([a, b, c]) => {
      ctx.beginPath()
      ctx.moveTo(...a)
      ctx.lineTo(...b)
      ctx.lineTo(...c)
      ctx.stroke()
    })

    // Score badge above box
    if (confidenceScore > 0) {
      const label = `${(confidenceScore * 100).toFixed(1)}%`
      ctx.font = 'bold 13px Inter, sans-serif'
      const tw = ctx.measureText(label).width + 12
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(rx, ry - 26, tw, 22, 4)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.shadowBlur = 0
      ctx.fillText(label, rx + 6, ry - 9)
    }
  }, [bbox, scanStatus, confidenceScore])

  const captureAndScan = useCallback(async () => {
    if (!webcamRef.current || !isScanning) return
    const imageSrc = webcamRef.current.getScreenshot()
    if (!imageSrc) return
    try {
      const res = await scannerAPI.recognize(imageSrc, selectedCamera || 'camera_0')
      const data = res.data
      setLastScanTime(new Date())
      if (data.status === 'matched') {
        setScanStatus('matched'); setResult(data.patient)
        setBbox(data.bbox); setConfidenceScore(data.confidence_score)
      } else if (data.status === 'unknown') {
        setScanStatus('unknown'); setResult(null)
        setBbox(data.bbox); setConfidenceScore(data.confidence_score)
      } else if (data.status === 'no_face') {
        setScanStatus('no_face'); setResult(null); setBbox(null); setConfidenceScore(0)
      } else if (data.status === 'poor_quality') {
        setScanStatus('poor_quality'); setBbox(null)
      }
    } catch { /* silent */ }
  }, [isScanning, selectedCamera])

  useEffect(() => {
    intervalRef.current = setInterval(captureAndScan, SCAN_INTERVAL)
    return () => clearInterval(intervalRef.current)
  }, [captureAndScan])

  const statusConfig = {
    scanning:     { color: 'var(--accent)',    label: 'Scanning...',           icon: <div className="spinner" /> },
    matched:      { color: 'var(--success)',    label: 'Patient Identified',    icon: <CheckCircle size={16} /> },
    unknown:      { color: 'var(--warning)',    label: 'Unknown Face Detected', icon: <AlertCircle size={16} /> },
    no_face:      { color: 'var(--text-muted)', label: 'No Face Detected',     icon: <Camera size={16} /> },
    poor_quality: { color: 'var(--warning)',    label: 'Move Closer',           icon: <AlertCircle size={16} /> },
  }
  const current = statusConfig[scanStatus] || statusConfig.scanning
  const cameraClass = scanStatus === 'matched' ? 'matched' : scanStatus === 'unknown' ? 'unknown' : 'scanning'

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Live Scanner</div>
        <div className="page-subtitle">Continuous face recognition — running 24/7</div>
      </div>

      <div className="scanner-layout">
        {/* Camera feed */}
        <div className={`camera-wrapper ${cameraClass}`}>
          {selectedCamera && (
            <Webcam
              ref={webcamRef}
              screenshotFormat="image/jpeg"
              screenshotQuality={0.85}
              videoConstraints={{ deviceId: selectedCamera, width: 1280, height: 720 }}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              mirrored={false}
            />
          )}

          {/* BBox canvas — sits on top of the video, pointer-events:none */}
          <canvas
            ref={canvasRef}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          />

          {/* Status bar */}
          <div className="scan-status-bar" style={{ color: current.color }}>
            {current.icon}
            <span>{current.label}</span>
            {lastScanTime && (
              <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                {lastScanTime.toLocaleTimeString()}
              </span>
            )}
          </div>

          {/* Camera selector */}
          <div className="camera-select-bar">
            <select className="camera-select" value={selectedCamera} onChange={e => setSelectedCamera(e.target.value)}>
              {cameras.map((cam, i) => (
                <option key={cam.deviceId} value={cam.deviceId}>{cam.label || `Camera ${i + 1}`}</option>
              ))}
            </select>
            <button
              className="btn btn-secondary"
              style={{ padding: '8px 12px', background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)' }}
              onClick={() => { setScanStatus('scanning'); setResult(null); setBbox(null); setConfidenceScore(0) }}
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>

        {/* Result panel */}
        <div className="result-panel">
          <div className="card card-sm">
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>MATCH CONFIDENCE</div>
            <div style={{ fontSize: 28, fontWeight: 700, color: current.color }}>
              {(confidenceScore * 100).toFixed(1)}%
            </div>
            <div className="confidence-meter">
              <div className="confidence-fill" style={{
                width: `${confidenceScore * 100}%`,
                background: confidenceScore >= 0.82 ? 'var(--success)' : confidenceScore >= 0.65 ? 'var(--warning)' : 'var(--danger)'
              }} />
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
              High ≥82% · Medium ≥65% · Low &lt;65%
            </div>
          </div>

          {scanStatus === 'matched' && result && (
            <div className="patient-result-card matched">
              <div className="result-header">
                {result.profile_picture_url
                  ? <img src={result.profile_picture_url} alt="" className="result-avatar" />
                  : <div className="result-avatar-placeholder">{result.full_name?.[0]}</div>}
                <div className="result-info">
                  <div className="result-name">{result.full_name}</div>
                  <div className="result-pid">{result.patient_id}</div>
                  <span className={`badge badge-${result.category}`} style={{ marginTop: 4 }}>{result.category}</span>
                </div>
              </div>
              <div className="result-body">
                {[
                  ['Age', `${result.age} years`],
                  ['Blood Group', result.blood_group],
                  ['Doctor', result.primary_doctor || '—'],
                  ['Department', result.department || '—'],
                  ['Last Visit', result.last_visit ? new Date(result.last_visit).toLocaleDateString() : 'First Visit'],
                ].map(([label, value]) => (
                  <div key={label} className="info-row">
                    <span className="info-label">{label}</span>
                    <span className="info-value">{value}</span>
                  </div>
                ))}
              </div>
              <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border)' }}>
                <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => navigate(`/patients/${result.patient_id}`)}>
                  View Full Profile
                </button>
              </div>
            </div>
          )}

          {scanStatus === 'unknown' && (
            <div className="patient-result-card unknown">
              <div className="result-header">
                <div className="result-avatar-placeholder" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}>?</div>
                <div className="result-info">
                  <div className="result-name">Unknown Patient</div>
                  <div className="result-pid">Not found in database</div>
                </div>
              </div>
              <div className="result-body">
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
                  Face doesn't match any registered patient. Register them now?
                </p>
                <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => navigate('/register')}>
                  <UserPlus size={16} /> Register Patient
                </button>
              </div>
            </div>
          )}

          {(scanStatus === 'scanning' || scanStatus === 'no_face') && (
            <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
              <Camera size={48} style={{ color: 'var(--text-muted)', margin: '0 auto 12px' }} />
              <div style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Waiting for face detection...</div>
              <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 6 }}>Position patient in front of camera</div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
