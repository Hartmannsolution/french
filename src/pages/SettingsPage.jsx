import { useMemo, useState } from 'react'
import { useSrs } from '../context/SrsContext.jsx'

export default function SettingsPage() {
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

  return (
    <section className="page-card">
      <h2>Settings</h2>
      <p>Configure intervals, daily limits, and notification preferences.</p>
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
