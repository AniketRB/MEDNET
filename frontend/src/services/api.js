import axios from 'axios'

const API = axios.create({
  baseURL: 'http://127.0.0.1:8000/api',
  timeout: 30000,
})

export const patientAPI = {
  list: (params) => API.get('/patients/', { params }),
  get: (patientId) => API.get(`/patients/${patientId}/`),
  register: (data) => API.post('/patients/register/', data),
  update: (patientId, data) => API.put(`/patients/${patientId}/`, data),
  delete: (patientId) => API.delete(`/patients/${patientId}/`),
  scanLogs: () => API.get('/patients/logs/scan/'),
  settings: () => API.get('/patients/settings/system/'),
  updateSettings: (data) => API.post('/patients/settings/system/', data),
  enrollmentQuality: () => API.get('/patients/quality/enrollment/'),
}

export const scannerAPI = {
  recognize: (imageBase64, cameraId) =>
    API.post('/scanner/recognize/', { image: imageBase64, camera_id: cameraId }),
  verifyFace: (imageBase64) =>
    API.post('/scanner/verify-face/', { image: imageBase64 }, { timeout: 60000 }),
}

export default API
