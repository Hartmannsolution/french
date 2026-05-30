export function computeNextState(prevState, grade, now = Date.now()) {
  const ease = prevState?.ease || 2.5
  const intervalDays = prevState?.intervalDays || 0
  const reps = prevState?.reps || 0
  const lapses = prevState?.lapses || 0

  let nextEase = ease
  let nextInterval = intervalDays
  let nextLapses = lapses

  if (grade === 'again') {
    nextEase = Math.max(1.3, ease - 0.2)
    nextInterval = 1
    nextLapses += 1
  } else if (grade === 'hard') {
    nextEase = Math.max(1.3, ease - 0.15)
    nextInterval = reps === 0 ? 1 : Math.max(1, Math.round(intervalDays * 1.2))
  } else if (grade === 'good') {
    nextInterval = reps === 0 ? 2 : Math.max(1, Math.round(intervalDays * ease))
  } else {
    nextEase = ease + 0.05
    nextInterval = reps === 0 ? 4 : Math.max(2, Math.round(intervalDays * (ease + 0.25)))
  }

  return {
    ease: Number(nextEase.toFixed(2)),
    intervalDays: nextInterval,
    reps: reps + 1,
    lapses: nextLapses,
    dueAt: new Date(now + nextInterval * 24 * 60 * 60 * 1000),
    lastGrade: grade,
    lastReviewedAt: new Date(now),
  }
}

export function toDayKey(input) {
  return new Date(input).toISOString().slice(0, 10)
}
