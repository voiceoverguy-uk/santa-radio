export const graphicEffects=[['none','None'],['travel-right','Left to right'],['travel-left','Right to left'],['travel-up','Bottom to top'],['travel-down','Top to bottom'],['shake','Shake'],['flip','Flip'],['pulse','Pulse'],['bounce','Bounce'],['float','Float'],['rock','Rock'],['spin','Spin 360'],['wobble','Wobble'],['breathe','Zoom breathe'],['glow','Glow']];
export const graphicEffectCSS=`
#playout-custom-graphics .graphic-content{width:100%;height:100%;position:relative;transform-origin:center;animation:none}
#playout-custom-graphics[data-motion-phase=visible]:not([data-dragging=true]) .graphic-content{animation:var(--graphic-effect,none) var(--graphic-effect-speed,2.4s) ease-in-out infinite}
#playout-custom-graphics[data-motion-phase=visible][data-on-screen-effect=spin] .graphic-content,#playout-custom-graphics[data-motion-phase=visible][data-on-screen-effect=flip] .graphic-content{animation-iteration-count:1;animation-fill-mode:forwards}
#playout-custom-graphics[data-motion-phase=visible][data-on-screen-effect^=travel] .graphic-content{animation-iteration-count:1;animation-timing-function:linear;animation-fill-mode:forwards}
@keyframes graphic-travel-right{from{transform:translateX(var(--travel-left))}to{transform:translateX(var(--travel-right))}}
@keyframes graphic-travel-left{from{transform:translateX(var(--travel-right))}to{transform:translateX(var(--travel-left))}}
@keyframes graphic-travel-up{from{transform:translateY(var(--travel-bottom))}to{transform:translateY(var(--travel-top))}}
@keyframes graphic-travel-down{from{transform:translateY(var(--travel-top))}to{transform:translateY(var(--travel-bottom))}}
@keyframes graphic-shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-9px)}40%,80%{transform:translateX(9px)}}
@keyframes graphic-flip{0%,20%{transform:perspective(1200px) rotateY(0)}80%,100%{transform:perspective(1200px) rotateY(360deg)}}
@keyframes graphic-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
@keyframes graphic-bounce{0%,40%,100%{transform:translateY(0)}20%{transform:translateY(-28px)}60%{transform:translateY(-12px)}80%{transform:translateY(-5px)}}
@keyframes graphic-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-18px)}}
@keyframes graphic-rock{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
@keyframes graphic-spin{to{transform:rotate(360deg)}}
@keyframes graphic-wobble{0%,100%{transform:rotate(0)}20%{transform:rotate(-7deg)}40%{transform:rotate(5deg)}60%{transform:rotate(-3deg)}80%{transform:rotate(2deg)}}
@keyframes graphic-breathe{0%,100%{transform:scale(.96)}50%{transform:scale(1.04)}}
@keyframes graphic-glow{0%,100%{filter:drop-shadow(0 0 0 transparent)}50%{filter:drop-shadow(0 0 18px #ffe7a0)}}
@media(prefers-reduced-motion:reduce){#playout-custom-graphics .graphic-content{animation:none!important}}
`;
