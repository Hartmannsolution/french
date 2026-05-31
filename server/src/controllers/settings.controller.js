import { getSettings, renameSubject, updateSettings } from '../services/settings.service.js'

export async function getSettingsController(req, res) {
  const settings = await getSettings(req.query.subject)
  res.json(settings)
}

export async function updateSettingsController(req, res) {
  const settings = await updateSettings(req.body, req.query.subject)
  res.json(settings)
}

export async function renameSubjectController(req, res) {
  const result = await renameSubject(req.query.subject, req.body?.toSubject)
  res.json(result)
}
