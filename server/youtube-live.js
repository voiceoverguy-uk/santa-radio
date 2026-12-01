import {collectChoiceVotes} from './youtube-choices.js';
import { filterYouTubeText, filterYouTubeMessage } from './youtube-profanity.js';
import { databasePool } from './name-request-store.js';
const fail = (message, status=400) => Object.assign(new Error(message), {status});
const count = value => value == null ? null : Number(value);
export function normalizeYouTubeStats(video, channel, now) {
  const live = video.liveStreamingDetails || {};
  return {channel: channel?.snippet?.title || video.snippet.channelTitle,
    subscribers: channel?.statistics?.hiddenSubscriberCount ? null : count(channel?.statistics?.subscriberCount),
    channelViews: count(channel?.statistics?.viewCount), videos: count(channel?.statistics?.videoCount),
    title: video.snippet.title, viewers: count(live.concurrentViewers), likes: count(video.statistics?.likeCount),
    streamViews: count(video.statistics?.viewCount), startedAt: live.actualStartTime || null,
    live: !!live.actualStartTime && !live.actualEndTime, fetchedAt: new Date(now).toISOString()};
}
export function validateReview(body) {
  if (!body || typeof body.id !== 'string' || body.id.length > 300 || !body.id ||
    !['approved','dismissed','pending'].includes(body.status) || !Number.isSafeInteger(body.revision) || body.revision < 0)
    throw fail('Choose a message and a valid review action.');
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (body.status === 'approved' && (!text || text.length > 500 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)))
    throw fail('Enter display text of 1–500 characters.');
  return {...body, text:filterYouTubeText(text)};
}
export async function ingestYouTubeMessages(client, videoId, items) {
  const textMessages=(items || []).filter(item=>item.snippet?.type==='textMessageEvent' && item.id &&
    item.snippet.textMessageDetails?.messageText && Number.isFinite(Date.parse(item.snippet.publishedAt))).map(item=>({
      id:item.id,author:(item.authorDetails?.displayName || 'YouTube viewer').slice(0,200),author_id:item.snippet.authorChannelId || null,
      message:item.snippet.textMessageDetails.messageText.slice(0,2000),published_at:item.snippet.publishedAt}));
  if(textMessages.length) await client.query(`INSERT INTO santa_youtube_messages(id,video_id,author,author_id,message,published_at)
    SELECT id,$1,author,author_id,message,published_at FROM jsonb_to_recordset($2::jsonb)
    AS incoming(id text,author text,author_id text,message text,published_at timestamptz) ON CONFLICT(id) DO NOTHING`,[videoId,JSON.stringify(textMessages)]);
  await collectChoiceVotes(client,videoId,textMessages);
  for (const item of items || []) {
    const s = item.snippet || {};
    if (s.type === 'messageDeletedEvent' || s.type === 'messageRetractedEvent') {
      const id = s.messageDeletedDetails?.deletedMessageId || s.messageRetractedDetails?.retractedMessageId;
      if (id) await client.query("UPDATE santa_youtube_messages SET status='removed',display_text=NULL,revision=revision+1 WHERE id=$1 AND video_id=$2", [id,videoId]);
    } else if (s.type === 'userBannedEvent') {
      const id = s.userBannedDetails?.bannedUserDetails?.channelId;
      if (id) await client.query("UPDATE santa_youtube_messages SET status='removed',display_text=NULL,revision=revision+1 WHERE author_id=$1 AND video_id=$2", [id,videoId]);

    }
  }
}
export function createYouTubeService({env=process.env, pool=databasePool, fetcher=fetch, now=()=>Date.now()}={}) {
  const videoId = () => env.YOUTUBE_LIVE_VIDEO_ID || 'mMrHniQJNCM';
  async function api(path, params) {
    const response = await fetcher(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`, {
      headers: {'X-Goog-Api-Key':env.YOUTUBE_API_KEY}, signal:AbortSignal.timeout(10000)});
    const json = await response.json();
    if (!response.ok) throw Object.assign(new Error('YouTube request failed.'), {reason:json.error?.errors?.[0]?.reason});
    return json;
  }
  async function sync() {
    if (!env.YOUTUBE_API_KEY) return;
    const db=pool(), id=videoId();
    if (!/^[\w-]{11}$/.test(id)) throw fail('The configured YouTube video ID is invalid.',503);
    await db.query('INSERT INTO santa_youtube_state(video_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
    // Claim a durable lease before contacting YouTube; shared across serverless instances.
    const claimed=await db.query(`UPDATE santa_youtube_state SET next_poll_at=now()+interval '60 seconds'
      WHERE video_id=$1 AND next_poll_at<=now() RETURNING *`,[id]);
    if (!claimed.rowCount) return;
    const state=claimed.rows[0];
    let chatId=state.chat_id, token=state.page_token, stats=state.stats, statsAt=state.stats_at;
    try {
      if (!statsAt || now()-new Date(statsAt).getTime()>=300000) {
        const video=(await api('videos',{id,part:'snippet,statistics,liveStreamingDetails'})).items?.[0];
        if (!video) throw Object.assign(new Error(),{reason:'videoNotFound'});
        const channel=(await api('channels',{id:video.snippet.channelId,part:'snippet,statistics'})).items?.[0];
        stats=normalizeYouTubeStats(video,channel,now()); statsAt=new Date(now());
        const currentChat=video.liveStreamingDetails?.activeLiveChatId || null;
        if (chatId!==currentChat) token=null;
        chatId=currentChat;
      }
      let messages=null;
      if (chatId) messages=await api('liveChat/messages',{liveChatId:chatId,part:'snippet,authorDetails',maxResults:'2000',...(token?{pageToken:token}:{})});
      const client=await db.connect();
      try {
        await client.query('BEGIN');
        await ingestYouTubeMessages(client,id,messages?.items);
        await client.query(`UPDATE santa_youtube_state SET chat_id=$2,page_token=$3,stats=$4,stats_at=$5,
          synced_at=now(),notice=$6,next_poll_at=now()+($7 * interval '1 millisecond') WHERE video_id=$1`,
        [id,chatId,messages?.nextPageToken || token,stats,statsAt,chatId?null:'Live chat is unavailable: the broadcast may have ended or chat may be disabled.',Math.max(60000,Number(messages?.pollingIntervalMillis)||0)]);
        // Short retention also applies to the approved queue; never retain an unbounded chat archive.
        await client.query("DELETE FROM santa_youtube_messages WHERE captured_at<now()-interval '7 days'");
        await client.query('COMMIT');
      } catch(error) {await client.query('ROLLBACK');throw error;} finally {client.release();}
    } catch(error) {
      const quota=['quotaExceeded','dailyLimitExceeded'].includes(error.reason);
      const reset=['invalidPageToken','pageTokenInvalid','liveChatEnded','liveChatNotFound','liveChatDisabled'].includes(error.reason);
      const notice=quota?'YouTube quota reached. Collection will retry in one hour.':
        reset?'Chat changed or ended. Reconnecting on the next refresh.':'Could not refresh YouTube. Check the server API key and API access. Retrying in five minutes.';
      await db.query(`UPDATE santa_youtube_state SET notice=$2,next_poll_at=now()+($3 * interval '1 second'),
        page_token=CASE WHEN $4 THEN NULL ELSE page_token END,stats_at=CASE WHEN $4 THEN NULL ELSE stats_at END WHERE video_id=$1`,[id,notice,quota?3600:300,reset]);
    }
  }
  async function review(body) {
    const b=validateReview(body);
    if (b.dismissIds !== undefined && (!Array.isArray(b.dismissIds) || b.dismissIds.length>50 || b.dismissIds.some(id=>typeof id!=='string'||id.length>300))) throw fail('Invalid duplicate selection.');
    const client=await pool().connect();
    try {
      await client.query('BEGIN');
      const result=await client.query(`UPDATE santa_youtube_messages SET status=$3,display_text=$4,reviewed_at=CASE WHEN status='approved' AND $3='approved' THEN reviewed_at ELSE now() END,revision=revision+1
        WHERE id=$1 AND video_id=$2 AND revision=$5 AND status<>'removed' RETURNING id,author_id`,[b.id,videoId(),b.status,b.status==='approved'?b.text:null,b.revision]);
      if (!result.rowCount) throw fail('This message changed or was removed. Refresh before reviewing it.',409);
      if(result.rows[0].author_id && b.dismissIds?.length && ['approved','dismissed'].includes(b.status)) {
        await client.query(`UPDATE santa_youtube_messages SET status='dismissed',display_text=NULL,reviewed_at=now(),revision=revision+1
          WHERE video_id=$1 AND author_id=$2 AND status='pending' AND id=ANY($3::text[]) AND id<>$4`,[videoId(),result.rows[0].author_id,b.dismissIds,b.id]);
      }
      await client.query('COMMIT');
    } catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  }

  async function report(query={}) {
    const requestedStatus=query.status || 'pending';
    const status=requestedStatus==='duplicates'?'approved':requestedStatus;
    const page=Number(query.page || 1);
    if (!['pending','approved','dismissed','removed'].includes(status) || !Number.isSafeInteger(page) || page<1 || page>10000) throw fail('Invalid queue page.');
    const db=pool(),id=videoId();
    const [state,counts,items,activeApproved]=await Promise.all([
      db.query('SELECT stats,synced_at,notice,next_poll_at FROM santa_youtube_state WHERE video_id=$1',[id]),
      db.query("SELECT status,count(*)::integer AS count,count(DISTINCT COALESCE(author_id,id))::integer AS groups FROM santa_youtube_messages WHERE video_id=$1 AND captured_at>now()-interval '7 days' AND (status<>'approved' OR reviewed_at>now()-interval '24 hours') GROUP BY status",[id]),
      db.query(status==='pending'?`WITH ranked AS (
        SELECT *,row_number() OVER(PARTITION BY COALESCE(author_id,id) ORDER BY published_at DESC,id) AS rank
        FROM santa_youtube_messages WHERE video_id=$1 AND status=$2 AND captured_at>now()-interval '7 days' AND (status<>'approved' OR reviewed_at>now()-interval '24 hours')
      ) SELECT r.id,r.author,r.message,r.published_at AS "publishedAt",r.status,r.display_text AS "displayText",r.revision,r.ai_suggestion AS "aiSuggestion",r.choice_round_id AS "choiceRoundId",
        (SELECT count(*)::integer FROM santa_youtube_messages a WHERE a.video_id=$1 AND a.author_id=r.author_id AND a.status='approved' AND a.reviewed_at>now()-interval '24 hours' AND a.captured_at>now()-interval '7 days') AS "approvedCount",
        (SELECT jsonb_agg(x) FROM (SELECT id,author,message,published_at AS "publishedAt",status,display_text AS "displayText",ai_suggestion AS "aiSuggestion",choice_round_id AS "choiceRoundId",revision FROM ranked a WHERE COALESCE(a.author_id,a.id)=COALESCE(r.author_id,r.id) ORDER BY published_at DESC,id LIMIT 50) x) AS alternatives
        FROM ranked r WHERE rank=1 ORDER BY published_at DESC,id LIMIT 25 OFFSET $3`:`SELECT id,author,message,published_at AS "publishedAt",status,display_text AS "displayText",ai_suggestion AS "aiSuggestion",choice_round_id AS "choiceRoundId",revision
        FROM santa_youtube_messages WHERE video_id=$1 AND status=$2 AND captured_at>now()-interval '7 days' AND (status<>'approved' OR reviewed_at>now()-interval '24 hours')
        ORDER BY published_at DESC,id LIMIT 25 OFFSET $3`,[id,status,(page-1)*25]),
      db.query(`SELECT id,author,author_id AS "authorId",message,published_at AS "publishedAt",status,display_text AS "displayText",ai_suggestion AS "aiSuggestion",choice_round_id AS "choiceRoundId",revision
        FROM santa_youtube_messages WHERE video_id=$1 AND status='approved' AND reviewed_at>now()-interval '24 hours' AND display_text IS NOT NULL AND captured_at>now()-interval '7 days'
        ORDER BY reviewed_at DESC,id LIMIT 50`,[id])]);
    const users=new Map();
    for(const message of activeApproved.rows){if(!message.authorId)continue;const group=users.get(message.authorId)||{id:message.authorId,author:message.author,messages:[]};group.messages.push(message);users.set(message.authorId,group);}
    const duplicates=[...users.values()].filter(group=>group.messages.length>1).sort((a,b)=>b.messages.length-a.messages.length);
    const s=state.rows[0] || {};
    return {configured:!!env.YOUTUBE_API_KEY,videoId:id,stats:s.stats || null,syncedAt:s.synced_at || null,
      notice:s.notice || null,nextPollAt:s.next_poll_at || null,counts:{...Object.fromEntries(counts.rows.map(r=>[r.status,r.count])),duplicates:duplicates.length},groupCounts:Object.fromEntries(counts.rows.map(r=>[r.status,r.groups])),messages:(requestedStatus==='duplicates'?duplicates:items.rows).map(filterYouTubeMessage),page,status:requestedStatus};
  }
  async function ticker() {
    const {rows}=await pool().query(`SELECT id,display_text AS text FROM santa_youtube_messages
      WHERE video_id=$1 AND status='approved' AND reviewed_at>now()-interval '24 hours' AND display_text IS NOT NULL AND captured_at>now()-interval '7 days'
      ORDER BY reviewed_at DESC,id LIMIT 50`,[videoId()]);
    return {videoId:videoId(),messages:rows.map(filterYouTubeMessage)};
  }
  return {sync,review,report,ticker};
}
export const youtubeLive=createYouTubeService();
