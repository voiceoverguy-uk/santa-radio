import {databasePool} from './name-request-store.js';
import {defaults,validSchedule} from '../src/lib/homeMessage.js';

export async function homeMessage(req,res,db=databasePool()) {
  let result;
  if(req.method==='PATCH'){
    const {mode,paid,focus,end,revision}=req.body || {};
    const settings={mode,paid,focus,end};
    if(!validSchedule(settings)||!Number.isInteger(revision)||revision<0)
      return res.status(400).json({error:'Check the layout and yearly dates.'});
    result=await db.query('UPDATE santa_home_message SET settings=$1, revision=revision+1 WHERE singleton AND revision=$2 RETURNING settings,revision',[settings,revision]);
    if(!result.rows.length)return res.status(409).json({error:'Settings changed elsewhere. Reload before saving.'});
  } else {
    result=await db.query('SELECT settings,revision FROM santa_home_message WHERE singleton');
  }
  const {settings,revision}=result.rows[0];
  return res.json({...defaults,...settings,revision,now:Date.now()});
}
