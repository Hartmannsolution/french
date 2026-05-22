import { NavLink, Route, Routes } from 'react-router-dom'
import DashboardPage from './pages/DashboardPage.jsx'
import StudyPage from './pages/StudyPage.jsx'
import DecksPage from './pages/DecksPage.jsx'
import AddCardPage from './pages/AddCardPage.jsx'
import ReviewQueuePage from './pages/ReviewQueuePage.jsx'
import StatsPage from './pages/StatsPage.jsx'
import SettingsPage from './pages/SettingsPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import './App.css'

const navItems = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/study', label: 'Study' },
  { to: '/decks', label: 'Decks' },
  { to: '/add-card', label: 'Add Card' },
  { to: '/review-queue', label: 'Review Queue' },
  { to: '/stats', label: 'Stats' },
  { to: '/settings', label: 'Settings' },
]

function App() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Spaced Repetition</p>
          <h1>Anki-style French Trainer</h1>
        </div>
      </header>

      <nav className="route-nav" aria-label="Main navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `route-link${isActive ? ' route-link-active' : ''}`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <main className="content">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/study" element={<StudyPage />} />
          <Route path="/decks" element={<DecksPage />} />
          <Route path="/add-card" element={<AddCardPage />} />
          <Route path="/review-queue" element={<ReviewQueuePage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
