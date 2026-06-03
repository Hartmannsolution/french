import { getOverviewStats } from '../services/stats.service.js'

export async function getOverviewStatsController(req, res) {
  const stats = await getOverviewStats({
    subject: req.query.subject,
    actorUsername: req.auth?.username,
  })
  res.json(stats)
}
