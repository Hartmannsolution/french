export function cleanText(text) {
  if (!text) return ''
  let value = String(text)
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()

  value = value.replace(/^[-*]\s+/, '').trim()

  for (;;) {
    const unwrapped = value
      .replace(/^"(.*)"$/, '$1')
      .replace(/^“(.*)”$/, '$1')
      .replace(/^'(.*)'$/, '$1')
      .trim()
    if (unwrapped === value) break
    value = unwrapped
  }

  return value
}
