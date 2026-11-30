# Contender reminders and sharing

Apply database/contender-reminders.sql to the dedicated contenders database before deploying. This additive migration preserves invitations and votes; never use the unrelated name-request database.

The dashboard shows the welcome button until Brevo accepts the welcome email. It then offers a reminder preview with the saved recipient and rendered message. Only the explicit send button sends an email. The first reminder is available immediately after welcome; subsequent reminders require seven days since the previous accepted reminder. Voting must be open. No scheduled sends or automatic removals are performed.

The server locks the entry while claiming a send, validates the preview against current saved details, and persists the attempt before calling Brevo. Ambiguous delivery stays blocked: check Brevo transactional logs before any manual recovery. Definite rejections allow retry. Changing the saved recipient resets invitation/reminder history, except while delivery is unresolved.

Artist share links use /christmas-contenders?song=ENTRY_ID#ENTRY_ID. The document endpoint supplies the approved artist’s title, description and artwork to social crawlers; the browser focuses the selected card. Invalid or unpublished entries return 404; database failures return 503 rather than generic previews.

Validation: node --test scripts/contender-reminders.test.mjs scripts/contender-sharing.test.mjs. Set PGLITE_TEST_MODULE to an installed @electric-sql/pglite module to exercise transactional SQL with mocked email delivery. Never test by sending real artist emails.
