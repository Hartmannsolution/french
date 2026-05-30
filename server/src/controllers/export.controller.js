import { exportSnapshot, importSnapshot } from '../services/export.service.js'

export async function exportSnapshotController(req, res) {
  const snapshot = await exportSnapshot()
  res.json(snapshot)
}

export async function importSnapshotController(req, res) {
  const mode = req.query.mode || req.body?.mode || 'restore'
  const result = await importSnapshot(req.body, String(mode))
  res.status(201).json(result)
}
