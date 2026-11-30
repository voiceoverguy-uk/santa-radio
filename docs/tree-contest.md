# Tree-mendous Effort!

Canonical route: `/christmas-tree-competition`. Registered for server rendering and sitemap generation, with a homepage feature and footer link.

## Entry and voting flow

Entrants supply a first name or family name, tree title, optional town/city and country, private email, photo, and explicit photo-use permission. The website asks for trees only, no people, no addresses or postcodes. The browser converts JPEG/PNG/WebP photos up to 20 MB into a WebP bounded to 1600 pixels; the server decodes, validates, resizes and re-encodes again, stripping metadata and limiting the stored output to 1.5 MB. Photos stay in private Blob storage and only approved entries have public media access.

Submitting sends a six-digit email code using the existing Resend configuration. Codes expire in 15 minutes with five attempts. Unverified entries do not enter the moderation queue and cannot be approved. The owner dashboard lets staff review verified photos and approve, reject/unpublish, set dates and choose an approved winner once voting closes. Winning photos are displayed on the homepage; the Christmas Eve radio mention is arranged by the station, not broadcast automatically.

Voting follows Christmas Contenders’ email-code mechanism but uses separate tables and identity namespaces. Votes count only after confirmation, and a database uniqueness constraint prevents repeat votes, including common Gmail aliases. Unpublishing an entry prevents further confirmations. Public counts are hidden; the dashboard shows confirmed totals. Owners must resolve any tie before choosing the winner.

## Configuration and launch

The additive migration was rehearsed on a separate Neon branch and applied to the existing production competition database on 29 November 2026. The tree verification-email flag was enabled for launch. The initial release opens entries and voting immediately, with the editable closing times below.

1. Apply `database/tree-contest.sql` explicitly to the intended competition database, using the existing `CONTENDERS_DATABASE_URL` or `CONTENDERS_URL`. Requests and builds never apply this migration.
2. Use the existing private Blob store via `BLOB_STORE_ID` and Vercel OIDC, or `TREE_BLOB_READ_WRITE_TOKEN` / `BLOB_READ_WRITE_TOKEN`.
3. Retain the existing `SESSION_SECRET` (32+ characters), `RESEND_API_KEY`, `STUDIO_EMAIL_SENDER_APPROVED=true`, `STUDIO_EMAIL_FROM=santa@santaradio.co.uk`, and owner dashboard token. Set `TREE_CONTEST_ENABLED=true` when ready to allow verification messages. The song competition activation flag is unaffected.
4. In the owner dashboard, confirm dates and enable entries/voting. Migration defaults are closed, with suggested voting through 23 December at 20:00 UK time, and entries closing at 18:00. These are editable defaults, not a confirmed schedule.
5. Deploy using the existing website release process. Confirm an actual entry, private moderation, email delivery and a confirmed vote in the intended environment before announcing the competition.

## Brevo source tracking

A hosted Brevo form is unnecessary. The explicit production setup script creates or reuses the dedicated **Tree-mendous Effort!** list in the confirmed **Santa Radio (santa@santaradio.co.uk)** account and stores `brevoListId` in the competition settings. The existing `BREVO_API_KEY` stays in the deployment environment. `TREE_BREVO_LIST_ID` remains a fallback override.

Only voters who explicitly tick the optional newsletter choice are added, after email verification. The list identifies the signup source; consent timestamp, source and wording are recorded separately in `tree_contest_consents`. Existing contacts are updated without clearing unsubscribe/blocklist status. Newsletter failure never rolls back a vote. Without list configuration, the optional signup is hidden. Entry contact emails remain private competition records; entering or voting alone does not subscribe anyone.

The connected Brevo tools could read lists but did not expose list creation. At the owner’s request, the existing server-side Brevo connection performs setup during a production build only when `TREE_SETUP_BREVO=true`. It verifies both the confirmed account email and organization ID, serializes setup using the competition settings row, reuses a uniquely named existing list, and creates only an empty list in the existing folder. Disable the setup flag after completion. It sends no emails and creates no contacts during setup.

Unverified and rejected photos remain private stored records. Establish the competition retention schedule before launch; cleanup is not automated by this change.

## Validation

- `PGLITE_TEST_MODULE=/path/to/@electric-sql/pglite/dist/index.js node --test scripts/tree-contest.test.mjs` exercises actual SQL for verification, approval, private/public views, duplicate votes and rejected entries, plus image decoding and Brevo identity checks. Without PGlite the SQL test is skipped.
- `CHROMIUM_PATH=/path/to/chrome PLAYWRIGHT_BASE_URL=http://127.0.0.1:5178 node scripts/tree-contest-browser.mjs` exercises mobile upload, browser WebP conversion, optional location, entry verification and voting against local mock APIs. No real email is sent.
- Client and SSR builds passed. Dependency portability and whitespace checks passed. The runtime available for checks was Node 24; the project declares Node 22.

## AI example trees
The owner dashboard has a separate AI example section with checkboxes, per-example removal/restoration, Remove selected, and Remove all AI examples. Visibility is saved in the competition settings (`hiddenExampleIds`) and survives page reloads and deployments. Removal hides gallery examples, retaining their assets for restoration next season; it never changes submitted entries or votes. The public page waits for saved settings before showing examples, so removed examples do not flash during loading.
