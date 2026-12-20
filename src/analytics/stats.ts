import { readQuery } from "../db/read-pool";
import { redis } from "../cache/redis";

export async function getStats(code: string) {
  const [total, byDay] = await Promise.all([
    readQuery<{ clicks: number }>(
      `SELECT coalesce(sum(clicks), 0)::int AS clicks FROM click_counts WHERE code = $1`,
      [code],
    ),
    readQuery<{ day: Date; clicks: number }>(
      `SELECT date_trunc('day', minute) AS day, sum(clicks)::int AS clicks
       FROM click_counts
       WHERE code = $1 AND minute >= now() - interval '30 days'
       GROUP BY 1 ORDER BY 1`,
      [code],
    ),
  ]);

  let uniqueVisitors: number | null = null;
  try {
    uniqueVisitors = await redis.pfcount(`uv:${code}`);
  } catch {
    // Redis unavailable: show clicks without the estimate
  }

  return {
    code,
    totalClicks: total.rows[0]!.clicks,
    uniqueVisitors,
    last30Days: byDay.rows.map((r) => ({
      day: r.day.toISOString().slice(0, 10),
      clicks: r.clicks,
    })),
  };
}
