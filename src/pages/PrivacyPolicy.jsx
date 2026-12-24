import { useEffect } from 'react';
import './PrivacyPolicy.css';
import CookiePolicySection from './CookiePolicySection.jsx';
import SantaTrackerPrivacyContent from './SantaTrackerPrivacyContent.jsx';

const privacySectionIds = [
  'santa-radio-little-helpers',
  'christmas-android-current',
  'cookie-overview',
  'youtube-privacy',
  'christmas-radio-privacy',
  'shops-app-privacy',
  'naughty-or-nice-checker-privacy',
  'santa-tracker-ios-privacy',
  'santa-tracker-android-privacy',
  'android-radio-privacy',
  'privacy-choices',
];

export default function PrivacyPolicy() {
  useEffect(() => {
    let frame;
    const focusFragmentHeading = () => {
      cancelAnimationFrame(frame);
      const id = window.location.hash.slice(1);
      if (!privacySectionIds.includes(id)) return;
      // Run after the navigation's scroll reset, including on direct fragment loads.
      frame = requestAnimationFrame(() => {
        const heading = document.getElementById(id);
        if (!heading) return;
        heading.setAttribute('tabindex', '-1');
        heading.scrollIntoView({ block: 'start', behavior: 'instant' });
        heading.focus({ preventScroll: true });
      });
    };

    focusFragmentHeading();
    window.addEventListener('hashchange', focusFragmentHeading);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', focusFragmentHeading);
    };
  }, []);

  return <main className="privacy-page">
    <article className="privacy-content">
      <p className="eyebrow">Santa Radio</p>
      <h1>Privacy Policy</h1>
      <p className="privacy-date">Updated <time dateTime="2026-11-24">24/11/2026</time></p>
      <p>The Santa Radio website, Santa Radio for Android and Christmas Radio UK app for iPhone and iPad are operated by VoiceoverGuy Ltd. For privacy questions, use our <a href="/submit-a-song">contact form</a>.</p>
      <p>This notice also covers Santa Radio 43.0 and Christmas Radio 38.0 for Android through the current recording and Android sections below. This notice covers the current Santa Radio website, Christmas Radio UK for iPhone and iPad, version 35.0; Christmas Music for Shops for Android (package ID com.christmasmusicforshops.app) and Christmas Music for Shops for iPhone and iPad, version 1.0; Santa Radio for Android, version 35.0; and the upcoming Naughty or Nice List Checker for iOS (planned bundle identifier com.santaradio.nicelistchecker), which has not yet been built. The current app-specific sections below explain how each app handles information. The Checker section is interim and will be updated before release. Website features, including forms, Santa audio messages, embedded videos and optional analytics or marketing cookies, are distinct from native app features, but website content can also be displayed inside an app. The website and third-party disclosures therefore also matter for embedded web content. External services may have their own privacy notices.</p>
      <section aria-labelledby="review-privacy"><h2 id="review-privacy">Santa message reviews</h2><p>If you submit a review, we use your verified adult email to prevent duplicate reward emails and send the discount you request on submission. We store your rating, comments, optional adult first name and publication permission. Your email is encrypted while the reward is pending and removed from the review record after successful sending; a keyed identifier remains to prevent repeat rewards. Review content remains for moderation and, only with permission, selected testimonials. Published incentivised testimonials are labelled. Every star rating qualifies for the requested reward email on submission. Publication is separately moderated. To request removal or withdraw publication permission, use our <a href="/submit-a-song">contact form</a>. Reward delivery uses Brevo and does not subscribe you to newsletters.</p></section>
      <p>You can browse and listen without an account. We do not sell personal data.</p>
      <p>This policy also covers <strong>The Santa Tracker by Santa Radio for iOS</strong> in its own native-app section below, separately from the website tracker and the other apps.</p>
      <nav className="privacy-section-nav" aria-label="Privacy policy sections">
        <a href="#cookie-overview">Website &amp; cookies</a>
        <a href="#youtube-privacy">YouTube</a>
        <a href="#christmas-radio-privacy">iPhone/iPad app</a>
        <a href="#shops-app-privacy">Christmas Music for Shops</a>
        <a href="#naughty-or-nice-checker-privacy">Naughty or Nice List Checker</a>
        <a href="#santa-tracker-android-privacy">Santa Tracker Android app</a>
        <a href="#santa-tracker-ios-privacy">The Santa Tracker iOS app</a>
        <a href="#android-radio-privacy">Android app</a>
        <a href="#privacy-choices">Choices &amp; rights</a>
      </nav>
      <section aria-labelledby="tree-competition-privacy"><h2 id="tree-competition-privacy">Tree-mendous Effort! Christmas tree competition</h2><p>We collect a tree photo, a first name or family name, an optional town/city and country, and a private email address. We email a verification code before an entry joins our moderation queue. Approved photos, display names and optional locations appear publicly. Do not include people, street addresses or postcodes.</p><p>Photos are resized and converted to WebP without embedded camera metadata. Unapproved photos remain private. We use your entry email to verify your submission and contact you about the competition or a prize. Vote confirmation uses emailed codes and a protected email fingerprint to prevent duplicate votes; voting does not subscribe you to marketing.</p><p>If you separately choose to receive Santa Radio news, your email is added to our dedicated Tree-mendous Effort! list in Brevo. You can unsubscribe from marketing at any time. For questions about your entry or to request removal, contact santa@santaradio.co.uk.</p></section>
      <CookiePolicySection />

      <section aria-labelledby="santa-radio-little-helpers">
        <h2 id="santa-radio-little-helpers" tabIndex="-1">Santa’s Little Helpers — Santa Radio 43.0 and Christmas Radio UK 38.0 for iOS and Android</h2>
        <p>Little Helpers is an optional recording and submission area for adults aged 18 or over. Listening in either app does not require a recording, account or microphone permission. Adults make and send their own submissions. An adult including someone else must have that person’s permission; anyone including a child must be that child’s parent or legal guardian and authorise their inclusion. Children must not submit recordings themselves.</p>
        <h3>Recording and permission</h3>
        <p>The app asks for microphone access when you choose to record. A recording lasts no longer than 20 seconds and stays on your device for playback until you choose to send it. Local recordings are temporary and removed when the recorder screen is closed. We do not listen through the microphone in the background. Please leave out surnames, school names, addresses and other private details.</p>
        <p>Before sending, the adult must expressly agree to the stated use. We receive the audio, a random recording reference and a record of the permission wording and time. The age-group response is a declaration, not identity verification. We do not request a child’s name, date of birth, email address or account. Network requests also provide normal technical connection information to our hosting providers. Short-lived keyed network identifiers are used to limit abusive upload requests.</p>
        <h3>How recordings may be used</h3>
        <p>With that permission, Santa Radio may select, edit and mix the recording with Santa’s reactions, and broadcast it in Santa’s Little Helpers and Santa Radio jingles, including future Christmas seasons. This use is for entertainment only, not advertising or promotional campaigns. Submission does not guarantee broadcast. Recordings are reviewed by the team before selection; the inbox is not a public gallery. Recordings will never be sold or used to train AI.</p>
        <h3>Storage and retention</h3>
        <p>Audio is stored privately using Vercel Blob, with recording references and permission records in our Neon database. Authorised Santa Radio staff can listen to and manage submissions through a protected dashboard. The audio is not available through a public download link. These providers process data to deliver storage and hosting services.</p>
        <p>Unselected submissions are retained for up to 12 months. Selected clips and finished mixes may be kept while needed for production and continued broadcast, with an annual review. These retention periods apply whether removal is managed manually or with the dashboard’s automatic expiry option. Deleted inbox clips first enter a recoverable Trash for 48 hours, after which access ends and scheduled permanent removal follows. Permission records are removed when their source recording is permanently deleted. Previously created selected mixes may need to be located separately when responding to a withdrawal request.</p>
        <h3>Your choice and withdrawal</h3>
        <p>We rely on permission for the recording and broadcast use described here. You can decline without affecting radio listening. To request access, deletion or withdrawal from future use, use our <a href="/submit-a-song?mode=general">website contact form</a> and include the recording reference shown after sending. We may need further information to identify the recording and confirm your authority. We will stop future use where applicable; broadcasts that have already aired cannot be undone. The rights and complaints information below also applies.</p>
      </section>

      <section aria-labelledby="christmas-android-current">
        <h2 id="christmas-android-current">Christmas Radio for Android — version 38.0</h2>
        <p>Christmas Radio for Android (com.guy.christmasradiopro) plays live radio without an account. Display preferences and cached artwork stay on your device. Android backup is disabled for this app. It connects over HTTPS to Citrus3 for audio and to the Santa Radio website for song information, artwork and optional web features. These services receive IP addresses and normal technical request information and may retain operational logs or listener statistics as described below.</p>
        <p>The optional Little Helpers recorder uses the adult permissions, private storage, retention and deletion arrangements above. Microphone access is requested only when you choose to record. The Tracker shows Santa’s fictional journey and does not request your location.</p>
        <p>The Tracker, Naughty or Nice checker and free Santa Message forms can appear inside the app. The checker uses a supplied first name; the free-message flow asks an adult for their name and email and verifies email access. Their data handling, optional marketing and deletion arrangements are explained in the website sections below. Embedded views reject optional website analytics and marketing by default and block third-party cookies; necessary service storage and network requests still occur. Downloads are saved to the location you select.</p>
        <p>The optional live webcam uses YouTube’s embedded player, starts muted, and sends connection and playback information to Google/YouTube when opened. YouTube’s own privacy practices also apply. Closing the webcam stops that player. No personal recording is sent to YouTube.</p>
      </section>

      <section aria-labelledby="christmas-radio-privacy">
        <h2 id="christmas-radio-privacy" tabIndex="-1">Christmas Radio UK — native iPhone and iPad app, version 35.0</h2>
        <h3>Using the app</h3>
        <p>The app plays the live Christmas Radio stream and displays Now Playing, Up Next and artist artwork. Listening does not require a mandatory account or submission of your name, email address or other contact details.</p>
        <p>Background audio lets listening continue when the app is not on screen. AirPlay and CarPlay provide playback and audio-routing controls on compatible devices. These listening features do not require you to record your voice, take a photograph or upload a selfie, and do not require microphone, camera, contacts, photo-library or location access for radio playback.</p>
        <p>This description applies to Christmas Radio UK version 35.0, not every app carrying the Santa Radio name. Online listening still involves the technical connections described below; it should not be understood as a promise that no data is collected or that all third-party processing has been ruled out.</p>

        <h3>Information stored on your device</h3>
        <p>Optional Snowfall, Blizzard and Festive lights effects can be switched on or off. The app remembers those preferences on your device. It also stores copies of artist artwork and recent song information to reduce downloads and display previously available information when a connection is unavailable. Cached song information is not a recording of the live broadcast.</p>
        <p>The app does not upload these saved preferences or cached copies to us. iOS may remove cached files automatically. Deleting the app, rather than offloading it, removes its local data from that installation. Device settings may also be included in backups managed by Apple; deleting the app does not necessarily remove existing backups.</p>

        <h3>Connections needed for radio playback</h3>
        <p>The app connects over HTTPS to Citrus3, at global.citrus3.com, to receive the live radio stream, and to Santa Radio, at www.santaradio.co.uk, to obtain current and upcoming song information and artist artwork. Vercel hosts the website and its song-information and artwork services.</p>
        <p>These connections necessarily disclose your IP address and normal technical request information to the relevant servers. This can include request times, requested resources, connection duration and device or networking-software information supplied with a request. Stream, metadata and artwork requests may indicate when you listen or which song information and images you request.</p>
        <p>The app does not create an account-based personal listening-history profile. However, the relevant servers or hosting providers may maintain connection logs or listener statistics.</p>

        <h3>Provider processing and retention</h3>
        <p>Vercel and Citrus3 may process technical connection information to deliver their hosting and streaming services, maintain reliability and security, and produce operational or listener statistics. Hosting, access and error logs may be held separately from information cached on your device. Local cache deletion does not control server-log retention.</p>
        <p>Provider log retention periods, processing locations and any international transfers or safeguards depend on the applicable service arrangements. We do not specify a fixed retention period where it has not been confirmed. See <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Vercel’s Privacy Policy</a> for its general practices, and contact us for information about the arrangements relevant to this service. A provider’s general notice does not necessarily describe every setting on our account.</p>
        <p>Deleting the app does not delete information already retained by these providers. Optional website marketing is separate from native app use and requires the consent described below; using the app does not enrol you in marketing.</p>

        <h3>Opening the website</h3>
        <p>If you open the Santa Radio website from the app, the website’s privacy information and cookie choices apply to that website visit. The website’s Google Analytics and Meta Pixel settings describe website visits, not a blanket statement about native-app SDKs or all third-party processing. Accepting website cookies does not automatically give consent for separate app tracking.</p>

        <h3>Privacy questions and your rights</h3>
        <p>For questions about the app’s handling of information, or to exercise applicable data-protection rights, <a href="/submit-a-song">contact us about app privacy</a>. The rights and complaints information elsewhere in this policy also applies to the app.</p>
      </section>

      <section aria-labelledby="shops-app-privacy">
        <h2 id="shops-app-privacy" tabIndex="-1">Christmas Music for Shops — Android, iPhone and iPad apps</h2>
        <h3>iPhone and iPad app, version 1.0</h3>
        <p>The iPhone and iPad app is version 1.0, with bundle ID <code>com.christmasmusicforshops.app</code>.</p>

        <h3>Listening and information stored on your device</h3>
        <p>The app plays live Christmas radio and displays the current artist, song title and artwork. Listening does not require an account or your name, email address or other contact details.</p>
        <p>Display choices for artwork, track details, the Christmas countdown, snow, lights and keep-awake are saved locally on your device. The app also stores a copy of the artwork catalogue and caches images for reuse. These preferences and cached files are kept on the device, not uploaded to us. Clearing local app data does not remove server logs or information already received by providers.</p>

        <h3>Connections and provider records</h3>
        <p>The app connects over HTTPS to Citrus3 at global.citrus3.com for live audio and to Santa Radio at www.santaradio.co.uk for current song information and artwork. Vercel hosts the Santa Radio website and its song-information and artwork services.</p>
        <p>These connections disclose your IP address and ordinary technical request information to the relevant servers. This may include request times, requested resources, connection duration and device or networking-software information supplied with a request. Requests may indicate when you listen or which song information and images you request. Listening without an account does not mean that no data is collected.</p>
        <p>Citrus3 and Vercel may retain operational, access or error logs or listener statistics to deliver, maintain and protect their services. These records are separate from local preferences and caches; clearing local data or deleting the app does not delete provider records. The actual service-specific logging arrangements, retention periods, processing locations and any international transfers or safeguards have not been confirmed. We do not specify unverified retention periods or deletion guarantees. See <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Vercel’s Privacy Policy</a> for its general practices, and contact us about the arrangements relevant to this app. A provider’s general notice does not necessarily describe the settings on our account.</p>

        <h3>External links and website choices</h3>
        <p>The app links to the Santa Radio website, Santa Dash on the App Store and music licensing guidance. When you open a destination, that service’s privacy notice applies. The Santa Radio website’s <a href="#cookie-overview">cookie choices and third-party disclosures</a> apply to website visits, not automatically to native app use. Website cookie consent does not give consent for separate app tracking, and the website’s analytics and marketing settings are not evidence about analytics or crash reporting in the native app.</p>

        <h3>Paid download and the planned Shop Logo feature</h3>
        <p>Apple handles the paid download through the App Store under its own privacy notice. The current app does not accept payment details, shop-logo submissions or activation codes. The Shop Logo tab describes a planned feature and does not currently collect logos or other submissions. We will update this policy before that feature starts collecting information, explaining what is collected, why, who receives it, how long it is kept and the choices available.</p>

        <h3>Android app</h3>
        <p>Christmas Music for Shops for Android, package ID <code>com.christmasmusicforshops.app</code>, is available free on Google Play and is intended for shop owners. It plays live Christmas radio without requiring an account.</p>
        <p>Display preferences are saved locally, and the app caches the artwork catalogue and images for reuse. Android backup or device-transfer features may retain eligible local app data, depending on your device and backup settings.</p>
        <p>For live audio, the app connects over HTTPS to Citrus3 at global.citrus3.com. It also connects over HTTPS to Santa Radio at www.santaradio.co.uk for current song information and artwork; Vercel hosts the Santa Radio website and these services. These requests may disclose your IP address and ordinary request details to the relevant providers, including request times, requested resources, connection duration and information supplied by your device or networking software.</p>
        <p>Citrus3 and Vercel may process connection details and maintain operational, access or error logs to provide and protect their services. Their service-specific logging arrangements and retention periods have not been confirmed, so we do not state an unverified retention period or promise deletion. Clearing local data or uninstalling the app does not delete provider records already received. See <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Vercel’s Privacy Policy</a> for its general practices; it may not describe the settings on our account.</p>
        <p>Links in the app open separate services, whose own privacy notices and settings apply when you visit them. The current Android app has no shop-logo submission, payment or activation flow.</p>

        <h3>Privacy questions and your rights</h3>
        <p>For privacy questions or to exercise applicable data-protection rights, use our <a href="/submit-a-song">contact form</a>. See <a href="#privacy-choices">Your choices and rights</a> for the existing rights and complaints information, including how to complain to the UK Information Commissioner’s Office.</p>
      </section>

      <section aria-labelledby="naughty-or-nice-checker-privacy">
        <h2 id="naughty-or-nice-checker-privacy" tabIndex="-1">Naughty or Nice List Checker</h2>
        <p>Naughty or Nice List Checker is an upcoming iOS app and has not yet been built. Its planned bundle identifier is <code>com.santaradio.nicelistchecker</code>. We’ll update this section before release to explain how the app handles information. For privacy questions about this app, use our <a href="/submit-a-song">contact form</a>.</p>
      </section>

      <section aria-labelledby="santa-tracker-android-privacy">
        <h2 id="santa-tracker-android-privacy" tabIndex="-1">Santa Tracker by Santa Radio — Android version 2.0</h2>
        <p>VoiceoverGuy Ltd operates Santa Tracker by Santa Radio for Android (uk.co.santaradio.santatracker). The app is free and intended for children and adults. Adults should handle the optional Santa Message form and any personal information submitted through it.</p>
        <h3>Offline tracker and device storage</h3>
        <p>The bundled tracker calculates Santa’s fictional journey, countdown and delivery estimates on your device. It does not track your location, require an account or send tracker activity or preview settings to Santa Radio. The native app contains no advertising or analytics SDK and requests no location, microphone, camera or contacts permission. Preview settings may be saved locally. Android app backup is disabled.</p>
        <h3>Optional Santa Message studio</h3>
        <p>Santa Message opens the Santa Radio website’s free message maker inside the app and requires an internet connection. An adult provides their first name, surname and email address, then confirms a code sent through Brevo. A selected child’s first name is sent to the generator to assemble prerecorded audio. No microphone recording is required. The Free Santa audio messages, Message usage statistics and Requests for missing Santa names sections below describe verification, generation, request records, service providers and retention. Normal HTTPS requests also provide IP addresses and technical request information to our hosting services.</p>
        <p>The embedded studio rejects optional website analytics, marketing cookies and external media by default and blocks third-party cookies. Necessary cookies and local storage still support verified access and message limits. The app hides the website’s optional marketing signup and paid promotions. Message-generation and download statistics described below still apply; the offline tracker is separate.</p>
        <h3>Downloads, sharing and deletion</h3>
        <p>When you choose a gift download or share action, the app saves or temporarily caches the generated file and hands it to Android’s download or sharing controls. Files may contain the name you selected. Only share them with recipients you choose. Copies saved in Downloads or sent to another app remain under your control and are not removed by clearing this app’s storage. Clearing app storage removes its local settings and website session; this does not delete records held by service providers.</p>
        <p>There is no tracker account to delete. To request deletion of information supplied to Santa Messages or ask a privacy question, use our <a href="/submit-a-song?mode=general">general enquiry form</a> and mention “Santa Tracker for Android”. The website sections below explain applicable retention and privacy rights. External links opened in your browser follow that website’s own privacy choices.</p>
      </section>

      <section aria-labelledby="santa-tracker-ios-privacy">
        <h2 id="santa-tracker-ios-privacy" tabIndex="-1">The Santa Tracker — native iOS app</h2>
        <SantaTrackerPrivacyContent embedded />
      </section>

      <section aria-labelledby="android-radio-privacy">
        <h2 id="android-radio-privacy" tabIndex="-1">Santa Radio for Android — version 35.0</h2>
        <h3>Using the app</h3>
        <p>Santa Radio for Android, version 35.0, is operated by VoiceoverGuy Ltd. It plays live radio and displays current and upcoming song information and artist artwork. You can listen without creating an account or providing your name, email address or other contact details. The native app does not create an account-based listening-history profile, and native listening does not subscribe you to marketing.</p>
        <p>The native app has no advertising or analytics SDKs. The owner confirms that the radio stream and Santa Tracker contain no adverts or sponsorship messages. This does not mean that no data is collected or processed: listening and displaying online content involve the connections described below, and embedded website content has separate optional integrations.</p>

        <h3>Permissions and decorative effects</h3>
        <p>The signed Android version 35.0 release requests no microphone, camera, contacts, location, photo-library or physical-activity recognition permissions. The Santa Tracker displays Santa’s route, not the listener’s GPS location.</p>
        <p>Optional foreground shake and tilt effects process motion readings locally. The app code does not upload those readings to station servers. System reduced-motion and low-power settings adjust decorative effects.</p>

        <h3>Information stored on your device</h3>
        <p>The app stores display and sound preferences, the Present Stack best score and game settings, catalogue information and cached artwork locally. Its app code does not upload preferences, scores or motion readings to station servers.</p>
        <p>Android backup and device-transfer settings can separately copy eligible app data. Local storage therefore does not mean that app data can never leave the device. Clearing app storage or uninstalling removes local app data from that installation, but does not necessarily erase existing backups, browser storage or records held by service providers.</p>

        <h3>Connections and external services</h3>
        <p>The app uses HTTPS connections to receive live audio from Citrus3 at global.citrus3.com:8164. Current and upcoming song feeds come from stagcommunications.com. Catalogue information, artwork and the Tracker come from the Vercel-hosted Santa Radio website at santa-radio-three.vercel.app. Google Fonts, at fonts.googleapis.com and fonts.gstatic.com, supplies fonts for the embedded Tracker. External links connect to the website, social network or app store you select.</p>
        <p>These requests reveal your IP address and ordinary request, device and network information to the relevant services. This may include request times, requested content, connection duration and information supplied by your device or networking software. Requests can indicate listening times or the content you request. A service may infer an approximate location from an IP address; that is different from accessing your device’s GPS location.</p>

        <h3>The embedded Tracker and external browser</h3>
        <p>The optional Santa Tracker can be embedded in the Android app or opened in an external browser. The embedded view uses JavaScript and incognito mode, with DOM storage and shared and third-party cookies disabled. These limits do not eliminate network requests or server processing, and are not proof that the shipped WebView can never load tracking.</p>
        <p>The website bundle includes optional Google Analytics and Meta integrations, conditional on Analytics and Marketing choices respectively, with both defaults off. Disabling DOM storage does not itself enforce a permanent opt-out: a choice can apply to the current website visit even if it cannot be saved. Google Fonts requests are separate from those optional tracking choices.</p>
        <p>The website’s <a href="#cookie-overview">cookie choices and third-party disclosures</a>, including the <a href="#youtube-privacy">YouTube information</a> where relevant, also apply to embedded website content. An ordinary external browser has its own settings and storage, separate from the app’s embedded view. Neither incognito mode nor these storage and cookie limits establishes children’s privacy compliance.</p>

        <h3>Provider records and retention</h3>
        <p>Streaming, feed and hosting services may maintain connection and error logs or listener statistics. These provider records are separate from local app data; clearing storage or uninstalling does not control their retention or erase information already received.</p>
        <p>The owner does not know the actual station and feed logging arrangements, retention periods, processing locations or international-transfer safeguards. We do not state precise periods or assume particular provider contracts or legal bases where these have not been confirmed. For questions about these arrangements, use our <a href="/submit-a-song">contact form</a>. A provider’s general privacy notice may not describe the settings or arrangements for this service.</p>

        <h3>Children and external forms</h3>
        <p>The intended audience includes all ages, including children. Parents or carers should handle external forms involving children. The review of applicable children’s privacy requirements, including COPPA, GDPR and Google Play Families requirements, remains open; the intended audience and this notice are not a claim of compliance or certification.</p>

        <h3>Privacy questions and your rights</h3>
        <p>For questions about the app’s handling of information, or to exercise applicable data-protection rights, <a href="/submit-a-song">contact us about app privacy</a>. See <a href="#privacy-choices">Your choices and rights</a> for the applicable rights and complaints information. We can help identify relevant services and coordinate requests with providers where appropriate; a provider holding records separately may also need to handle your request directly.</p>
      </section>

      <h2>Other Santa Radio and tvOS apps</h2>
      <p>Older Santa Radio iPhone or iPad apps, older Android app versions, tvOS apps and other linked apps may have different features, permissions and data practices. The descriptions above must not be applied to them automatically. In particular, they are not claims that no Santa Radio app has ever used a microphone, camera, photo library, selfies or voice-message recordings.</p>
      <p>Check the privacy information and permission prompts for the particular app and version you use. If an older app links to this page and you need information about a feature not described here, contact us with its name, version and platform. Device settings let you review permissions, but withdrawing permission does not erase recordings or information already submitted to a service.</p>

      <h2>When you contact us</h2>
      <p>Our <a href="/submit-a-song">shared contact form</a> lets you choose General enquiry, Song submission or Christmas sponsorship. Each asks for your first name, surname and email address, plus a message of up to 500 characters. Sponsorship enquiries also ask for your brand, website, campaign description and preferred launch date; those details are included in the message. General enquiries and sponsorship enquiries go to our general Brevo form, while song submissions go to a separate Brevo form. If you email us instead, you share your email address and whatever you include. Our lawful basis is legitimate interests: running the station and handling messages people choose to send us, while respecting their privacy.</p>
      <p>Please have a parent or carer handle enquiries involving children and share only necessary details.</p>

      <h2>Song submissions</h2>
      <p>Song submissions also require artist and title, MP3 and artwork uploads, confirmation that no A.I. was used, and permission to host and broadcast the recording and use its artwork. The message has a 500-character limit. Artist, title, file links and confirmations are sent to Brevo in separate fields; uploaded files are shared through download links. We manually screen lyrics and suitability before publication. Do not put private credentials or unnecessary personal information in media links.</p>
      <h2>Christmas Contenders voting</h2>
      <p>We use your email address to send a six-digit voting code through Resend. Your vote counts only after you confirm the code. Codes expire after 15 minutes and allow up to five incorrect attempts. Please have an adult handle participation. Voting does not subscribe you to marketing or add you to a Brevo mailing list.</p>
      <p>Our voting database stores a private keyed fingerprint of your normalised email, your song choice, a vote reference and confirmation time. We recognise common Gmail aliases to prevent duplicate votes. We do not store readable email addresses or codes in the voting database, URLs or application logs. Resend processes the address and verification email to deliver your code. A signed cookie remembers your confirmed vote for up to 30 days; clearing it does not remove your database vote.</p>
      <p>We retain vote fingerprints for competition integrity and may invalidate suspicious votes. One verified email cannot vote twice, but email verification does not uniquely identify a person with multiple accounts. Short-lived keyed request limits help prevent automated abuse. Expired verification records are removed during subsequent code requests. Existing isolated demo records remain separate from live results and are not subscribed or promoted into live votes. Contact us about voting data or deletion requests.</p>
      <p>Choose <a href="/submit-a-song?mode=song">Song submission on the shared contact form</a> and include an artist name, song title, listening link, short bio or description and a link to any promotion of Santa Radio in your message. A required checkbox confirms that you have met these criteria; it is not consent for marketing and is not sent as a separate Brevo attribute. General enquiries do not require these song criteria.</p>
      <p>All three enquiry types are separate from the Santa-message access form and do not open the message maker or give consent for marketing. Explicit Brevo acceptance confirms only that the provider accepted the form, not verified delivery to our inbox, an individual reply, a sponsorship booking or, for songs, airplay. We have not specified unconfirmed Brevo account settings, automatic emails or fixed provider retention periods. For Brevo’s general processing practices, see <a href="https://www.brevo.com/legal/privacypolicy/" target="_blank" rel="noopener noreferrer">Brevo’s Privacy Policy</a>; contact us about the arrangements for your enquiry or submission, or a deletion request.</p>

      <h2>Free Santa audio messages</h2>
      <p>An adult or parent provides their first name, surname and email address to access our personalised Santa audio message maker. We send a six-digit verification code to the email address through Brevo. Access opens only after the correct code is confirmed. Codes expire after 15 minutes and allow up to five incorrect attempts. Request limits help prevent abuse. Marketing is optional. If you tick the separate Santa Radio news box, confirming your code also confirms your request for relevant Santa Radio news, Christmas treats and reminders. Leaving it unticked does not affect access to your free message. Your details are not sent to the audio generator.</p>
      <p>You then choose a child’s first name from the available prerecorded clips. That selection is sent to our message generator to mix the greeting. This is a personalised MP3 assembled from existing recordings, not a microphone recording made by you or your child. You can listen to and download the MP3 on this website; we do not email the generated recording. The generator removes its temporary working copy when the request finishes; copies you download remain under your control.</p>
      <p>We temporarily store encrypted adult contact details, your optional marketing choice and a protected code fingerprint for verification. Successful challenges are deleted; expired challenges are removed during later code requests. A secure cookie remembers verified access for up to 24 hours. A separate encrypted contact cookie supports requested name-availability notifications. Brevo processes the address and code email for delivery. If you opt in and verify your email, we add your name and email to the Santa Message Form list in Brevo and keep a protected email fingerprint, the consent wording, confirmation time and signup outcome as a consent record. Existing email opt-outs and suppressions are respected.</p>
      <p>You can unsubscribe from optional Santa Radio emails at any time using the link in an email or through our <a href="/submit-a-song">contact form</a>. Contact us if you have questions about the details submitted for message access or your consent record.</p>

      <h2>My Santa Messages accounts</h2>
      <p>If you choose an account, Clerk handles sign-in and email verification. We link confirmed Studio purchases using your verified purchase email. Neon stores the account identifier, purchase links, message names, file references and expiry dates. Signing in does not subscribe you to marketing or reset your message allowance.</p>
      <p>Messages created after linking your purchase can be saved in private Vercel Blob storage, together with personalised certificates, letters and Santa pictures. These files may contain the child’s first name and the details you chose for their message. Access requires your account. Collections are available through 31 January after their Christmas season, then access ends and scheduled deletion removes the stored files. Copies you download remain under your control. Use our <a href="/submit-a-song">contact form</a> if you would like your account or saved files removed sooner.</p>
      <h2>Optional Santa Radio news</h2>
      <p>You can choose the optional news checkbox when requesting a free Santa message. After you confirm your email code, we use Brevo to send relevant Santa Radio news, Christmas treats and reminders. Sending an enquiry, voting or submitting a song does not subscribe you.</p>
      <p>We will keep subscription details until you unsubscribe. You can withdraw consent at any time by unsubscribing or emailing us. We may keep a minimal suppression record to respect your opt-out.</p>

      <h2>Using the website</h2>
      <p>The current website does not offer microphone recording, camera capture or selfie-upload features. Images and feature descriptions on the Apps page are not requests for access to your device. This statement is about the website, not the permissions or recording features of separate apps.</p>
      <p>Christmas Pairs is free to play without an account. Its best completed level is saved in your browser on this device, where storage is available. The game does not ask for a name or send your score to a leaderboard. Clearing website data removes the saved best. Game sounds are optional and start switched off.</p>
      <h2>Message usage statistics</h2>
      <p>We keep daily counts of successful free-message creations and the first download click for each recording, grouped by the recorded first name. These statistics are stored in Neon and are not linked to your email, IP address or an account. A random recording receipt prevents duplicate counts; it expires after seven days and expired receipts are removed during dashboard maintenance. Aggregate daily counts remain for reporting. A download click does not prove that a file was saved.</p>
      <h2>Requests for missing Santa names</h2>
      <p>If you choose “Request this name”, we save the requested first name, request dates and a request count in a private database so approved Santa Radio staff can review which recordings listeners would like. Where available, we link the email already supplied for free-message access or your Studio purchase to your request, so Brevo can send a one-off email when its recording is added. The address is encrypted in our request database and removed after sending or after 90 days. A secure access cookie remembers the free-message contact for up to 24 hours. Requesting a name does not sign you up for marketing or promise that a recording will be made.</p>
      <p>For up to 90 days after a name request, we can match the protected fingerprint of the adult email on that request to a successful free or paid message using the same recorded name. This lets us count how many requesters used a new recording. The request history keeps the count, separate counts for free and paid messages and the first matching creation time. It does not show staff the requester’s email or the message.</p>
      <p>In the Message Workshop, changing the written spelling alone does not send it to us. If you separately choose “Send this spelling to Santa’s list”, we save that first-name spelling and the hosted recording you chose, with request counts and dates, in the same private list. This helps staff consider a new recording or a suitable alternate spelling; it does not automatically duplicate, rename or approve audio. Your age, achievement, treat and other message choices are not included. The same request controls and retention described below apply.</p>
      <p>A necessary request-control cookie lasts up to seven days. Short-lived, randomly identified technical records help prevent repeated requests being counted twice and limit excessive submissions. These records stop being used after at most seven days and are removed during subsequent request processing. The requested-name list is kept while needed to review and plan recordings. Only authorised staff can view it. Staff sign-in is provided by Clerk, which processes staff account details and authentication cookies under <a href="https://clerk.com/legal/privacy" target="_blank" rel="noopener noreferrer">its privacy notice</a>. Visitors do not need a Clerk account to request a name.</p>
      <p>Hosting services, including Vercel, process technical information such as IP addresses and browser/request details to deliver and protect the website. Radio playback connects to Citrus3. YouTube supplies video embeds, Google Fonts supplies fonts, and Brevo processes general enquiries and song submissions and, separately, adult details submitted for message access. Some images load from our legacy website. Each recipient may receive technical connection information when its resource is requested, even without an account or optional analytics cookies.</p>
      <p>We remember website cookie choices for up to 180 days using local browser storage. If that cannot save your choice, we try a necessary first-party preference cookie named <code>santaradio-cookie-consent-v2</code> for the same period. It stores only your permission choices and when you made them, not your name or email address. These preferences apply to the browser and website address you are using, not every browser or device. Clearing website data, expired preferences, or a browser refusing both saving methods can make the banner appear again. If neither saving method works, we explain that your choice applies only to the current visit.</p>
      <p>The homepage YouTube TV loads automatically on a first visit after saved preferences are checked,
        and may involve provider cookies, analytics and advertising before you choose. It respects saved
        refusals and can be turned off in Cookie settings. Other YouTube and TuneIn embeds wait for
        external-media permission as described above. Automatic TV loading does not grant consent for
        site analytics, marketing or other media, and turning it off cannot erase data already sent or third-party cookies.
        Ordinary hosting, live-radio and requested-feature connections still disclose technical request
        information even when optional cookies are declined.</p>

      <section aria-labelledby="youtube-privacy">
        <h2 id="youtube-privacy" tabIndex={-1}>YouTube</h2>
        <p>This homepage TV loads YouTube automatically unless a saved preference keeps it off.
          YouTube may use cookies and device information for playback, analytics and advertising.
          Turn it off in Cookie settings or choose Decline optional cookies.
          It attempts muted inline autoplay, subject to your browser. Use Listen Live for sound.
          {' '}<a href="https://www.youtube.com/watch?v=mMrHniQJNCM" target="_blank" rel="noopener noreferrer">Watch directly on YouTube</a>.</p>
      </section>

      <h2>Links and external services</h2>
      <p>Links to app stores, social networks, music platforms and personalised video services take you to separate services with their own privacy notices. Check those notices before sharing information. An email link opens your chosen email service; it does not submit a form on this website.</p>

      <h2>Editorial content and retention</h2>
      <p>We publish artist and celebrity photos and biographies for the station’s editorial features, relying on legitimate interests. Contact us about accuracy, privacy or removal concerns.</p>
      <p>We keep enquiries and submissions only as long as needed to handle them, follow up or resolve relevant issues. Editorial material may remain while relevant; we review concerns and remove or correct content where appropriate. Legal obligations or disputes may require longer retention. Brevo contact records, provider logs and listener statistics have separate retention arrangements; removal of a temporary MP3 or local app cache does not remove those records. Contact us about retention or a deletion request for information you have submitted.</p>

      <h2 id="privacy-choices" tabIndex="-1">Your choices and rights</h2>
      <p>Depending on the circumstances, you can request access, correction, deletion, restriction or portability of your information, and object to processing based on legitimate interests. Withdrawing consent does not affect earlier lawful processing. Email us to exercise your rights. You can also complain to the UK Information Commissioner’s Office.</p>
      <p>These rights apply to relevant website and app information, subject to the conditions and exemptions in data-protection law. You may be asked for proportionate information to verify your identity and identify the records concerned. We normally respond within one month; if a lawful extension is needed, we will explain it. Where a third party acts as a separate controller, you may also need to contact that provider.</p>
    </article>
  </main>;
}
