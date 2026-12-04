// Test: een oude back-up mag een uitslag die de planner al kent (of die de beheerder verbeterde) nooit opnieuw versturen.
// Gebruik: node tests/test-backup-controle.js [repo-map]     (standaard: de map boven tests/)
// Er gaat NOOIT een verzoek naar een echte server: de planner (https://planner.test) en het lokale Pi-programma worden nagemaakt.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(process.argv[2] || path.join(__dirname, '..'));

// --- kleine statische webserver voor de repo ---
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wav': 'audio/wav', '.png': 'image/png' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(REPO, p);
  if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

// --- nagebootste Pi-dienst (blijft bestaan bij "herstart", zoals de SD-kaart) ---
const pi = { backups: {}, pending: {} };
const log = { serverPosts: [], piDeletes: [], blockedLive: [], sleutels: [], resultGets: 0, tornooiPosts: 0 };
let serverResults = [];   // wat de planner antwoordt op GET /api/match-results
let serverUp = true;
let tornooiOk = true;   // antwoordt de planner op een tornooi-uitslag met succes?

async function setup(ctx) {
  await ctx.route('https://planner.test/**', async route => {
    const req = route.request();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    log.sleutels.push(req.headers()['x-toestel-sleutel']);
    const url = req.url();
    log.blockedLive.push(req.method() + ' ' + url);
    if (url.endsWith('/api/match-result') && req.method() === 'POST') {
      if (!serverUp) return route.abort('internetdisconnected');
      log.serverPosts.push(JSON.parse(req.postData()).match_id);
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' });
    }
    if (!serverUp) return route.abort('internetdisconnected');
    if (url.endsWith('/api/match-results') && req.method() === 'GET') { log.resultGets++; return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(serverResults) }); }
    if (url.includes('/api/tournament/match-result') && req.method() === 'POST') { log.tornooiPosts++; if (!tornooiOk) return route.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":"test"}' }); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }); }
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' });
  });
  await ctx.route(/^http:\/\/(localhost|127\.0\.0\.1):5000\/.*/, async route => {
    const req = route.request();
    const u = new URL(req.url());
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': '*', 'access-control-allow-headers': '*' };
    const json = b => route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(b) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const m = u.pathname;
    if (m === '/status') return json({ status: 'goedgekeurd', koppelcode: '', naam: 'Testtafel', server_url: 'https://planner.test', app_url: 'http://127.0.0.1:8123/index.html' });
    if (m === '/sleutel') return json({ sleutel: 'testsleutel-' + 'x'.repeat(30) });
    if (m === '/shutdown') return json({ ok: true });
    if (m === '/backups' && req.method() === 'GET') return json(Object.values(pi.backups));
    if (m === '/backup' && req.method() === 'POST') { const d = JSON.parse(req.postData()); pi.backups[d.matchId] = d; return json({ ok: true }); }
    if (m.startsWith('/backup/') && req.method() === 'DELETE') { const id = decodeURIComponent(m.slice(8)); delete pi.backups[id]; log.piDeletes.push('backup:' + id); return json({ ok: true }); }
    if (m === '/pending-matches' && req.method() === 'GET') return json(Object.values(pi.pending));
    if (m === '/pending-match' && req.method() === 'POST') { const d = JSON.parse(req.postData()); pi.pending[d.match_id] = d; return json({ ok: true }); }
    if (m.startsWith('/pending-match/') && req.method() === 'DELETE') { const id = decodeURIComponent(m.slice(15)); delete pi.pending[id]; log.piDeletes.push('pending:' + id); return json({ ok: true }); }
    return json({});
  });
}

function uitslag(a, b, datum) { return { match_id: Math.min(a, b) + '-' + Math.max(a, b), played_date: datum, discipline: 'Libre', category: '3', players: [{ club_id: String(a), score: 30 }, { club_id: String(b), score: 12 }] }; }
function backup(id, extra) {
  return Object.assign({ matchId: id, completed: true, wit: 'Testspeler A', geel: 'Testspeler B', date: '2026-11-22', discipline: 'Libre', cat: 3,
    wit_club_id: 90001, geel_club_id: 90002, witScore: 30, geelScore: 12, witTurns: [10, 20], geelTurns: [12], witHighest: 20, geelHighest: 12 }, extra || {});
}
const reset = () => { log.serverPosts.length = 0; log.piDeletes.length = 0; log.resultGets = 0; log.tornooiPosts = 0; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
function check(name, ok, extra) { results.push(ok); console.log((ok ? '  OK   ' : '  FOUT ') + name + (extra ? '  [' + extra + ']' : '')); }
async function start(browser, backups, lokaal) {
  pi.backups = {}; pi.pending = {}; reset();
  backups.forEach(b => { pi.backups[b.matchId] = b; });
  const ctx = await browser.newContext(); await setup(ctx);
  if (lokaal) await ctx.addInitScript(b => localStorage.setItem('biljart_match_backup', JSON.stringify(b)), lokaal);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://127.0.0.1:8123/index.html'); await sleep(1800);
  return { ctx, page, errs };
}

(async () => {
  await new Promise(r => srv.listen(8123, r));
  const browser = await chromium.launch();
  console.log('\n=== Back-up controleren bij de planner voor ze opnieuw verstuurd wordt ===');

  // De pagina haalt zelf bij het opstarten ook al de uitslagen op: dat is het uitgangspunt (nul back-ups)
  serverUp = true; serverResults = [];
  const nul = await start(browser, []); const basis = log.resultGets; await nul.ctx.close();
  console.log('Uitgangspunt: zonder back-ups haalt de pagina de uitslagen ' + basis + 'x op');

  console.log('Test 1: de planner kent de uitslag al (bv. een beheerder verbeterde ze)');
  { serverUp = true; serverResults = [uitslag(90002, 90001, '2026-11-22')];
    const { ctx, page, errs } = await start(browser, [backup('T1-a')], { matchId: 'T1-a' });
    check('er wordt NIETS naar de planner gestuurd', log.serverPosts.length === 0, log.serverPosts.join(','));
    check('de back-up op de Pi is gewist', !('T1-a' in pi.backups) && log.piDeletes.includes('backup:T1-a'));
    check('de back-up in de browser is gewist', await page.evaluate(() => localStorage.getItem('biljart_match_backup') === null));
    check('geen JavaScript-fouten', errs.length === 0, errs.join('; '));
    await ctx.close(); }

  console.log('Test 2: de planner kent de uitslag nog niet');
  { serverUp = true; serverResults = [];
    const { ctx } = await start(browser, [backup('T2-a')]);
    check('de uitslag wordt alsnog verstuurd, één keer', log.serverPosts.filter(x => x === 'T2-a').length === 1, log.serverPosts.join(','));
    check('daarna is de back-up op de Pi gewist', !('T2-a' in pi.backups));
    await ctx.close(); }

  console.log('Test 3: dezelfde spelers maar een andere datum is een andere match');
  { serverUp = true; serverResults = [uitslag(90001, 90002, '2026-10-01')];
    const { ctx } = await start(browser, [backup('T3-a')]);
    check('wordt wel verstuurd', log.serverPosts.includes('T3-a'), log.serverPosts.join(','));
    await ctx.close(); }

  console.log('Test 4: een andere match met andere spelers telt niet');
  { serverUp = true; serverResults = [uitslag(90003, 90004, '2026-11-22')];
    const { ctx } = await start(browser, [backup('T4-a')]);
    check('wordt wel verstuurd', log.serverPosts.includes('T4-a'));
    await ctx.close(); }

  console.log('Test 5: de planner is niet bereikbaar');
  { serverUp = false; serverResults = [];
    const { ctx, page } = await start(browser, [backup('T5-a')], { matchId: 'T5-a' });
    check('er wordt niets verstuurd en niets gewist: de back-up blijft op de Pi', 'T5-a' in pi.backups && log.piDeletes.length === 0);
    check('en blijft in de browser', await page.evaluate(() => localStorage.getItem('biljart_match_backup') !== null));
    check('er komt niets in de wachtrij (volgende keer wordt opnieuw gecontroleerd)', Object.keys(pi.pending).length === 0, JSON.stringify(Object.keys(pi.pending)));
    await ctx.close(); }
  console.log('Test 5b: de planner is er weer');
  { serverUp = true; serverResults = [];
    const { ctx } = await start(browser, [backup('T5-a')]);
    check('de bewaarde back-up wordt nu alsnog correct verwerkt (verstuurd)', log.serverPosts.includes('T5-a'));
    await ctx.close(); }

  console.log('Test 6: meerdere back-ups: de lijst wordt maar één keer opgehaald');
  { serverUp = true; serverResults = [uitslag(90001, 90002, '2026-11-22')];
    const { ctx } = await start(browser, [backup('T6-a'), backup('T6-b', { wit_club_id: 90005, geel_club_id: 90006 }), backup('T6-c', { wit_club_id: 90007, geel_club_id: 90008 })]);
    check('de controle van drie back-ups kost hoogstens één extra ophaling (nu: ' + (log.resultGets - basis) + ' extra)', log.resultGets - basis === 1);
    check('T6-a (bekend) gewist zonder verzenden; T6-b en T6-c (onbekend) verstuurd', !log.serverPosts.includes('T6-a') && log.serverPosts.includes('T6-b') && log.serverPosts.includes('T6-c'), log.serverPosts.join(','));
    await ctx.close(); }

  console.log('Test 7: tornooi en nog lopende matchen slaan de controle over');
  { serverUp = true; serverResults = [uitslag(90001, 90002, '2026-11-22')];
    const { ctx } = await start(browser, [backup('T7-a', { discipline: 'Tornooi' })]);
    check('een tornooimatch gaat gewoon via zijn eigen weg, zonder extra ophaling', log.resultGets - basis === 0 && log.tornooiPosts >= 1, 'extra ' + (log.resultGets - basis) + ', tornooi ' + log.tornooiPosts);
    check('na het doorsturen van de tornooimatch is zijn back-up op de Pi gewist', !('T7-a' in pi.backups) && log.piDeletes.includes('backup:T7-a'), JSON.stringify(Object.keys(pi.backups)) + ' ' + log.piDeletes.join(','));
    await ctx.close(); }
  { serverUp = true; tornooiOk = false; serverResults = [];
    const { ctx } = await start(browser, [backup('T7-c', { discipline: 'Tornooi' })]);
    tornooiOk = true;
    check('antwoordt de planner met een fout, dan blijft de back-up van de tornooimatch staan (niets verloren)', log.tornooiPosts >= 1 && 'T7-c' in pi.backups && !log.piDeletes.includes('backup:T7-c'), log.piDeletes.join(','));
    await ctx.close(); }
  { serverUp = true; serverResults = [uitslag(90001, 90002, '2026-11-22')];
    const { ctx, page } = await start(browser, [backup('T7-b', { completed: false })]);
    check('een nog lopende match wordt niet bij de planner gecontroleerd', log.resultGets - basis === 0 && log.serverPosts.length === 0);
    await ctx.close(); }

  await browser.close(); srv.close();
  const bad = results.filter(r => !r).length;
  console.log(`\nResultaat: ${results.length - bad} van ${results.length} gecontroleerd en in orde${bad ? ', ' + bad + ' FOUT' : ''}.`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
