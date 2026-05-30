import { getSettings, updateSettings } from '../services/settings.service.js'

export async function getSettingsController(req, res) {
  const settings = await getSettings()
  res.json(settings)
}

export async function updateSettingsController(req, res) {
  const settings = await updateSettings(req.body)
  res.json(settings)
}
