// Prepares cloud/public: the same game files the laptop serves, with the room
// hooks already patched in (rooms/patch.js refuses to build if the game changed).
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)); // cloud/
const root = path.resolve(here, '..'); // repo root
const require_ = createRequire(import.meta.url);
const { patchGame, patchPage } = require_(path.join(root, 'rooms/patch.js'));

const site = path.join(root, 'local-game/site'), pub = path.join(here, 'public');
rmSync(pub, { recursive: true, force: true });
mkdirSync(pub, { recursive: true });
cpSync(site, pub, { recursive: true });
cpSync(path.join(root, 'local-game/dancers'), path.join(pub, 'dancers'), { recursive: true });
// The server's extra scripts and watch page, served at the same paths as locally.
for (const f of ['sky', 'song', 'live', 'aim', 'umpire', 'captain', 'shots', 'bat', 'rules', 'cheer', 'show', 'cup', 'room'])
  cpSync(path.join(root, `rooms/${f}.js`), path.join(pub, `${f}.js`));
cpSync(path.join(root, 'rooms/watch.html'), path.join(pub, 'watch')); // extensionless, so assets don't redirect it (see worker.js)
// Patch the page and main game file once, here, instead of on every visit.
const main = readdirSync(path.join(pub, 'assets')).find((f) => /^index-.*\.js$/.test(f));
writeFileSync(path.join(pub, 'assets', main), patchGame(readFileSync(path.join(pub, 'assets', main), 'utf8')));
writeFileSync(path.join(pub, 'index.html'), patchPage(readFileSync(path.join(pub, 'index.html'), 'utf8')));
console.log(`cloud/public ready (main bundle: ${main})`);
