import { AppSettings } from '../models/app-settings.model.js'

async function getOrCreateSettingsDocument() {
  let settings = await AppSettings.findOne()
  if (!settings) {
    settings = await AppSettings.create({})
  }
  return settings
}

export async function getSettings() {
  const settings = await getOrCreateSettingsDocument()
  return settings.toObject()
}

export async function updateSettings(input) {
  const settings = await getOrCreateSettingsDocument()

  if (input.practiceDeckIds !== undefined) {
    settings.practiceDeckIds = Array.isArray(input.practiceDeckIds) ? input.practiceDeckIds : []
  }
  if (input.dailyNewLimit !== undefined) {
    settings.dailyNewLimit = Number(input.dailyNewLimit)
  }
  if (input.dailyReviewLimit !== undefined) {
    settings.dailyReviewLimit = Number(input.dailyReviewLimit)
  }

  await settings.save()
  return settings.toObject()
}
