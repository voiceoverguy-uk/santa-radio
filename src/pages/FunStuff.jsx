import ChristmasPairs from '../components/ChristmasPairs.jsx';
import Soundboard from '../components/Soundboard.jsx';
import ChristmasStudyPromo from '../christmas-game/ChristmasStudyPromo.jsx';
import ElfNamePromo from '../components/ElfNamePromo.jsx';
import FunTreeCompetition from '../components/FunTreeCompetition.jsx';
import './FunStuff.css';

export default function FunStuff() {
  return (
    <main className="fun-stuff-page">
      <header className="fun-stuff-header">
        <h1><img src="/images/santa-radio-fun-stuff-logo-v1.webp" alt="Santa Radio — The Fun Stuff" /></h1>
        <p>A little Christmas fun for everyone.</p>
        <nav aria-label="Choose your Christmas fun">
          <a href="#christmas-pairs">Play Christmas Pairs</a>
          <a href="#santas-soundboard">Santa’s Soundboard</a>
          <a href="#santa-knows-christmas">Santa Knows Christmas</a>
          <a href="#my-elf-name">My Elf Name</a>
          <a href="#tree-mendous-effort">Tree-mendous Effort!</a>
        </nav>
      </header>
      <ChristmasPairs />
      <Soundboard />
      <ChristmasStudyPromo />
      <ElfNamePromo />
      <FunTreeCompetition />
    </main>
  );
}
