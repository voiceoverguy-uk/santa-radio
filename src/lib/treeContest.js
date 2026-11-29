export const COMPETITION = 'tree-mendous-2026';
export function votingStatus(settings, now = Date.now()) {
 return settings?.availability === 'scheduled' && now >= Date.parse(settings.opensAt) && now < Date.parse(settings.closesAt) ? 'open' : 'closed';
}
export const TREE_PERMISSION = 'This is my photo and I have permission to share it. It shows a Christmas tree only, with no people. Santa Radio may display it in the competition gallery and feature the winner on its homepage and on air.';
