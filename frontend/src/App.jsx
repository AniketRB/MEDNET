import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import {
  Camera, UserPlus, Users, ClipboardList,
  BarChart2, Settings, Activity
} from 'lucide-react'
import Scanner from './pages/Scanner'
import Register from './pages/Register'
import Patients from './pages/Patients'
import PatientProfile from './pages/PatientProfile'
import ActivityLog from './pages/ActivityLog'
import QualityDashboard from './pages/QualityDashboard'
import SettingsPage from './pages/SettingsPage'
import './App.css'

const navItems = [
  { to: '/', icon: Camera, label: 'Live Scanner' },
  { to: '/register', icon: UserPlus, label: 'Register Patient' },
  { to: '/patients', icon: Users, label: 'Patients' },
  { to: '/logs', icon: ClipboardList, label: 'Activity Log' },
  { to: '/quality', icon: BarChart2, label: 'Enrollment Quality' },
  { to: '/settings', icon: Settings, label: 'Settings' },
]

export default function App() {
  return (
    <Router>
      <Toaster position="top-right" />
      <div className="app-layout">
        <aside className="sidebar">
          <div className="sidebar-logo">
            <Activity size={28} className="logo-icon" />
            <div>
              <div className="logo-title">MedNet</div>
              <div className="logo-sub">Patient Recognition</div>
            </div>
          </div>
          <nav className="sidebar-nav">
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `nav-item ${isActive ? 'active' : ''}`
                }
              >
                <Icon size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-footer">
            <div className="status-dot" />
            <span>System Online</span>
          </div>
        </aside>
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Scanner />} />
            <Route path="/register" element={<Register />} />
            <Route path="/patients" element={<Patients />} />
            <Route path="/patients/:patientId" element={<PatientProfile />} />
            <Route path="/logs" element={<ActivityLog />} />
            <Route path="/quality" element={<QualityDashboard />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </main>
      </div>
    </Router>
  )
}
