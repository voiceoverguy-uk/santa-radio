import { Link } from 'react-router-dom';
import './ElfNamePromo.css';

export default function ElfNamePromo() {
  return <section id="my-elf-name" className="home-elf" aria-labelledby="home-elf-title">
    <div className="home-elf__inner">
      <div className="home-elf__copy">
        <p className="home-elf__eyebrow">A LITTLE NORTH POLE NONSENSE</p>
        <img className="home-elf__logo" src="/images/my-elf-name-crest.webp" alt="My Elf Name" width="1536" height="1024" loading="lazy" />
        <h2 id="home-elf-title">You look a little… elfish.</h2>
        <p>Three little clues. One gloriously silly elf name. Find out what Santa calls you, then make it official with your very own certificate.</p>
        <Link className="home-elf__button" to="/my-elf-name">Find my elf name</Link>
        <p className="home-elf__note">Free family fun · Printable PDF certificate · No sign-up</p>
      </div>
      <Link className="home-elf__preview" to="/my-elf-name" aria-label="Create your elf name and free certificate">
        <span className="home-elf__ribbon">YOUR NORTH POLE IDENTITY AWAITS</span>
        <img src="/images/elf-certificate-preview.webp" alt="Example Certificate of Elfhood for Sergeant Poopot Sugar Socks, signed by Santa Claus and Head Elf" width="1400" height="990" loading="lazy" />
        <span className="home-elf__caption">Santa signed it. You supply the mischief.</span>
      </Link>
    </div>
  </section>;
}
