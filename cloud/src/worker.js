// Front door: the game files come from the public folder (see build.mjs);
// everything live — rooms, songs, watching — goes to the one GameDO.
export { GameDO } from './game.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/watch') {
      // No file extension (see build.mjs): a watch.html file makes assets redirect /watch to itself.
      const page = await env.ASSETS.fetch(request);
      return new Response(page.body, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    if (url.pathname.startsWith('/room/') || url.pathname === '/song') {
      return env.GAME.get(env.GAME.idFromName('main')).fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};
