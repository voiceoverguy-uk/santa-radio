### YouTube live dashboard and approved ticker

The private website dashboard at `/santa-dashboard` contains channel/stream stats
and a paginated review inbox. The public `/santa-radio-youtube-live` page embeds the
stream using the existing external-media consent setting and rotates up to 50
approved messages. The public feed returns only message IDs and approved text.
No messages are automatically approved. Editing the text and clicking Approve
publishes it; Remove from ticker dismisses it, and Return to pending unpublishes it.
Viewer pages refresh every 15 seconds and clear the ticker if the refresh fails.

Configure `YOUTUBE_API_KEY` as a server-only environment secret (never `VITE_`).
Use the Google Cloud key named Santa Radio Live Chat, restricted to YouTube Data
API v3. `YOUTUBE_LIVE_VIDEO_ID` defaults to `mMrHniQJNCM`; set it when moving to a
new broadcast. The existing `DATABASE_URL` and private owner authentication are
required. `database/youtube-live.sql` is included in the existing production
release migration; for an isolated preview database apply that SQL explicitly.
Production deployment runs this migration before activation.

Collection is dashboard-driven in this first version: keep the dashboard open
with Collect enabled. A database lease limits chat API polling to once a minute
across tabs/instances, honoring a longer interval requested by YouTube. Stats
refresh every five minutes. Closing/suspending the dashboard stops collection;
the public ticker never calls YouTube or starts collection. Recent history may
be incomplete, particularly after a gap. A dedicated streaming worker using
YouTube `streamList` is a future option for unattended or higher-volume capture.

YouTube deletion/retraction events remove matching stored messages from display;
ban events remove that author's stored messages. Changes made while collection
is stopped may be missed. Entries expire from both feeds after seven days;
expired records are pruned on a successful sync. Subscriber counts can be rounded
and missing/hidden figures are shown as unavailable. Analytics and revenue need
separate OAuth access and are not part of this feature.

Validation: `node --test scripts/youtube-live.test.mjs`. Set `PGLITE_TEST_MODULE`
to an installed `@electric-sql/pglite` module path to run the database integration
test as well. Browser approval/display/removal checks use local test data only.
