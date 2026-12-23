type Song = { artist:string; title:string; startedAt?:number; durationSeconds?:number };
export function createListenerClock(options: {
  read(signal:AbortSignal):Promise<unknown>;
  publish(data:{current:Song; upcoming:Song[]; currentStatus:'ready'}):void;
  recover():void;
  fallback():void;
}): {start():Promise<void>|undefined; refresh():Promise<void>; stop():void};
