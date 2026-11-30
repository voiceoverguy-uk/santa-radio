// Whole-word matching avoids censoring innocent names such as Scunthorpe.
// Include common spelling substitutions and punctuation-separated variants.
const words=['fuck','fucks','fucking','fucked','fucker','fuckers','motherfucker','shit','shits','shitty','bullshit','bitch','bitches','bastard','bastards','cunt','cunts','wanker','wankers','twat','twats','arsehole','asshole','assholes','dick','dickhead','cock','pussy','bollocks','piss','pissed'];
const letters={a:'[a@4]',i:'[i1!]',o:'[o0]',s:'[s$5]',e:'[e3]',t:'[t7]'};
const pattern=new RegExp('(?<![\\p{L}\\p{N}])(?:'+words.sort((a,b)=>b.length-a.length).map(word=>[...word].map(c=>letters[c]||c).join('[\\s._*\\-]*')).join('|')+')(?![\\p{L}\\p{N}])','giu');
export function filterYouTubeText(value){return String(value??'').normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g,'').replace(pattern,'[filtered]');}
export function filterYouTubeMessage(message){return {...message,...Object.fromEntries(['message','text','displayText','author'].filter(key=>typeof message[key]==='string').map(key=>[key,filterYouTubeText(message[key])])),...(message.alternatives?{alternatives:message.alternatives.map(filterYouTubeMessage)}:{}),...(message.messages?{messages:message.messages.map(filterYouTubeMessage)}:{})};}
