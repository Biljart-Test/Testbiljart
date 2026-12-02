// Test: het label van een tornooimatch (🏆-Iron, geen ??-Iron) en een koppel dat al aan een andere tafel bezig is (speciale competitie).
// Gebruik: node tests/test-tornooi-label.js [repo-map]     (standaard: de map boven tests/)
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
    if (url.includes('/api/dames/spelers-en-paren')) return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ spelers: [{ club_id: '501', name: 'Anna A' }, { club_id: '502', name: 'Bea B' }, { club_id: '503', name: 'Cleo C' }], gespeelde_paren: ['501_503', '503_501'], bezig_paren: ['501_502', '502_501'] }) });
    if (url.endsWith('/api/match-results') && req.method() === 'GET') { log.resultGets++; return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(serverResults) }); }
    if (url.includes('/api/tournament/match-result') && req.method() === 'POST') { log.tornooiPosts++; return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }); }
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

const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
function check(name, ok, extra) { results.push(ok); console.log((ok ? '  OK   ' : '  FOUT ') + name + (extra ? '  [' + extra + ']' : '')); }

(async () => {
  await new Promise(r => srv.listen(8123, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); await setup(ctx);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://127.0.0.1:8123/index.html'); await sleep(1500);
  console.log('\n=== Label van een tornooimatch en bezige koppels ===');

  console.log('1. Het label in de koptekst');
  const badge = m => page.evaluate(x => window.headerBadge(x), m);
  let b = await badge({ discipline: 'Tornooi', cat: 'Iron' });
  check('een gewoon tornooi toont 🏆-Iron en geen ??-Iron', b.tekst === '🏆-Iron' && !b.tekst.includes('??'), b.tekst);
  b = await badge({ discipline: 'Tornooi', cat: 'Bronze' });
  check('ook voor andere niveaus (🏆-Bronze)', b.tekst === '🏆-Bronze', b.tekst);
  b = await badge({ discipline: 'Tornooi', cat: 'heren' });
  check('de Koning(in)sprijskamp blijft een kroontje, zonder niveau', b.tekst === '👑', b.tekst);
  b = await badge({ discipline: 'Tornooi', cat: 'dames' });
  check('ook bij de koninginneprijskamp', b.tekst === '👑', b.tekst);
  b = await badge({ discipline: 'Vrijspel', cat: '2' });
  check('een gewone competitiematch krijgt zijn eigen afkorting (VS-2)', b.tekst === 'VS-2', b.tekst);
  b = await badge({ discipline: 'Tornooi' });
  check('een tornooi zonder niveau toont 🏆-? (nooit ??)', b.tekst.startsWith('🏆'), b.tekst);
  check('de koptekst gebruikt deze functie', await page.evaluate(() => updateScoringPage.toString().includes('headerBadge')));

  console.log('2. Een koppel dat aan een andere tafel bezig is, kan je niet kiezen');
  await page.evaluate(() => window.toonSpecialeSpelersKeuze('Dames'));
  await sleep(600);
  const knoppen = page.locator('#speciaalSpelersLijst button');
  check('de spelerslijst staat er (3 spelers)', (await knoppen.count()) === 3);
  await knoppen.nth(0).click(); await knoppen.nth(1).click();
  const fout = await page.locator('#speciaalKeuzeError').innerText().catch(() => '');
  check('Anna en Bea spelen al aan een andere tafel: duidelijke melding en de startknop is uit', fout.includes('andere tafel') && await page.locator('#speciaalStartBtn').isDisabled(), fout);
  await knoppen.nth(1).click(); await knoppen.nth(2).click();
  check('Anna en Cleo speelden al tegen elkaar: de oude melding blijft', (await page.locator('#speciaalKeuzeError').innerText().catch(() => '')).includes('speelden al'));
  await knoppen.nth(0).click(); await knoppen.nth(1).click();
  check('Bea en Cleo mogen wel: geen melding, startknop aan', (await page.locator('#speciaalKeuzeError').count()) === 0 && !(await page.locator('#speciaalStartBtn').isDisabled()));
  check('geen JavaScript-fouten', errs.length === 0, errs.join('; '));
  await ctx.close();

  await browser.close(); srv.close();
  const bad = results.filter(r => !r).length;
  console.log(`\nResultaat: ${results.length - bad} van ${results.length} gecontroleerd en in orde${bad ? ', ' + bad + ' FOUT' : ''}.`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
