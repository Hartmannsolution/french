const DEFAULT_SUBJECT = 'francais'

export function normalizeSubject(value) {
  const slug = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
  return slug || DEFAULT_SUBJECT
}

export function resolveSubject(input) {
  return normalizeSubject(input)
}

export function buildDeckSubjectFilter(subjectInput, options = {}) {
  const subject = normalizeSubject(subjectInput)
  const includeLegacyDefault = options.includeLegacyDefault !== false
  if (subject === DEFAULT_SUBJECT && includeLegacyDefault) {
    return {
      $or: [{ subject: DEFAULT_SUBJECT }, { subject: { $exists: false } }],
    }
  }
  return { subject }
}
