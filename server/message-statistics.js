import { salesReport } from './studio-discount-sales.js';
import { discountDashboard } from './studio-discounts.js';
import {homeMessage} from './home-message.js';
import {broadcastSettings,streamSettings,saveStreamSettings} from './stream-settings.js';
import { recordPictureStyle, pictureStyleReport } from './studio-picture-statistics.js';
import {legacyAdvertOutput,legacyChoiceOutput,retiredGraphicAction} from './overlay-control-policy.js';
import {playoutReport,playoutAction,uploadPlayoutImage,playoutImage,listPlayoutImages,deletePlayoutImage} from './overlay-playout.js';
import {choiceReport,choiceAction} from './youtube-choices.js';
import { aiStatus, aiAction } from './youtube-ai.js';
import { advertReport, advertAction, advertImage } from './youtube-adverts.js';
import { youtubeLive } from './youtube-live.js';
import { recordElfShareClick, elfShareClickReport } from './elf-share-statistics.js';
import { recordElfDownload, elfDownloadReport } from './elf-download-statistics.js';
import { copySharedVoucher, listSharedVouchers } from './shared-voucher-dashboard.js';
import { dadSupportReport, recordDadReplacement } from './dad-recording-support.js';
import { androidInstallReport } from './android-install-statistics.js';
import { manageContenders, signContenderUpload } from './contender-management.js';
import { visitorReport } from './google-analytics-statistics.js';
import { markVoucherCopied } from './voucher-copy.js';
import { listDadVouchers } from './dad-vouchers.js';
import { gameReport, recordGameRound } from './christmas-game-statistics.js';
import { dashboardTodos } from './dashboard-todos.js';
import { trackerStageSettings, TRACKER_STAGE_DEFAULTS } from './tracker-stage-settings.js';
import { appleDownloadReport } from './apple-download-statistics.js';
import { recordCheckerDownload, checkerDownloadReport, validDownloadId } from './checker-download-statistics.js';
import { consumeNameAccess } from './santa-name-security.js';
import { listFriendVouchers } from './friend-vouchers.js';
import { requestRecordingStatus } from './request-recording-status.js';
import { dismissNameRequest, rejectNameRequest, databasePool } from './name-request-store.js';
import express from 'express';
import { websiteEmailStatistics } from './website-email-statistics.js';
import { paidStatistics } from './paid-statistics.js';
import { songSubmissionStatistics } from './song-submission-statistics.js';
import { validOwnerToken } from './studio-owner-handler.js';
import { verifyReceipt, recordEngagement, recordDownload, statisticsReport } from './message-statistics-store.js';
import { listNameRequests, recordNameRequest } from './name-request-store.js';
import { normaliseRequestedName } from '../src/lib/santaNameRequests.js';
import { getClerkProxyHost } from './middlewares/clerkProxyMiddleware.js';
export function createStatisticsHandler({ allowed=validOwnerToken, youtube=youtubeLive, todos=dashboardTodos, report=statisticsReport, download=recordDownload, engagement=recordEngagement,
  androidInstalls=androidInstallReport, appleDownloads=appleDownloadReport, elfShares=elfShareClickReport, elfShare=recordElfShareClick, elfDownloads=elfDownloadReport, elfDownload=recordElfDownload, checkerDownloads=checkerDownloadReport, checkerDownload=recordCheckerDownload, checkerLimit=consumeNameAccess,
  requests=listNameRequests, complete=recordNameRequest, dismiss=dismissNameRequest, paid=paidStatistics, emails=websiteEmailStatistics, songs=songSubmissionStatistics, recordingStatus=requestRecordingStatus, friends=listFriendVouchers, dadVouchers=listDadVouchers, copyVoucher=markVoucherCopied, sharedVouchers=listSharedVouchers, copyShared=copySharedVoucher }={}) {
  return async (req,res) => {
    res.set('Cache-Control','private, no-store').set('CDN-Cache-Control','no-store').set('X-Robots-Tag','noindex, nofollow');
    try {
      if (!['GET','POST','PATCH'].includes(req.method)) return res.status(405).json({error:'Method not allowed.'});
      if (req.method !== 'GET') {
        let origin; try { origin=new URL(req.headers.origin); } catch { /* rejected below */ }
        if (!origin || origin.host !== getClerkProxyHost(req) || req.headers['sec-fetch-site']==='cross-site') return res.status(403).json({error:'Please use the Santa Radio website.'});
      }
      if(req.query?.view==='homepage-messages'){
        if(req.method==='PATCH'&&!allowed(req))return res.status(401).json({error:'Unlock the dashboard first.'});
        if(!['GET','PATCH'].includes(req.method))return res.status(405).json({error:'Method not allowed.'});
        return await homeMessage(req,res);
      }
      if(req.query?.view==='broadcast-settings'&&req.method==='GET')return res.json(await broadcastSettings());
      if(req.query?.view==='stream-settings'){
        if(!allowed(req))return res.status(401).json({error:'Unlock the dashboard first.'});
        if(req.method==='PATCH'){try{return res.json(await saveStreamSettings(req.body));}catch(error){return res.status(error.status||503).json({error:error.status?error.message:'Stream settings could not be saved. Please try again.'});}}
        if(req.method!=='GET')return res.status(405).json({error:'Method not allowed.'});
        if(!['broadcast','playout'].includes(req.query.scope))return res.status(400).json({error:'Select a settings scope.'});
        return res.json(await streamSettings(req.query.scope));
      }
      if(req.method==='POST' && req.query?.view==='contender-upload') {
        if(!allowed(req)) return res.status(401).json({error:'Unlock the dashboard to upload a song.'});
        return res.json(await signContenderUpload(req));
      }
      if(req.method==='POST') {
        if (req.body?.action === 'studio-picture-style') {
          if (Object.keys(req.body).some(key => !['action','receipt','style'].includes(key))) return res.status(400).json({error:'Invalid picture choice.'});
          await checkerLimit(req, 'checkerDownload');
          if (!await recordPictureStyle(req.body.receipt, req.body.style)) return res.status(400).json({error:'Invalid or expired picture choice.'});
          return res.json({ok:true});
        }
        if (['game-start','game-reveal'].includes(req.body?.action)) {
          const { eventId, title, action } = req.body;
          if (!validDownloadId(eventId) || (action === 'game-reveal'
            ? typeof title !== 'string' || !title.trim() || title.length > 160 : title !== undefined))
            return res.status(400).json({error:'Invalid round.'});
          await checkerLimit(req, 'checkerDownload');
          await recordGameRound(eventId, title?.trim());
          return res.json({ok:true});
        }
        if (req.body?.action === 'elf-share-click') {
          if (!validDownloadId(req.body.eventId) || Object.keys(req.body).some(key => !['action','eventId'].includes(key)))
            return res.status(400).json({error:'Invalid share-click event.'});
          await checkerLimit(req, 'checkerDownload');
          await elfShare(req.body.eventId);
          return res.json({ok:true});
        }
        if (req.body?.action === 'elf-pdf-download') {
          if (!validDownloadId(req.body.eventId) || Object.keys(req.body).some(key => !['action','eventId'].includes(key)))
            return res.status(400).json({error:'Invalid download event.'});
          await checkerLimit(req, 'checkerDownload');
          await elfDownload(req.body.eventId);
          return res.json({ok:true});
        }
        if (req.body?.action === 'checker-pdf-download') {
          if (!validDownloadId(req.body.eventId) || Object.keys(req.body).some(key => !['action','eventId'].includes(key)))
            return res.status(400).json({error:'Invalid download event.'});
          await checkerLimit(req, 'checkerDownload');
          await checkerDownload(req.body.eventId);
          return res.json({ok:true});
        }
        const id=verifyReceipt(req.body?.receipt);
        if(!id) return res.status(400).json({error:'Invalid or expired recording receipt.'});
        const action = req.body?.action ?? 'download';
        if (!['download','mp4-download','listen','share'].includes(action)) return res.status(400).json({error:'Invalid recording action.'});
        if (action === 'download') await download(id); else await engagement(id, action);
        return res.json({ok:true});
      }
      if(req.method==='GET'&&req.query?.view==='overlay-output')return res.json(await playoutReport());
      if(req.method==='GET'&&req.query?.view==='overlay-image'){const image=await playoutImage(req.query.id);return image?res.set('Cache-Control','public,max-age=86400').type(image.content_type).send(image.bytes):res.status(404).end();}
      if(['overlay-playout','overlay-playout-media'].includes(req.query?.view)){
        if(!allowed(req))return res.status(401).json({error:'Unlock the dashboard first.'});
        try{return res.json(req.query.view==='overlay-playout-media'?(req.method==='PATCH'?(req.body?.action==='delete'?await deletePlayoutImage(req.body.assetId):await uploadPlayoutImage(req.body)):await listPlayoutImages(undefined,req.query.collection)):req.method==='PATCH'?await playoutAction(req.body):await playoutReport({owner:true}));}catch(error){return res.status(error.status||400).json({error:error.message});}
      }
      if(req.method==='GET' && req.query?.view==='youtube-choices-public')return res.json(legacyChoiceOutput(await choiceReport()));
      if(req.method==='GET' && req.query?.view==='youtube-adverts') return res.json(legacyAdvertOutput(await advertReport()));
      if(req.method==='GET' && req.query?.view==='youtube-ad-image'){const image=await advertImage(req.query.id);return image?res.type('image/webp').send(image):res.status(404).end();}
      if(req.query?.view==='youtube-ads'){
        if(!allowed(req))return res.status(401).json({error:'Unlock the dashboard first.'});
        if(req.method==='PATCH')return res.status(409).json({error:'Broadcast graphics are controlled from Playout Centre. Open /playout-centre.'});
        try{return res.json(req.method==='PATCH'?await advertAction(req.body):await advertReport());}catch(error){return res.status(400).json({error:error.message});}
      }
      if(req.method==='GET' && req.query?.view==='youtube-ticker') return res.json(await youtube.ticker());
      if(req.query?.view==='tracker-schedule') {
        if(req.method==='PATCH' && !allowed(req)) return res.status(401).json({error:'Unlock the dashboard first.'});
        if(!['GET','PATCH'].includes(req.method)) return res.status(405).json({error:'Method not allowed.'});
        try { return res.json(await trackerStageSettings(req.method==='PATCH' ? req.body : undefined)); }
        catch(error) {
          // Public clients retain the canonical code schedule if the optional database table
          // has not been provisioned; never silently claim an admin save succeeded.
          if (req.method==='GET') return res.json({settings:TRACKER_STAGE_DEFAULTS,revision:0,unconfigured:true,
            locked:{deliveryStart:'12-24T10:00:00Z',deliveryEnd:'12-25T11:20:00Z',routeStops:new Date().getUTCFullYear() >= 2027 ? 350 : 290}});
          return res.status(error.status || 503).json({error:error.status ? error.message : 'Schedule storage is not configured. Apply the tracker-stage-settings migration first.'});
        }
      }
      if(!allowed(req)) return res.status(401).json({error:'Enter your private Studio owner token to view this dashboard.'});
      if(req.query?.view==='studio-discount-sales' && req.method==='GET') return res.json(await salesReport());
      if(req.query?.view==='studio-discounts') return await discountDashboard(req,res);
      if(req.query?.view==='youtube-choices'){if(req.method==='PATCH'&&retiredGraphicAction('youtube-choices',req.body?.action))return res.status(409).json({error:'Broadcast graphics are controlled from Playout Centre. Open /playout-centre.'});try{return res.json(req.method==='PATCH'?await choiceAction(req.body):await choiceReport({owner:true}));}catch(error){return res.status(400).json({error:error.message});}}
      if(req.query?.view==='youtube-ai') {
        try{return res.json(req.method==='PATCH'?await aiAction(req.body):await aiStatus());}
        catch(error){console.warn('YouTube AI review failed',JSON.stringify({code:error.code||'unknown',kind:error.publicMessage?'review':'database_or_runtime'}));return res.status(503).json({error:(error.publicMessage||'AI review encountered a server error. Please try again shortly.')+' Manual approval is still available.'});}
      }
      if(req.query?.view==='youtube') {
        try {
          if(req.method==='PATCH') {
            if(req.body?.action==='sync') await youtube.sync();
            else if(req.body?.action==='review') await youtube.review(req.body);
            else return res.status(400).json({error:'Invalid YouTube action.'});
          }
          return res.json(await youtube.report(req.query));
        } catch(error) {
          if([400,409,503].includes(error.status)) return res.status(error.status).json({error:error.message});
          throw error;
        }
      }
      if (req.query?.view === 'dad-support') {
        try {
          if (req.method === 'GET') return res.json(await dadSupportReport(req.query.reference));
          if (req.body?.action === 'record-replacement') return res.json(await recordDadReplacement(req.body.reference));
          return res.status(400).json({ error: 'Choose a support action.' });
        } catch (error) {
          if ([400, 409].includes(error.status)) return res.status(error.status).json({ error: error.message });
          throw error;
        }
      }
      if(req.query?.view==='contenders') {
        try { return res.json(await manageContenders(req.method==='PATCH' ? req.body : undefined)); }
        catch(error) { if([400,409,502,503].includes(error.status)) return res.status(error.status).json({error:error.message}); throw error; }
      }
      if(req.method==='GET' && req.query?.view==='android-installs') return res.json(await androidInstalls());
      if(req.method==='GET' && req.query?.view==='visitors') return res.json(await visitorReport());
      if(req.query?.view==='todos') {
        try { return res.json(await todos(req.method==='PATCH'?req.body:undefined)); }
        catch(error) { if([400,404].includes(error.status))return res.status(error.status).json({error:error.message}); throw error; }
      }
      if (req.query?.view === 'shared-vouchers') {
        if (req.method === 'GET') return res.json(await sharedVouchers());
        if (req.body?.action !== 'copy') return res.status(400).json({error:'Choose a voucher action.'});
        const result = await copyShared(req.body.code);
        return result.error ? res.status(result.status).json({error:result.error}) : res.json(result);
      }
      if (req.method === 'PATCH' && ['friends','dad-vouchers'].includes(req.query?.view)) {
        if (req.body?.action !== 'copy') return res.status(400).json({error:'Choose a voucher action.'});
        const result = await copyVoucher(req.query.view, req.body.code);
        if (result.error) return res.status(result.status).json({error:result.error});
        return res.json(result);
      }
      if(req.method==='GET' && req.query?.view==='dad-vouchers') return res.json(await dadVouchers());
      if(req.method==='GET' && req.query?.view==='friends') return res.json(await friends());
      if(req.method==='GET' && req.query?.view==='songs') {
        const raw=req.query.offset ?? '0';
        if(typeof raw!=='string' || !/^\d{1,7}$/.test(raw)) return res.status(400).json({error:'Invalid page.'});
        return res.json(await songs({offset:Number(raw)}).catch(()=>({error:'service_unavailable'})));
      }
      if(req.method==='PATCH') {
        const name=normaliseRequestedName(req.body?.name);
        if(!['recorded','dismiss','restore','reject'].includes(req.body?.action)||!name) return res.status(400).json({error:'Choose a requested name.'});
        if(req.body.action==='reject')return res.json(await rejectNameRequest(name.key));
        if(req.body.action==='recorded')await complete(name.key);else await dismiss(name.key,req.body.action==='restore');return res.json({ok:true});
      }
      const [data,paidResult,emailResult]=await Promise.all([report(),paid().catch(()=>null),emails().catch(()=>null)]);
      data.studioPictureStyles=await pictureStyleReport().catch(()=>null);
      data.christmasGame=await gameReport().catch(()=>null);
      data.appleDownloads=await appleDownloads().catch(()=>null);
      data.checkerDownloads=await checkerDownloads().catch(()=>null);
      data.elfDownloads=await elfDownloads().catch(()=>null);
      data.elfShares=await elfShares().catch(()=>null);
      data.paid=paidResult; data.brevo=null; data.websiteEmails=emailResult;
      try { data.requests=await recordingStatus((await requests(1,'','outstanding',false)).requests); }
      catch { data.requests=null; }
      try { data.nameNotifications=(await databasePool().query("SELECT state,count(*)::integer AS count FROM santa_name_request_notifications WHERE state IN ('pending','sending','review') GROUP BY state")).rows; } catch { data.nameNotifications=null; }
      return res.json(data);
    }catch {return res.status(503).json({error:'The dashboard is temporarily unavailable. Please try again.'});}
  };
}
const app=express();app.disable('x-powered-by');app.use((req,res,next)=>express.json({limit:req.query?.view==='overlay-playout-media'?'4.4mb':req.query?.view==='overlay-playout'?'256kb':req.query?.view==='youtube-ads'?'2mb':'2kb',inflate:false})(req,res,next));app.use(createStatisticsHandler());
app.use((_err,_req,res,_next)=>res.status(400).json({error:'Invalid request.'}));
export default app;
