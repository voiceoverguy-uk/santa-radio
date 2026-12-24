import LiveOverlayPlayout from './pages/LiveOverlayPlayout.jsx';
import YouTubeLive from './pages/YouTubeLive.jsx';
import MyElfName from './pages/MyElfName.jsx';
import KammyChristmasSpecial from './pages/KammyChristmasSpecial.jsx';
import SantaReview from './pages/SantaReview.jsx';
import MySantaMessages from './pages/MySantaMessages.jsx';
import SantaDashboard from './pages/SantaDashboard.jsx';
import { BESPOKE_MESSAGES_PATH, messageMakerOffers, messageOfferPath } from './lib/messageMakerOffers.js';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import Home from './pages/Home.jsx';
import FamilyQuizzes from './pages/FamilyQuizzes.jsx';
import HeroNamePreview from './pages/HeroNamePreview.jsx';
import Apps from './pages/Apps.jsx';
import FunStuff from './pages/FunStuff.jsx';
import Music from './pages/Music.jsx';
import MugShots from './pages/MugShots.jsx';
import MugshotDetail from './pages/MugshotDetail.jsx';
import SongDetail from './pages/SongDetail.jsx';
import KaraokeLyrics from './pages/KaraokeLyrics.jsx';
import FreeSantaMessage from './pages/FreeSantaMessage.jsx';
import SantaMessageWorkshop from './pages/SantaMessageWorkshop.jsx';
import StudioCheckout from './pages/StudioCheckout.jsx';
import Etsy from './pages/Etsy.jsx';
import DadMessageStudio from './pages/DadMessageStudio.jsx';
import SubmitASong from './pages/SubmitASong.jsx';
import ChristmasContenders from './pages/ChristmasContenders.jsx';
import ChristmasTreeCompetition from './pages/ChristmasTreeCompetition.jsx';
import SantaKnowsChristmas from "./christmas-game/SantaKnowsChristmas.jsx";
import NaughtyNicePage from './naughty-or-nice/NaughtyNicePage.jsx';
import PrivacyPolicy from './pages/PrivacyPolicy.jsx';
import SantaTrackerPrivacy from './pages/SantaTrackerPrivacy.jsx';
import PhotoLicensing from './pages/PhotoLicensing.jsx';
import { mugPhotoTermsPath } from './seo/catalogue.js';
import Links from './pages/Links.jsx';
import SantaStories from './pages/SantaStories.jsx';
import ArtistDetail from './pages/ArtistDetail.jsx';
import SantaTrackerPage from './tracker/app/santa-tracker/page.tsx';
import SantaTrackerPreviewPage from './tracker/app/santa-tracker/preview/page.tsx';
import AudioPlayer from './components/AudioPlayer.jsx';
import Snowfall from './components/Snowfall.jsx';
import { RadioProvider } from './components/RadioProvider.jsx';
import { SantaMessageAccessProvider } from './components/SantaMessageAccessProvider.jsx';
import './north-pole.css';
import './north-pole-glow.css';
import NotFound from './seo/NotFound.jsx';
import StaticPageSeo from './seo/StaticPageSeo.jsx';
import MarketingConsent from './components/MarketingConsent.jsx';
import { CookieConsentProvider } from './privacy/CookieConsentProvider.jsx';
import SantaStaffShell from './components/SantaStaffShell.jsx';
import HomepageSantaStudio from './components/HomepageSantaStudio.jsx';
import SantaMessageOffer from './components/SantaMessageOffer.jsx';
import WorkshopAccessGate from './components/WorkshopAccessGate.jsx';
import { RadioDockVisibilityProvider } from './components/RadioDockVisibility.jsx';
import SantaTrackerStreamPage from './tracker/app/styt/page.tsx';
import { isTrackerCapturePath } from './privacy/trackerPrivacy.js';
import { STUDIO_PATH, STUDIO_ALIASES, STUDIO_CHECKOUT_PATH } from './lib/studioRoute.js';

function StudioRedirect() {
  const { search, hash, state } = useLocation();
  return <Navigate to={{ pathname: STUDIO_PATH, search, hash }} state={state} replace />;
}

import HomeMessageProvider from './components/HomeMessageProvider.jsx';
function WebsiteLayout() {
  const capture = isTrackerCapturePath(useLocation().pathname);
  const checkout = useLocation().pathname === STUDIO_CHECKOUT_PATH;
  const etsy = useLocation().pathname.replace(/\/+$/, '') === '/etsy';
  const pathForPlayout=useLocation().pathname;
  const dashboard = /^\/(?:santa-dashboard|request-names)(?:\/|$)/i.test(pathForPlayout);
  const playout=['/playout-centre','/overlay-playout'].includes(pathForPlayout) || (pathForPlayout === '/' && typeof window !== 'undefined' && ['playoutcentre.com','www.playoutcentre.com'].includes(window.location.hostname));
  if(playout)return <LiveOverlayPlayout/>;
  if (checkout) return <StudioCheckout />;
  if (etsy) return <Etsy />;
  return (
    <>
      {!capture && <><a href="#page-content" className="skip-link">Skip to content</a><Navbar /></>}
      <StaticPageSeo />
      {!capture && <Snowfall />}
      <div id="page-content" tabIndex={-1}><Routes>
        <Route path="/" element={<Home />} />
        <Route path="/quiz" element={<FamilyQuizzes />} />
        {messageMakerOffers.map(offer => <Route key={offer.id} path={messageOfferPath(offer)} element={<Home shareOffer={offer} />} />)}
        <Route path="/leave-a-review" element={<SantaReview />} />
        <Route path="/preview/hero-name-checker" element={<HeroNamePreview />} />
        <Route path="/kammy-christmas-special" element={<KammyChristmasSpecial />} />
        <Route path="/apps" element={<Apps />} />
        <Route path="/santa-radio-fun-stuff" element={<FunStuff />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/santa-tracker/privacy" element={<SantaTrackerPrivacy />} />
        <Route path={mugPhotoTermsPath} element={<PhotoLicensing />} />
        <Route path="/christmas-music" element={<Music />} />
        <Route path="/mugshots/all" element={<MugShots />} />
        <Route path="/mugshots/:slug" element={<MugshotDetail />} />
        <Route path="/christmas-artist/:slug" element={<SongDetail />} />
        <Route path="/christmas-karaoke-lyrics/:slug" element={<KaraokeLyrics />} />
        <Route path="/artist" element={<ArtistDetail />} />
        <Route path={BESPOKE_MESSAGES_PATH} element={<HomepageSantaStudio dedicatedPage />} />
        <Route path="/free-santa-message" element={<FreeSantaMessage />} />
        <Route path="/dad-message-maker" element={<DadMessageStudio />} />
        <Route path={STUDIO_PATH} element={<WorkshopAccessGate><SantaMessageWorkshop /></WorkshopAccessGate>} />
        {STUDIO_ALIASES.map(path => <Route key={path} path={path} element={<StudioRedirect />} />)}
        <Route path="/my-santa-messages/*" element={<MySantaMessages />} />
        <Route path="/santa-radio-youtube-live" element={<YouTubeLive />} />
        <Route path="/santa-dashboard" element={<SantaDashboard />} />
        <Route path="/request-names" element={<Navigate to="/santa-dashboard" replace />} />
        <Route path="/sign-in/*" element={<SantaStaffShell mode="sign-in" />} />
        <Route path="/sign-up/*" element={<SantaStaffShell mode="sign-up" />} />
        <Route path="/my-elf-name" element={<MyElfName />} />
        <Route path="/submit-a-song" element={<SubmitASong />} />
        <Route path="/christmas-contenders" element={<ChristmasContenders />} />
        <Route path="/christmas-tree-competition" element={<ChristmasTreeCompetition />} />
        <Route path="/santa-knows-christmas" element={<SantaKnowsChristmas />} />
        <Route path="/naughty-or-nice-list-checker" element={<NaughtyNicePage />} />
        <Route path="/platforms" element={<Links />} />
        <Route path="/links" element={<Navigate to="/platforms" replace />} />
        <Route path="/santa-stories" element={<SantaStories />} />
        <Route path="/santa-tracker" element={<SantaTrackerPage />} />
        <Route path="/styt" element={<SantaTrackerStreamPage />} />
        <Route path="/santa-tracker/preview" element={<SantaTrackerPreviewPage />} />
        <Route path="/music" element={<Navigate to="/christmas-music" replace />} />
        <Route path="/mugshots" element={<Navigate to="/mugshots/all" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes></div>
      {!capture && <><Footer /><AudioPlayer /></>}
      <MarketingConsent suppressAutomatic={dashboard} />
      {!dashboard && <SantaMessageOffer />}
    </>
  );
}

function App({ Router = BrowserRouter, routerProps = {} }) {
  return (
    <RadioProvider><SantaMessageAccessProvider><CookieConsentProvider><Router {...routerProps}><RadioDockVisibilityProvider>
      <HomeMessageProvider><WebsiteLayout /></HomeMessageProvider>
    </RadioDockVisibilityProvider></Router></CookieConsentProvider></SantaMessageAccessProvider></RadioProvider>
  );
}
export default App;
