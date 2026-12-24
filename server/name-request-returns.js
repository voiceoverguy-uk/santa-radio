import { normaliseRequestedName } from '../src/lib/santaNameRequests.js';
import { requestContact } from './name-request-contact.js';
import { databasePool } from './name-request-store.js';

// Resolve in parallel with rendering. The caller supplies the authenticated
// message route and the library name, never an email or a client display name.
export async function prepareRequesterMatch(req, name, source, pool, identify = requestContact) {
  try {
    const key = normaliseRequestedName(name)?.key;
    if (!key || !req.headers.cookie) return null;
    const db = pool || databasePool();
    const candidates = await db.query(`SELECT 1 FROM santa_name_request_notifications
      WHERE request_key=$1 AND completion_id IS NOT NULL AND NOT matched_creation
      AND notification_kind='available' AND created_at>now()-interval '90 days' LIMIT 1`,[key]);
    if (!candidates.rows.length) return null;
    const contact = await identify({headers:req.headers,body:{source}});
    if (!contact?.identity) return null;
    const recipient = contact.identity;
    // One atomic claim per requesting adult, even with concurrent renders.
    return () => db.query(`WITH claimed AS (
      UPDATE santa_name_request_notifications n SET matched_creation=true
      FROM santa_name_request_history h
      WHERE n.request_key=$1 AND n.recipient_key=$2 AND n.completion_id=h.id
        AND h.request_key=n.request_key AND h.recorded_at<=now() AND h.deleted_at IS NULL
        AND n.notification_kind='available' AND NOT n.matched_creation
        AND n.created_at>now()-interval '90 days'
      RETURNING n.completion_id
    ) UPDATE santa_name_request_history h SET
      returning_requesters=returning_requesters+1,
      first_creation_at=coalesce(first_creation_at,now())
      FROM claimed WHERE h.id=claimed.completion_id`,[key,recipient]);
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
