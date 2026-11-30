export const EXAMPLE_TREES=[
 {id:'example-davis',artist:'Davis Family',title:'A Very Merry Sparkle',artwork:'/images/tree-mendous/lounge-tree-red-gold.webp',example:true},
 {id:'example-freckle',artist:'Freckle Family',title:'All That Glitters',artwork:'/images/tree-mendous/lounge-tree-silver-gold.webp',example:true},
 {id:'example-wilks',artist:'Wilks Family',title:'A for Effort!',artwork:'/images/tree-mendous/lounge-tree-scruffy.webp',example:true},
];
export function visibleExampleTrees(settings={}) {
 const hidden=Array.isArray(settings.hiddenExampleIds)?settings.hiddenExampleIds:[];
 return EXAMPLE_TREES.filter(entry=>!hidden.includes(entry.id));
}
