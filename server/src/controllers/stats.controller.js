import { getOverviewStats } from '../services/stats.service.js'

export async function getOverviewStatsController(req, res) {
  const stats = await getOverviewStats()
  res.json(stats)
}
