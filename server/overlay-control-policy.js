// Legacy output clients receive inert schedules, including clients not yet reloaded.
// Keep artwork and the reload command available; never erase the old libraries.
export function legacyAdvertOutput(data){return {...data,settings:{...data.settings,automatic:false},command:null};}
export function legacyChoiceOutput(data){return {...data,round:null,effects:(data.effects||[]).map(effect=>({...effect,enabled:false,command_id:null,command_at:null,command_variant:null}))};}
export function retiredGraphicAction(view,action){return view==='youtube-ads'||view==='youtube-choices'&&!['overlay-reload','reply','cancel'].includes(action);}
