import { AppSettings } from '../models/app-settings.model.js'
import { Deck } from '../models/deck.model.js'
import { HttpError } from '../utils/http-error.js'
import { buildDeckSubjectFilter, resolveSubject } from '../utils/subject.js'

function normalizeActor(username) {
  const value = String(username || '').trim()
  return value || ''
}

async function getOrCreateSettingsDocument(subjectInput, actorUsername) {
  const subject = resolveSubject(subjectInput)
  const owner = normalizeActor(actorUsername)
  const filter =
    subject === 'francais'
      ? {
          ownerUsername: owner,
          $or: [{ subject: 'francais' }, { subject: { $exists: false } }],
        }
      : { ownerUsername: owner, subject }

  let settings = await AppSettings.findOne(filter)
  if (!settings) {
    settings = await AppSettings.create({ ownerUsername: owner, subject })
  } else if (!settings.subject) {
    settings.subject = 'francais'
    settings.ownerUsername = owner
    await settings.save()
  }
  return settings
}

export async function getSettings(subject, actorUsername) {
  const settings = await getOrCreateSettingsDocument(subject, actorUsername)
  return settings.toObject()
}

export async function updateSettings(input, subject, actorUsername) {
  const settings = await getOrCreateSettingsDocument(subject, actorUsername)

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

function toObjectIdSet(values) {
  return Array.from(new Set((values || []).map((value) => String(value)))).filter(Boolean)
}

export async function renameSubject(fromSubjectInput, toSubjectInput, actorUsername) {
  const fromSubject = resolveSubject(fromSubjectInput)
  const toSubject = resolveSubject(toSubjectInput)
  const owner = normalizeActor(actorUsername)
  if (!toSubject) {
    throw new HttpError(422, 'VALIDATION_ERROR', 'toSubject is required')
  }
  if (fromSubject === toSubject) {
    return { renamed: false, subject: fromSubject, movedDecks: 0 }
  }

  const [fromDecks, toDecks] = await Promise.all([
    Deck.find({
      ...buildDeckSubjectFilter(fromSubject),
      ownerUsername: owner,
    })
      .select('_id slug')
      .lean(),
    Deck.find({
      ...buildDeckSubjectFilter(toSubject, { includeLegacyDefault: false }),
      ownerUsername: owner,
    })
      .select('_id slug')
      .lean(),
  ])

  const toSlugs = new Set(toDecks.map((deck) => String(deck.slug || '')))
  const conflict = fromDecks.find((deck) => toSlugs.has(String(deck.slug || '')))
  if (conflict) {
    throw new HttpError(
      409,
      'SUBJECT_RENAME_CONFLICT',
      `Cannot rename subject because deck slug "${conflict.slug}" already exists in "${toSubject}"`,
    )
  }

  const movedDecksResult = await Deck.updateMany(
    {
      ...buildDeckSubjectFilter(fromSubject),
      ownerUsername: owner,
    },
    {
    $set: { subject: toSubject },
    },
  )

  const fromSettingsFilter =
    fromSubject === 'francais'
      ? { ownerUsername: owner, $or: [{ subject: 'francais' }, { subject: { $exists: false } }] }
      : { ownerUsername: owner, subject: fromSubject }
  const [fromSettings, toSettings] = await Promise.all([
    AppSettings.findOne(fromSettingsFilter),
    AppSettings.findOne({ ownerUsername: owner, subject: toSubject }),
  ])

  if (fromSettings && toSettings && String(fromSettings._id) !== String(toSettings._id)) {
    toSettings.practiceDeckIds = toObjectIdSet([...toSettings.practiceDeckIds, ...fromSettings.practiceDeckIds])
    toSettings.dailyNewLimit = Number(fromSettings.dailyNewLimit || toSettings.dailyNewLimit)
    toSettings.dailyReviewLimit = Number(fromSettings.dailyReviewLimit || toSettings.dailyReviewLimit)
    await toSettings.save()
    await fromSettings.deleteOne()
  } else if (fromSettings) {
    fromSettings.subject = toSubject
    await fromSettings.save()
  }

  return {
    renamed: true,
    fromSubject,
    subject: toSubject,
    movedDecks: Number(movedDecksResult.modifiedCount || 0),
  }
}
