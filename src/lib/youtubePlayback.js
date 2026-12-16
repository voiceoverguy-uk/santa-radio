let apiPromise;

// Both monitors share the official API script, but each owns its own player.
export function loadYouTubeAPI() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    let script = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    const created = !script;
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
    }
    const finish = error => {
      clearInterval(poll);
      clearTimeout(timeout);
      script.removeEventListener('error', fail);
      if (error) {
        if (created) script.remove();
        reject(error);
      } else resolve(window.YT);
    };
    const fail = () => finish(new Error('YouTube status API unavailable'));
    const poll = setInterval(() => { if (window.YT?.Player) finish(); }, 100);
    const timeout = setTimeout(fail, 20000);
    script.addEventListener('error', fail, {once: true});
    if (created) document.head.append(script);
  }).catch(error => { apiPromise = undefined; throw error; });
  return apiPromise;
}

export const playbackLabels = {
  connecting: 'CONNECTING', playing: 'STREAM PLAYING', buffering: 'BUFFERING',
  paused: 'PAUSED', ended: 'STREAM ENDED', ready: 'READY TO PLAY',
  blocked: 'PLAYBACK BLOCKED', error: 'STREAM UNAVAILABLE', unknown: 'STATUS UNAVAILABLE',
};

export function observeYouTubePlayback(iframe, report, {loadAPI = loadYouTubeAPI, clock = window} = {}) {
  let disposed = false, player, poll, failed = false, timedOut = false;
  const publish = state => { if (!disposed) report(state); };
  const update = value => {
    const state = ({'-1': 'connecting', 0: 'ended', 1: 'playing', 2: 'paused', 3: 'buffering', 5: 'ready'})[value];
    if (!state) return;
    // An unstarted player is not evidence of recovery from a playback error.
    if (state === 'connecting' && failed) return;
    if (state !== 'connecting') {
      failed = false;
      clock.clearTimeout(timeout);
    }
    publish(state === 'connecting' && timedOut ? 'unknown' : state);
  };
  const timeout = clock.setTimeout(() => { timedOut = true; publish('unknown'); }, 20000);
  publish('connecting');
  loadAPI().then(YT => {
    if (disposed) return;
    player = new YT.Player(iframe, {events: {
      onReady: event => {
        if (disposed) return;
        // Explicitly mute before starting: iframe URL parameters alone are not
        // sufficient for every browser's autoplay policy.
        event.target.mute();
        event.target.playVideo();
        update(event.target.getPlayerState());
        // Also reconcile after a sleeping/backgrounded app misses an event.
        poll = clock.setInterval(() => { if (!disposed && !failed) update(event.target.getPlayerState()); }, 2000);
      },
      onStateChange: event => { if (!disposed) update(event.data); },
      onError: () => { failed = true; clock.clearTimeout(timeout); publish('error'); },
      onAutoplayBlocked: () => { failed = true; clock.clearTimeout(timeout); publish('blocked'); },
    }});
  }).catch(() => { clock.clearTimeout(timeout); publish('unknown'); });
  const stop = () => {
    disposed = true;
    clock.clearTimeout(timeout);
    clock.clearInterval(poll);
    player?.destroy();
  };
  // Called directly by the Start stream button to retain the user gesture.
  stop.play = () => {
    if (disposed || !player?.playVideo) return false;
    failed = false;
    player.mute();
    player.playVideo();
    return true;
  };
  return stop;
}
