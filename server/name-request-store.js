import { sealContact } from './name-request-contact.js';
import pg from 'pg';
let pool, prepared;
export function databasePool() {
  if (!process.env.DATABASE_URL) throw Object.assign(new Error('Name request database is not configured'), { code: 'DATABASE_NOT_CONFIGURED' });
  return pool ||= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3,
    connectionTimeoutMillis: 5000, idleTimeoutMillis: 10000, statement_timeout: 8000, query_timeout: 10000 });
}
export async function prepareNameRequests(pool = databasePool()) {
  // Read-only readiness check, never CREATE/ALTER at request time or in production.
  if (!prepared) prepared = pool.query(
    'SELECT request_key, recorded_at FROM santa_name_requests LIMIT 0; SELECT id, recording_suggestions FROM santa_name_request_history LIMIT 0; SELECT request_key FROM santa_name_recording_suggestions LIMIT 0',
  ).catch(error => { prepared = undefined; throw error; });
  await prepared;
}
export async function saveNameRequest({ name, key, submissionKey, sourceRecording, contact, pronunciation }, visitorKey, bucketKey, now = new Date(), pool = databasePool()) {
  await prepareNameRequests(pool);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM santa_name_request_submissions WHERE expires_at <= $1', [now]);
    await client.query('DELETE FROM santa_name_request_limits WHERE expires_at <= $1', [now]);
    // A stable submission token also covers a first response lost before the
    // browser receives its visitor cookie. Both aliases must be new to count.
    const aliases = [...new Set([visitorKey, submissionKey, contact ? `account:${contact.identity}` : null].filter(Boolean))].sort();
    const submissionRequestKey = sourceRecording ? `${key}:recording:${sourceRecording.id}` : key;
    const submitted = await client.query(`INSERT INTO santa_name_request_submissions(visitor_key,request_key,expires_at)
      SELECT alias,$2,$3 FROM unnest($1::text[]) AS alias ORDER BY alias
      ON CONFLICT DO NOTHING RETURNING visitor_key`,
    [aliases, submissionRequestKey, new Date(now.getTime() + 7 * 86400000)]);
    const subscribe = async () => {
      if (!contact) return;
      await client.query(`INSERT INTO santa_name_request_notifications(request_key,recipient_key,contact,source)
        SELECT request_key,$2,$3,$4 FROM santa_name_requests WHERE request_key=$1 AND recorded_at IS NULL AND dismissed_at IS NULL
        ON CONFLICT(request_key,recipient_key) DO NOTHING`,
        [key,contact.identity,sealContact({email:contact.email}),contact.source]);
    };
    if (submitted.rowCount !== aliases.length) {
      await subscribe();
      await client.query('COMMIT');
      return { duplicate: true };
    }
    const quotaKey=`name-request-quota:${contact?.identity || visitorKey}`;
    const limit=await client.query(`INSERT INTO santa_name_request_limits(bucket_key,attempts,expires_at)
      VALUES($1,1,$2) ON CONFLICT(bucket_key) DO UPDATE SET
      attempts=CASE WHEN santa_name_request_limits.expires_at<=$3 THEN 1 ELSE santa_name_request_limits.attempts+1 END,
      expires_at=CASE WHEN santa_name_request_limits.expires_at<=$3 THEN $2 ELSE santa_name_request_limits.expires_at END
      WHERE santa_name_request_limits.expires_at<=$3 OR santa_name_request_limits.attempts<5
      RETURNING expires_at`,[quotaKey,new Date(now.getTime()+2*3600000),now]);
    if(!limit.rowCount) {
      const result=await client.query('SELECT expires_at FROM santa_name_request_limits WHERE bucket_key=$1',[quotaKey]);
      const retryAt=new Date(result.rows[0].expires_at).getTime();
      const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit'}).format(retryAt);
      throw Object.assign(new Error(`Your request limit has been exceeded. Check back at ${time} (UK time). You can request up to 5 new names every 2 hours.`),
        {status:429,retryAt,retryAfter:Math.max(1,Math.ceil((retryAt-now.getTime())/1000))});
    }
    await client.query(`INSERT INTO santa_name_requests(request_key,name,first_requested_at,last_requested_at)
      VALUES($1,$2,$3,$3) ON CONFLICT(request_key) DO UPDATE SET
      request_count=santa_name_requests.request_count+1,last_requested_at=EXCLUDED.last_requested_at,
      recorded_at=NULL`, [key, name, now]);
    if (pronunciation) await client.query(`INSERT INTO santa_name_pronunciations(request_key,note)
      VALUES($1,$2) ON CONFLICT DO NOTHING`, [key, pronunciation]);
    if (sourceRecording) {
      await client.query(`INSERT INTO santa_name_recording_suggestions
        (request_key,recording_id,recorded_name,recording_file)
        VALUES($1,$2,$3,$4) ON CONFLICT(request_key,recording_id) DO UPDATE SET
        request_count=santa_name_recording_suggestions.request_count+1,
        recorded_name=EXCLUDED.recorded_name,recording_file=EXCLUDED.recording_file`,
      [key, sourceRecording.id, sourceRecording.name, sourceRecording.file]);
    }
    await subscribe();
    await client.query('COMMIT');
    return { duplicate: false };
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
  finally { client.release(); }
}
export async function listNameRequests(page, q, status = 'outstanding', all = false, pool = databasePool()) {
  await prepareNameRequests(pool);
  const completed = status === 'completed';
  const table = completed ? 'santa_name_request_history' : 'santa_name_requests';
  const where = `strpos(request_key,$1)>0${completed ? ' AND deleted_at IS NULL' : ' AND recorded_at IS NULL AND dismissed_at IS NULL'}`;
  const params = [q];
  const totalResult = await pool.query(`SELECT count(*) FROM ${table} WHERE ${where}`, params);
  const total = Number(totalResult.rows[0].count);
  page = Math.min(page, Math.max(1, Math.ceil(total / 100)));
  // Group verified sources before pagination so a paid name cannot be buried on a later page.
  const sources = completed ? '' : `LEFT JOIN (
    SELECT request_key AS source_key, bool_or(source='paid') AS has_paid,
      bool_or(source='free') AS has_free,
      bool_or(batch_size >= 4) AS rapid_batch
    FROM (
      -- One notification per recipient and request key. Keep identities server-side.
      SELECT request_key, source, count(*) OVER (
        PARTITION BY recipient_key ORDER BY created_at
        RANGE BETWEEN INTERVAL '30 seconds' PRECEDING AND INTERVAL '30 seconds' FOLLOWING
      ) AS batch_size
      FROM santa_name_request_notifications
    ) batches GROUP BY request_key
  ) origins ON origins.source_key = santa_name_requests.request_key`;
  const result = await pool.query(`SELECT ${completed ? 'id::text' : 'request_key'} AS id,
    ${completed ? `free_requesters AS "freeRequesters", paid_requesters AS "paidRequesters",
      returning_requesters AS "returningRequesters", first_creation_at AS "firstCreationAt",
      (SELECT count(*)::integer FROM santa_name_request_notifications n
        WHERE n.completion_id=santa_name_request_history.id AND n.notification_kind='available'
          AND n.created_at>now()-interval '90 days') AS "linkedRequesters",` : `CASE WHEN has_paid AND has_free THEN 'both'
      WHEN has_paid THEN 'paid' WHEN has_free THEN 'free'
      ELSE 'unknown' END AS "requestSource", COALESCE(rapid_batch,false) AS "rapidBatch",`}
    name, request_count AS count, first_requested_at AS "firstRequestedAt",
    last_requested_at AS "lastRequestedAt", recorded_at AS "recordedAt",
    ${completed ? 'recording_suggestions' : `(SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id',s.recording_id,'name',s.recorded_name,'file',s.recording_file,'count',s.request_count)
      ORDER BY s.request_count DESC,s.recording_id),'[]'::jsonb)
      FROM santa_name_recording_suggestions s WHERE s.request_key=santa_name_requests.request_key)`} AS "recordingSuggestions",
    ${completed ? 'pronunciation_notes' : `(SELECT COALESCE(jsonb_agg(p.note ORDER BY p.note),'[]'::jsonb)
      FROM santa_name_pronunciations p WHERE p.request_key=santa_name_requests.request_key)`} AS "pronunciationNotes"
    FROM ${table} ${sources} WHERE ${where}
    ORDER BY ${completed ? 'recorded_at DESC,id DESC' : 'COALESCE(has_paid,false) DESC,request_count DESC,last_requested_at DESC,request_key'}
    ${all ? '' : 'LIMIT 100 OFFSET $2'}`, all ? [q] : [q, (page - 1) * 100]);
  const data = { requests: result.rows, total, page, pageSize: 100, status };
  if (completed && !all) {
    // Count adults, not names, across the full filtered history. Only active
    // notification records retain an identity that can be deduplicated.
    const summary = await pool.query(`SELECT
      count(DISTINCT n.recipient_key)::int AS linked,
      (count(DISTINCT n.recipient_key) FILTER (WHERE n.matched_creation))::int AS returned,
      (count(DISTINCT n.recipient_key) FILTER (WHERE n.matched_free))::int AS free,
      (count(DISTINCT n.recipient_key) FILTER (WHERE n.matched_paid))::int AS paid
      FROM santa_name_request_notifications n JOIN santa_name_request_history h ON h.id=n.completion_id
      WHERE h.deleted_at IS NULL AND strpos(h.request_key,$1)>0
        AND n.notification_kind='available' AND n.created_at>now()-interval '90 days'`,params);
    data.returnSummary = summary.rows[0];
  }
  return data;
}

export async function recordNameRequest(key, now = new Date(), pool = databasePool()) {
  await prepareNameRequests(pool);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query('SELECT * FROM santa_name_requests WHERE request_key=$1 FOR UPDATE', [key]);
    const row = found.rows[0];
    if (!row) throw Object.assign(new Error('This requested name was not found.'), { status: 404 });
    if (row.dismissed_at) throw Object.assign(new Error('Restore this request before marking it recorded.'), {status:400});
    if (!row.recorded_at) {
      await client.query(`INSERT INTO santa_name_request_history
        (request_key,name,request_count,first_requested_at,last_requested_at,recorded_at,recording_suggestions,pronunciation_notes)
        VALUES($1,$2,$3,$4,$5,$6,(SELECT COALESCE(jsonb_agg(jsonb_build_object(
          'id',s.recording_id,'name',s.recorded_name,'file',s.recording_file,'count',s.request_count)
          ORDER BY s.request_count DESC,s.recording_id),'[]'::jsonb)
          FROM santa_name_recording_suggestions s WHERE s.request_key=$1),
          (SELECT COALESCE(jsonb_agg(note ORDER BY note),'[]'::jsonb) FROM santa_name_pronunciations WHERE request_key=$1))`,
      [key, row.name, row.request_count, row.first_requested_at, row.last_requested_at, now]);
      await client.query('UPDATE santa_name_requests SET recorded_at=$2 WHERE request_key=$1', [key, now]);
    }
    await client.query(`UPDATE santa_name_request_notifications SET state='pending',next_attempt_at=now(),
      completion_id=(SELECT id FROM santa_name_request_history WHERE request_key=$1 ORDER BY recorded_at DESC,id DESC LIMIT 1)
      WHERE request_key=$1 AND state='waiting' AND notification_kind='available'`,[key]);
    await client.query('COMMIT');
    return { recorded: true, duplicate: !!row.recorded_at };
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
  finally { client.release(); }
}

export async function dismissNameRequest(key, restore=false) {
  const result=await databasePool().query(`UPDATE santa_name_requests SET dismissed_at=$2 WHERE request_key=$1 AND recorded_at IS NULL RETURNING request_key`,[key,restore?null:new Date()]);
  if(!result.rowCount)throw Object.assign(new Error('This pending request was not found.'),{status:404});
  return {dismissed:!restore,restored:restore};
}

// Explicit rejection queues a transactional explanation; ordinary dismiss stays silent.
export async function rejectNameRequest(key) {
  const client = await databasePool().connect();
  try {
    await client.query('BEGIN');
    const found = await client.query('SELECT recorded_at,dismissed_at FROM santa_name_requests WHERE request_key=$1 FOR UPDATE',[key]);
    if (!found.rows.length || found.rows[0].recorded_at) throw Object.assign(new Error('This pending request was not found.'),{status:404});
    const notices = await client.query('SELECT state FROM santa_name_request_notifications WHERE request_key=$1 FOR UPDATE',[key]);
    if (notices.rows.some(row=>['sending','review'].includes(row.state))) throw Object.assign(new Error('An email is sending or awaiting delivery review. Resolve that before rejecting this request.'),{status:409});
    await client.query('UPDATE santa_name_requests SET dismissed_at=coalesce(dismissed_at,now()) WHERE request_key=$1',[key]);
    const queued = await client.query("UPDATE santa_name_request_notifications SET notification_kind='rejected',state='pending',next_attempt_at=now() WHERE request_key=$1 AND contact IS NOT NULL AND state IN ('waiting','pending') AND notification_kind='available' RETURNING recipient_key",[key]);
    await client.query('COMMIT');
    return {rejected:true,notificationsQueued:queued.rowCount};
  } catch(error) {await client.query('ROLLBACK').catch(()=>{});throw error;}
  finally {client.release();}
}
