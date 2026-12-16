export const bannerThemes=[
 {id:'christmas',name:'Classic Christmas',tag:'CHRISTMAS MAGIC',bg:'radial-gradient(circle at 94% 15%,#d4ad6355,transparent 24%),linear-gradient(115deg,#721e32,#a82b40 60%,#411b2b)',ink:'#fff6e3',accent:'#e5c482'},
 {id:'post',name:'North Pole Post',tag:'A NOTE FROM THE NORTH POLE',bg:'repeating-linear-gradient(135deg,#ffffff08 0 2px,transparent 2px 14px),linear-gradient(110deg,#f8eccf,#ead6ac)',ink:'#214c3b',accent:'#a52d3b'},
 {id:'frost',name:'Frosted Night',tag:'A LITTLE WINTER MAGIC',bg:'radial-gradient(circle at 90% 10%,#c2efff77,transparent 28%),radial-gradient(circle at 5% 90%,#679bb855,transparent 40%),linear-gradient(120deg,#122c50,#244e75)',ink:'#f0fbff',accent:'#b6e8fa'},
 {id:'candy',name:'Candy Cane',tag:'SWEET CHRISTMAS MOMENTS',bg:'repeating-linear-gradient(135deg,#ffffff09 0 20px,#ffffff00 20px 40px),linear-gradient(110deg,#a51e3b,#d83d56)',ink:'#fffaf1',accent:'#fff5e6'},
 {id:'gold',name:'Golden Gift',tag:'SOMETHING SPECIAL FOR YOU',bg:'radial-gradient(ellipse at 85% 30%,#e4c27b35,transparent 50%),linear-gradient(110deg,#27221c,#4c3d27)',ink:'#fff4d7',accent:'#e5bd70'},
 {id:'urgent',name:'Urgent',tag:'URGENT UPDATE',bg:'repeating-linear-gradient(135deg,#ffffff06 0 16px,transparent 16px 32px),linear-gradient(110deg,#9b142b,#d5253e)',ink:'#ffffff',accent:'#fff1b4'},
 {id:'soon',name:'Coming Soon',tag:'COMING SOON',bg:'radial-gradient(ellipse at 80% 0%,#bd798d55,transparent 55%),linear-gradient(120deg,#242340,#4b304f)',ink:'#fff5ed',accent:'#e9c38b'},
 {id:'radio',name:'Santa Radio',tag:'YOU’RE LISTENING TO SANTA RADIO',bg:'radial-gradient(ellipse at 100% 0%,#9e354b44,transparent 55%),linear-gradient(110deg,#151d29,#293344)',ink:'#f6f8fc',accent:'#e4c482'}
];
export const bannerThemeCSS=bannerThemes.map(t=>`.playout-banner-theme[data-theme="${t.id}"]{--banner-bg:${t.bg};--banner-ink:${t.ink};--banner-accent:${t.accent};--banner-tag:"${t.tag}";--banner-ornament:"${{christmas:"✦",post:"✧",frost:"❄",candy:"✦",gold:"✧",urgent:"!",soon:"✦",radio:"♪"}[t.id]}"}`).join('\n')+`
#playout-banner.playout-banner-theme{background:var(--banner-bg);color:var(--banner-ink);border:1px solid color-mix(in srgb,var(--banner-accent) 55%,transparent);border-left:8px solid var(--banner-accent);border-radius:16px;padding:24px 38px 30px;overflow:hidden;box-shadow:0 12px 48px #0007,inset 0 1px 0 #ffffff25}
#playout-banner.playout-banner-theme::before{content:var(--banner-tag);display:block;color:var(--banner-accent);font:700 15px/1.4 Arial,sans-serif;letter-spacing:3px;margin-bottom:12px}
#playout-banner.playout-banner-theme::after{content:var(--banner-ornament);position:absolute;right:38px;top:5px;font:110px/1.4 Georgia,serif;color:var(--banner-accent);opacity:.18;pointer-events:none}
#playout-banner.playout-banner-theme strong{display:block;font-size:42px;line-height:1.15;overflow-wrap:anywhere}
#playout-banner.playout-banner-theme p{font-size:26px;line-height:1.35;max-width:95%}
#playout-banner.playout-banner-theme[data-theme=post]{border-style:dashed;font-family:Georgia,serif}
#playout-banner.playout-banner-theme[data-theme=candy]{border-left:14px solid #fff7ed;border-radius:26px}
#playout-banner.playout-banner-theme[data-theme=gold]{border:2px solid var(--banner-accent);text-align:center}
#playout-banner.playout-banner-theme[data-theme=gold] strong,#playout-banner.playout-banner-theme[data-theme=post] strong{font-family:Georgia,serif}
#playout-banner.playout-banner-theme[data-theme=urgent]{border-radius:3px;border-left-width:16px}
#playout-banner.playout-banner-theme[data-theme=urgent]::before{display:table;padding:5px 12px;background:#fff;color:#ae1830;letter-spacing:2px}
#playout-banner.playout-banner-theme[data-theme=soon]{border-bottom:5px solid var(--banner-accent);border-left-width:1px}
#playout-banner.playout-banner-theme[data-theme=radio]{border-left-color:#cf465b}
#playout-banner.playout-banner-theme[data-fullscreen=true]{border-radius:0;border:0;padding:10%;align-items:center}
#playout-banner.playout-banner-theme[data-fullscreen=true] strong{font-size:76px}
#playout-banner.playout-banner-theme[data-fullscreen=true] p{font-size:36px}
`;
