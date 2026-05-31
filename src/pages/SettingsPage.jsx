import { useEffect, useMemo, useState } from 'react'
import { useSrs } from '../context/SrsContext.jsx'

export default function SettingsPage({ currentSubject, currentTopic, allTopics = [], onSaveTopicMetadata, onDeleteTopic }) {
  const {
    resetProgress,
    clearAllCards,
    cards,
    backups,
    createBackupSnapshot,
    restoreLatestBackup,
    restoreFromSnapshot,
  } = useSrs()
  const [status, setStatus] = useState('')
  const [topicName, setTopicName] = useState(currentTopic?.name || '')
  const [topicDescription, setTopicDescription] = useState(currentTopic?.description || '')
  const [deleteTopicSubject, setDeleteTopicSubject] = useState('')

  useEffect(() => {
    setTopicName(currentTopic?.name || '')
    setTopicDescription(currentTopic?.description || '')
  }, [currentTopic?.name, currentTopic?.description, currentSubject])

  useEffect(() => {
    if (!Array.isArray(allTopics) || allTopics.length === 0) {
      setDeleteTopicSubject('')
      return
    }
    const firstDeletable = allTopics.find((topic) => topic.subject !== currentSubject)
    setDeleteTopicSubject((prev) => {
      if (prev && allTopics.some((topic) => topic.subject === prev)) return prev
      return firstDeletable?.subject || allTopics[0]?.subject || ''
    })
  }, [allTopics, currentSubject])

  const backupPayload = useMemo(
    () =>
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          backups,
        },
        null,
        2,
      ),
    [backups],
  )

  const onCreateBackup = async () => {
    await createBackupSnapshot()
    setStatus('Backup snapshot created.')
  }

  const onRestoreLatest = async () => {
    const ok = await restoreLatestBackup()
    setStatus(ok ? 'Latest backup restored.' : 'No backup available yet.')
  }

  const onImportBackupFile = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      const list = Array.isArray(parsed) ? parsed : parsed.backups
      const latest = Array.isArray(list) ? list[0] : null
      const ok = await restoreFromSnapshot(latest)
      setStatus(ok ? 'Backup file restored (latest snapshot).' : 'Could not find a valid snapshot in file.')
    } catch {
      setStatus('Import failed. Please provide a valid backup JSON file.')
    } finally {
      event.target.value = ''
    }
  }

  const onSaveTopic = async () => {
    if (typeof onSaveTopicMetadata !== 'function') return
    const result = await onSaveTopicMetadata({
      subject: currentSubject,
      name: topicName,
      description: topicDescription,
    })
    if (!result?.ok) {
      setStatus(result?.error || 'Could not save topic details.')
      return
    }
    setStatus(result.renamed ? `Topic renamed and route updated to /${result.subject}.` : 'Topic details saved.')
  }

  const onDeleteSelectedTopic = async () => {
    if (typeof onDeleteTopic !== 'function') return
    if (!deleteTopicSubject) {
      setStatus('Please choose a topic to delete.')
      return
    }
    const result = await onDeleteTopic(deleteTopicSubject)
    if (!result?.ok) {
      setStatus(result?.error || 'Could not delete topic.')
      return
    }
    setStatus('Topic deleted.')
  }

  return (
    <section className="page-card">
      <h2>Settings</h2>
      <p>Configure intervals, daily limits, and notification preferences.</p>

      <h3 className="section-title">Topic Details</h3>
      <p>Edit the current topic name and description shown in the app header.</p>
      <div className="card-form">
        <label>
          Topic Name
          <input
            type="text"
            value={topicName}
            onChange={(event) => setTopicName(event.target.value)}
            placeholder="e.g. French"
          />
        </label>
        <label>
          Topic Description
          <textarea
            rows={3}
            value={topicDescription}
            onChange={(event) => setTopicDescription(event.target.value)}
            placeholder="Short description shown below the main title"
          />
        </label>
      </div>
      <div className="actions-row">
        <button type="button" className="action-button" onClick={onSaveTopic}>
          Save Topic Details
        </button>
      </div>
      <p className="inline-note">Available topics: {allTopics.map((topic) => topic.name).join(', ') || 'None yet'}</p>

      <h3 className="section-title">Delete Topic</h3>
      <p>Only empty topics can be deleted.</p>
      <div className="actions-row">
        <select
          className="inline-input"
          value={deleteTopicSubject}
          onChange={(event) => setDeleteTopicSubject(event.target.value)}
          aria-label="Choose topic to delete"
        >
          {allTopics.map((topic) => (
            <option key={topic.subject} value={topic.subject}>
              {topic.name}
            </option>
          ))}
        </select>
        <button type="button" className="action-button action-bad" onClick={onDeleteSelectedTopic}>
          Delete Topic
        </button>
      </div>

      <ul className="page-list">
        <li>Daily new card limit</li>
        <li>Max reviews per day</li>
        <li>Graduating interval and ease settings</li>
      </ul>

      <div className="actions-row">
        <button
          type="button"
          className="action-button action-bad"
          onClick={async () => {
            await resetProgress()
            setStatus('Review progress reset.')
          }}
        >
          Reset Review Progress
        </button>
        <button
          type="button"
          className="action-button action-button-secondary"
          onClick={async () => {
            await clearAllCards()
            setStatus('All cards cleared.')
          }}
        >
          Clear All Cards ({cards.length})
        </button>
      </div>

      <h3 className="section-title">Backups</h3>
      <p>Automatic snapshots are saved every 15 minutes (keeps last 20).</p>
      <div className="actions-row">
        <button type="button" className="action-button" onClick={onCreateBackup}>
          Backup Now
        </button>
        <button type="button" className="action-button action-button-secondary" onClick={onRestoreLatest}>
          Restore Latest Backup
        </button>
        <a
          className="action-button action-button-secondary"
          href={`data:application/json;charset=utf-8,${encodeURIComponent(backupPayload)}`}
          download="french_local_backups.json"
        >
          Download Backups
        </a>
        <label className="action-button action-button-secondary file-label">
          Restore From File
          <input type="file" accept="application/json" hidden onChange={onImportBackupFile} />
        </label>
      </div>

      <p className="inline-note">
        {status || `Stored snapshots: ${backups.length}. This only affects local browser data.`}
      </p>
    </section>
  )
}
