import { normaliseRequestedName } from '../src/lib/santaNameRequests.js';
import { requestContact } from './name-request-contact.js';
import { databasePool } from './name-request-store.js';

// Resolve in parallel with rendering. The caller supplies the authenticated
// message route and the library name, never an email or a client display name.
export async function prepareRequesterMatch(req, name, source, pool, identify = requestContact) {
  try {
    const key = normaliseRequestedName(name)?.key;
    if (!key || !req.headers.cookie || !['free','paid'].includes(source)) return null;
    const db = pool || databasePool();
    const candidates = await db.query(`SELECT 1 FROM santa_name_request_notifications
      WHERE request_key=$1 AND completion_id IS NOT NULL AND NOT (CASE WHEN $2 THEN matched_paid ELSE matched_free END)
      AND notification_kind='available' AND created_at>now()-interval '90 days' LIMIT 1`,[key,source==='paid']);
    if (!candidates.rows.length) return null;
    const contact = await identify({headers:req.headers,body:{source}});
    if (!contact?.identity) return null;
    const recipient = contact.identity;
    // Lock before reading the previous match. Concurrent free and paid
    // renders each count once in their own group and once together overall.
    return () => db.query(`WITH prior AS (
      SELECT n.request_key,n.recipient_key,n.matched_creation
      FROM santa_name_request_notifications n
      JOIN santa_name_request_history h ON h.id=n.completion_id AND h.request_key=n.request_key
      WHERE n.request_key=$1 AND n.recipient_key=$2 AND h.recorded_at<=now() AND h.deleted_at IS NULL
        AND n.notification_kind='available' AND n.created_at>now()-interval '90 days'
        AND NOT (CASE WHEN $3 THEN n.matched_paid ELSE n.matched_free END)
      FOR UPDATE OF n
    ), claimed AS (
      UPDATE santa_name_request_notifications n SET matched_creation=true,
        matched_paid=n.matched_paid OR $3,matched_free=n.matched_free OR NOT $3
      FROM prior WHERE n.request_key=prior.request_key AND n.recipient_key=prior.recipient_key
      RETURNING n.completion_id,prior.matched_creation AS already_counted
    ) UPDATE santa_name_request_history h SET
      returning_requesters=returning_requesters+(NOT claimed.already_counted)::int,
      free_requesters=free_requesters+(NOT $3)::int,
      paid_requesters=paid_requesters+$3::boolean::int,
      first_creation_at=coalesce(first_creation_at,now())
      FROM claimed WHERE h.id=claimed.completion_id`,[key,recipient,source==='paid']);
  } catch { return null; }
}

export async function confirmRequesterMatch(pending) {
  let timeout;
  try {
    // Reporting outages must never fail or significantly delay an MP3.
    await Promise.race([pending.then(commit=>commit?.()),new Promise(resolve=>{
      timeout=setTimeout(resolve,500);
    })]);
  } catch { /* No requester data in logs. */ }
  finally { clearTimeout(timeout); }
}
