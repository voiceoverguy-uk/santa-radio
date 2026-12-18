import { season } from './contender-schedule.js';

export async function winnerRecords(pool) {
  const {rows} = await pool.query(`SELECT competition, entry_id AS id, artist, title,
      email_state AS "emailState", email_sent_at AS "emailSentAt", confirmed_votes AS votes, selected_at AS "selectedAt"
    FROM christmas_contenders_winners WHERE withdrawn_at IS NULL
    ORDER BY competition DESC, confirmed_votes DESC, artist, title`);
  return {winners: rows};
}

export async function setWinner(pool, {competition, id, winner}) {
  const {competitionId} = await season(pool);
  if (competition !== competitionId || typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)
      || typeof winner !== 'boolean') {
    throw Object.assign(new Error('Check the competition, song and winner selection.'), {status:400});
  }
  if (winner) {
    const {rows} = await pool.query(`
      INSERT INTO christmas_contenders_winners AS w (competition,entry_id,artist,title,confirmed_votes)
      SELECT e.competition,e.id,e.artist,e.title,
        (SELECT count(*) FROM christmas_contenders_ballots b WHERE b.competition=e.competition
          AND b.entry_id=e.id AND b.mode='live' AND b.state='confirmed')
      FROM christmas_contenders_entries e
      WHERE e.competition=$1 AND e.id=$2 AND e.mode='live' AND e.approved
      ON CONFLICT (competition,entry_id) DO UPDATE SET
        artist=excluded.artist, title=excluded.title, confirmed_votes=excluded.confirmed_votes,
        selected_at=now(), withdrawn_at=NULL WHERE w.withdrawn_at IS NOT NULL
      RETURNING entry_id`, [competition,id]);
    if (!rows.length) {
      const current = await pool.query(`SELECT 1 FROM christmas_contenders_winners
        WHERE competition=$1 AND entry_id=$2 AND withdrawn_at IS NULL`, [competition,id]);
      if (!current.rows.length) throw Object.assign(new Error('This song is no longer listed.'),{status:409});
    }
  } else {
    await pool.query(`UPDATE christmas_contenders_winners SET withdrawn_at=now()
      WHERE competition=$1 AND entry_id=$2 AND withdrawn_at IS NULL`, [competition,id]);
  }
  return winnerRecords(pool);
}
