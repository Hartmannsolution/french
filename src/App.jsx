import { useEffect, useMemo, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useJwtAuth } from './context/JwtAuthContext.jsx'
import { apiGet, apiPatch } from './lib/apiClient.js'
import DashboardPage from './pages/DashboardPage.jsx'
import StudyPage from './pages/StudyPage.jsx'
import DecksPage from './pages/DecksPage.jsx'
import AddCardPage from './pages/AddCardPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import ReviewQueuePage from './pages/ReviewQueuePage.jsx'
import StatsPage from './pages/StatsPage.jsx'
import SettingsPage from './pages/SettingsPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import './App.css'

const DEFAULT_SUBJECT = 'francais'
const DEFAULT_SUBJECT_OPTIONS = [DEFAULT_SUBJECT, 'anglais', 'espagnol', 'histoire', 'maths']
const SUBJECT_OPTIONS_KEY = 'subjectOptions'
const SUBJECT_METADATA_KEY = 'subjectMetadata'
const SUBJECT_ALIAS_MAP = {
  histoire: 'history',
}
const TOPIC_DISPLAY_NAME_MAP = {
  francais: 'Français',
  anglais: 'English',
  espagnol: 'Español',
  allemand: 'Deutsch',
  danois: 'Dansk',
  history: 'History',
  maths: 'Math',
}

const navItems = [
  { path: '', label: 'Dashboard', end: true },
  { path: 'study', label: 'Study' },
  { path: 'decks', label: 'Decks' },
  { path: 'add-card', label: 'Add Card' },
  { path: 'review-queue', label: 'Review Queue' },
  { path: 'stats', label: 'Stats' },
  { path: 'settings', label: 'Settings' },
]

function toSubjectSlug(text) {
  const normalized = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  return normalized
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
}

function canonicalSubjectSlug(text) {
  const slug = toSubjectSlug(text)
  return SUBJECT_ALIAS_MAP[slug] || slug
}

function formatSubjectTitle(subject) {
  if (subject === 'francais') return 'French'
  return String(subject || '')
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function readSubjectOptions() {
  try {
    return JSON.parse(window.localStorage.getItem(SUBJECT_OPTIONS_KEY) || '[]')
      .map((item) => canonicalSubjectSlug(item))
      .filter(Boolean)
  } catch {
    return []
  }
}

function writeSubjectOptions(options) {
  window.localStorage.setItem(SUBJECT_OPTIONS_KEY, JSON.stringify(options))
}

function readSubjectMetadata() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SUBJECT_METADATA_KEY) || '{}')
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeSubjectMetadata(metadata) {
  window.localStorage.setItem(SUBJECT_METADATA_KEY, JSON.stringify(metadata))
}

function toTopicModel(subject, metadata) {
  const record = metadata?.[subject] || {}
  const fallbackName = TOPIC_DISPLAY_NAME_MAP[subject] || formatSubjectTitle(subject)
  const name = String(record.name || '').trim() || fallbackName
  const description = String(record.description || '').trim()
  return { subject, name, description }
}

function SubjectShell() {
  const navigate = useNavigate()
  const { subject: routeSubject } = useParams()
  const { enabled: authEnabled, user, logout } = useJwtAuth()
  const subject = canonicalSubjectSlug(routeSubject) || DEFAULT_SUBJECT
  const [subjectInput, setSubjectInput] = useState(subject)
  const [subjectMetadata, setSubjectMetadata] = useState({})

  useEffect(() => {
    if (subject !== routeSubject) {
      navigate(`/${subject}`, { replace: true })
      return
    }
    setSubjectInput(subject)
  }, [navigate, routeSubject, subject])

  useEffect(() => {
    const existing = readSubjectOptions()
    const defaults = DEFAULT_SUBJECT_OPTIONS.map((option) => canonicalSubjectSlug(option)).filter(Boolean)
    const merged = [...new Set([...defaults, ...existing, subject])]
    writeSubjectOptions(merged)

    const rawMetadata = readSubjectMetadata()
    const existingMetadata = {}
    for (const [rawKey, value] of Object.entries(rawMetadata)) {
      const nextKey = canonicalSubjectSlug(rawKey)
      if (!nextKey) continue
      existingMetadata[nextKey] = {
        ...(existingMetadata[nextKey] || {}),
        ...(value && typeof value === 'object' ? value : {}),
      }
    }
    let changed = false
    for (const slug of merged) {
      const mappedName = TOPIC_DISPLAY_NAME_MAP[slug]
      if (!existingMetadata[slug]) {
        existingMetadata[slug] = {
          name: mappedName || formatSubjectTitle(slug),
          description: '',
        }
        changed = true
      } else if (mappedName && String(existingMetadata[slug].name || '').trim() !== mappedName) {
        existingMetadata[slug].name = mappedName
        changed = true
      }
    }
    if (changed) {
      writeSubjectMetadata(existingMetadata)
    }
    setSubjectMetadata(existingMetadata)
  }, [subject])

  const subjectOptions = useMemo(() => {
    const stored = readSubjectOptions()
    const defaults = DEFAULT_SUBJECT_OPTIONS.map((option) => canonicalSubjectSlug(option)).filter(Boolean)
    return [...new Set([...defaults, ...stored, subject])]
  }, [subject])

  const currentTopic = useMemo(() => toTopicModel(subject, subjectMetadata), [subject, subjectMetadata])
  const topics = useMemo(
    () => subjectOptions.map((slug) => toTopicModel(slug, subjectMetadata)),
    [subjectOptions, subjectMetadata],
  )

  const basePath = `/${subject}`

  const onSubjectChange = (next) => {
    const normalized = canonicalSubjectSlug(next)
    if (!normalized) return
    const nextOptions = [...new Set([...subjectOptions, normalized])]
    writeSubjectOptions(nextOptions)

    const existingMetadata = readSubjectMetadata()
    if (!existingMetadata[normalized]) {
      const prettyName = String(next || '').trim() || TOPIC_DISPLAY_NAME_MAP[normalized] || formatSubjectTitle(normalized)
      existingMetadata[normalized] = { name: prettyName, description: '' }
      writeSubjectMetadata(existingMetadata)
      setSubjectMetadata(existingMetadata)
    }
    navigate(`/${normalized}`)
  }

  const saveTopicMetadata = async ({ subject: targetSubject, name, description }) => {
    const currentSlug = canonicalSubjectSlug(targetSubject || '')
    if (!currentSlug) {
      return { ok: false, error: 'Invalid topic slug.' }
    }

    const renamedSlug = canonicalSubjectSlug(name || '') || currentSlug
    const finalName = String(name || '').trim() || formatSubjectTitle(renamedSlug)
    const finalDescription = String(description || '').trim()

    if (renamedSlug !== currentSlug) {
      try {
        await apiPatch('/settings/subject', { toSubject: renamedSlug })
      } catch (error) {
        return {
          ok: false,
          error: error?.message || 'Could not rename topic route.',
        }
      }
    }

    const nextOptions = [...new Set([...subjectOptions.map((option) => (option === currentSlug ? renamedSlug : option)), renamedSlug])]
    writeSubjectOptions(nextOptions)

    const existingMetadata = readSubjectMetadata()
    const currentRecord = existingMetadata[currentSlug] || {}
    existingMetadata[renamedSlug] = {
      name: finalName,
      description: finalDescription,
      ...currentRecord,
    }
    existingMetadata[renamedSlug].name = finalName
    existingMetadata[renamedSlug].description = finalDescription
    if (renamedSlug !== currentSlug) {
      delete existingMetadata[currentSlug]
    }
    writeSubjectMetadata(existingMetadata)
    setSubjectMetadata(existingMetadata)
    setSubjectInput(renamedSlug)

    if (renamedSlug !== currentSlug) {
      navigate(`/${renamedSlug}/settings`, { replace: true })
    }

    return { ok: true, subject: renamedSlug, renamed: renamedSlug !== currentSlug }
  }

  const deleteTopic = async (targetSubject) => {
    const slug = canonicalSubjectSlug(targetSubject)
    if (!slug) {
      return { ok: false, error: 'Invalid topic.' }
    }

    const decks = await apiGet('/decks', { includeStats: 'true', subject: slug })
    if (Array.isArray(decks) && decks.length > 0) {
      return { ok: false, error: 'Topic cannot be deleted because it still has decks.' }
    }

    const nextOptions = subjectOptions.filter((option) => option !== slug)
    writeSubjectOptions(nextOptions)

    const existingMetadata = readSubjectMetadata()
    if (existingMetadata[slug]) {
      delete existingMetadata[slug]
      writeSubjectMetadata(existingMetadata)
      setSubjectMetadata(existingMetadata)
    }

    if (slug === subject) {
      navigate(`/${DEFAULT_SUBJECT}/settings`, { replace: true })
    }

    return { ok: true }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-main">
            <p className="eyebrow">Spaced Repetition • {subject}</p>
            <h1>Anki-style {currentTopic.name} Trainer</h1>
            {currentTopic.description ? <p className="topic-description">{currentTopic.description}</p> : null}
            <div className="actions-row compact-actions">
              <select className="inline-input" value={subject} onChange={(event) => onSubjectChange(event.target.value)}>
                {topics.map((topic) => (
                  <option key={topic.subject} value={topic.subject}>
                    {topic.name}
                  </option>
                ))}
              </select>
              <input
                className="inline-input"
                value={subjectInput}
                onChange={(event) => setSubjectInput(event.target.value)}
                placeholder="new subject"
              />
              <button type="button" className="action-button action-button-secondary" onClick={() => onSubjectChange(subjectInput)}>
                Switch Subject
              </button>
            </div>
          </div>

          {authEnabled && user?.username ? (
            <aside className="topbar-user" aria-label="Logged in user">
              <p className="topbar-user-name">{user.username}</p>
              <button type="button" className="action-button action-button-secondary" onClick={logout}>
                Logout
              </button>
            </aside>
          ) : null}
        </div>
      </header>

      <nav className="route-nav" aria-label="Main navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path ? `${basePath}/${item.path}` : basePath}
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
          <Route index element={<DashboardPage />} />
          <Route path="study" element={<StudyPage />} />
          <Route path="decks" element={<DecksPage />} />
          <Route path="decks/:deckName" element={<DecksPage />} />
          <Route path="add-card" element={<AddCardPage />} />
          <Route path="review-queue" element={<ReviewQueuePage />} />
          <Route path="stats" element={<StatsPage />} />
          <Route
            path="settings"
            element={
              <SettingsPage
                currentSubject={subject}
                currentTopic={currentTopic}
                allTopics={topics}
                onSaveTopicMetadata={saveTopicMetadata}
                onDeleteTopic={deleteTopic}
              />
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  )
}

function RequireAuth({ children }) {
  const { loading, enabled, isAuthenticated } = useJwtAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="app-shell">
        <main className="content">
          <section className="page-card">
            <p>Checking authentication...</p>
          </section>
        </main>
      </div>
    )
  }

  if (enabled && !isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return children
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<RequireAuth><Navigate to={`/${DEFAULT_SUBJECT}`} replace /></RequireAuth>} />
      <Route path="/:subject/*" element={<RequireAuth><SubjectShell /></RequireAuth>} />
      <Route path="/study" element={<RequireAuth><Navigate to={`/${DEFAULT_SUBJECT}/study`} replace /></RequireAuth>} />
      <Route path="/decks" element={<RequireAuth><Navigate to={`/${DEFAULT_SUBJECT}/decks`} replace /></RequireAuth>} />
      <Route path="/decks/:deckName" element={<RequireAuth><Navigate to={`/${DEFAULT_SUBJECT}/decks`} replace /></RequireAuth>} />
      <Route path="/add-card" element={<RequireAuth><Navigate to={`/${DEFAULT_SUBJECT}/add-card`} replace /></RequireAuth>} />
      <Route path="/review-queue" element={<RequireAuth><Navigate to={`/${DEFAULT_SUBJECT}/review-queue`} replace /></RequireAuth>} />
      <Route path="/stats" element={<RequireAuth><Navigate to={`/${DEFAULT_SUBJECT}/stats`} replace /></RequireAuth>} />
      <Route path="/settings" element={<RequireAuth><Navigate to={`/${DEFAULT_SUBJECT}/settings`} replace /></RequireAuth>} />
      <Route path="*" element={<RequireAuth><Navigate to={`/${DEFAULT_SUBJECT}`} replace /></RequireAuth>} />
    </Routes>
  )
}

export default App
