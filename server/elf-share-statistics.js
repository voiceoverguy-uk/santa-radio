import { databasePool } from './contenders-database.js';
import { validDownloadId } from './checker-download-statistics.js';
export async function recordElfShareClick(id, pool = databasePool()) {
  if (!validDownloadId(id)) throw new Error('Invalid share-click identifier');
  // Random per-click identifier only: no name, birth month, digit or visitor ID.
  await pool.query(`INSERT INTO santa_elf_share_clicks(id,day) VALUES($1,(now() AT TIME ZONE 'Europe/London')::date)
    ON CONFLICT(id) DO NOTHING`, [id]);
}
export async function elfShareClickReport(pool = databasePool()) {
  const result = await pool.query(`SELECT count(*)::integer AS "allTime",
    count(*) FILTER (WHERE day=(now() AT TIME ZONE 'Europe/London')::date)::integer AS today,
    count(*) FILTER (WHERE day>=(now() AT TIME ZONE 'Europe/London')::date-29)::integer AS "last30Days",
    min(day)::text AS since FROM santa_elf_share_clicks`);
  return result.rows[0];
}
