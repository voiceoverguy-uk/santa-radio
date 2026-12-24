import { seedPromotionLibrary } from '../server/app-promotions.js';
import { seedFriendVouchers } from '../server/friend-vouchers.js';
// Additive, release-time migration. Never changes schema from a visitor request.
import pg from 'pg';
import { readFile } from 'node:fs/promises';

if (process.env.VERCEL_ENV === 'production') {
  if (!process.env.DATABASE_URL) throw new Error('Name-request migration requires DATABASE_URL');
  // The competition has its own Neon binding, independent of Studio payments.
  const contendersUrl = process.env.CONTENDERS_DATABASE_URL || process.env.CONTENDERS_URL;
  if (contendersUrl) {
    const competition = new pg.Client({connectionString:contendersUrl, connectionTimeoutMillis:10000, statement_timeout:30000});
    await competition.connect();
    try {
      await competition.query(await readFile(new URL('../database/contender-winners.sql', import.meta.url), 'utf8'));
      await competition.query(await readFile(new URL('../database/contenders-2027.sql', import.meta.url), 'utf8'));
    } finally { await competition.end(); }
  }
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10000, statement_timeout: 30000 });
  try {
    await client.connect();
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout = '10s'");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('santa-name-requests-schema'))");
    const schema = await readFile(new URL('../database/santa-name-requests.sql', import.meta.url), 'utf8');
    await client.query(schema);
    await client.query(await readFile(new URL('../database/studio-discounts.sql', import.meta.url), 'utf8'));
    await client.query(await readFile(new URL('../database/free-message-verification.sql', import.meta.url), 'utf8'));
    await client.query(await readFile(new URL('../database/message-statistics.sql', import.meta.url), 'utf8'));
    await client.query(await readFile(new URL('../database/santa-message-reviews.sql', import.meta.url), 'utf8'));
    await client.query('SELECT request_key, recorded_at FROM santa_name_requests LIMIT 0');
    await client.query('SELECT id, recording_suggestions FROM santa_name_request_history LIMIT 0');
    await client.query('SELECT request_key FROM santa_name_recording_suggestions LIMIT 0');
    await client.query(await readFile(new URL('../database/dad-studio.sql', import.meta.url), 'utf8'));
    await client.query(await readFile(new URL('../database/dad-vouchers.sql', import.meta.url), 'utf8'));
    await client.query(await readFile(new URL('../database/friend-voucher-issues.sql', import.meta.url), 'utf8'));
    await client.query(await readFile(new URL('../database/catalogue-artwork.sql', import.meta.url), 'utf8'));
    await client.query(await readFile(new URL('../database/artist-backgrounds.sql', import.meta.url), 'utf8'));
    await seedFriendVouchers(client);
    await client.query(await readFile(new URL('../database/app-promotions.sql', import.meta.url), 'utf8'));
    await seedPromotionLibrary(client, await readFile(new URL('../public/images/app-promotions/black-friday.jpg', import.meta.url)));
    await seedPromotionLibrary(client, await readFile(new URL('../public/images/app-promotions/santa-dash.jpg', import.meta.url)), 'santaDash');
    await client.query(await readFile(new URL('../database/youtube-live.sql', import.meta.url), 'utf8'));
    await client.query('SELECT video_id FROM santa_youtube_state LIMIT 0; SELECT id,status FROM santa_youtube_messages LIMIT 0');
    console.log('YouTube live schema verified.');
    await client.query('COMMIT');
    console.log('Name-request schema verified; existing requests preserved.');
    if (process.env.YOUTUBE_API_KEY) {
      const { youtubeLive } = await import('../server/youtube-live.js');
      const { databasePool } = await import('../server/name-request-store.js');
      try {
        const before = await youtubeLive.report();
        if (!before.stats) {
          await youtubeLive.sync();
          const after = await youtubeLive.report();
          if (!after.stats || after.notice) throw Object.assign(new Error('YouTube first-run verification failed'), {code:'YOUTUBE_SETUP_FAILED'});
          console.log('YouTube live connection verified; pending messages:', after.counts.pending || 0);
        }
      } finally { await databasePool().end(); }
    }
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Name-request schema migration failed', { code: error.code || 'UNEXPECTED' });
    process.exitCode = 1;
  } finally { await client.end(); }
} else {
  console.log('Name-request production migration skipped outside production.');
}
