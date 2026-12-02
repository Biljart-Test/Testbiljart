// Test: bij het kiezen van een match vraagt de app aan de planner of ze al aan een andere tafel bezig is (competitie, tornooi, speciale competitie).
// Gebruik: node tests/test-bezig-controle.js [repo-map]     (standaard: de map boven tests/)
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
let claimAntwoord = { status: 'ok', bezig: false, tafel: '' };   // wat de planner antwoordt op POST /api/match-claim
let claimStatus = 200;
const claims = [];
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
    if (url.endsWith('/api/match-claim') && req.method() === 'POST') { claims.push(JSON.parse(req.postData()).match_id); if (claimStatus === 0) return route.abort('internetdisconnected'); return route.fulfill({ status: claimStatus, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(claimAntwoord) }); }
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
const nieuweMatch = id => ({ id, date: '2026-12-01', time: '20:00', table: 1, eerste: 'Anna A', tweede: 'Bea B', eerste_club_id: 501, tweede_club_id: 502, eersteDoel: 30, tweedeDoel: 30,
  discipline: 'Vrijspel', cat: 2, match_type: 'Regular', completed: false, whitePlayer: null, witScore: 0, geelScore: 0, witTurns: [], geelTurns: [], witHighest: 0, geelHighest: 0 });

(async () => {
  await new Promise(r => srv.listen(8123, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); await setup(ctx);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://127.0.0.1:8123/index.html'); await sleep(1500);
  console.log('\n=== Bezige matchen: controle bij het kiezen ===');
  const kies = async id => { await page.evaluate(m => { state.matches = [m]; state.currentMatch = null; }, nieuweMatch(id)); claims.length = 0;
    await page.evaluate(i => window.selectMatch(i), id); await sleep(500);
    return page.evaluate(() => ({ gekozen: state.currentMatch ? state.currentMatch.id : null, melding: (document.getElementById('tijdelijkeMeldingBox') || {}).textContent || '' })); };

  console.log('1. De match is vrij');
  claimAntwoord = { status: 'ok', bezig: false, tafel: '' }; claimStatus = 200;
  let r = await kies('501-502');
  check('de app vraagt het aan de planner (met het goede match-id)', claims.join() === '501-502', claims.join());
  check('de match wordt gekozen en je gaat door naar de keuze van de witte bal', r.gekozen === '501-502');

  console.log('2. De match is al aan een andere tafel bezig');
  claimAntwoord = { status: 'ok', bezig: true, tafel: 'Tafel 2' };
  await page.evaluate(() => { const e = document.getElementById('tijdelijkeMeldingBox'); if (e) e.remove(); });
  r = await kies('501-503');
  check('de match wordt NIET gekozen', r.gekozen === null, String(r.gekozen));
  check('een duidelijke melding met de naam van de andere tafel', r.melding.includes('andere tafel') && r.melding.includes('Tafel 2'), r.melding);

  console.log('3. De planner is niet bereikbaar of antwoordt vreemd: spelen moet kunnen');
  claimStatus = 0;
  r = await kies('501-504');
  check('geen verbinding: de match wordt toch gekozen (niet blokkeren)', r.gekozen === '501-504');
  claimStatus = 500; claimAntwoord = { fout: 'kapot' };
  r = await kies('501-505');
  check('een foutmelding van de planner: ook niet blokkeren', r.gekozen === '501-505');
  claimStatus = 200; claimAntwoord = 'rommel';
  r = await kies('501-506');
  check('onleesbaar antwoord: ook niet blokkeren', r.gekozen === '501-506');

  console.log('4. Tornooi-dubbeltje: dezelfde controle vooraan');
  claimStatus = 200; claimAntwoord = { status: 'ok', bezig: true, tafel: 'Tafel 3' };
  await page.evaluate(() => { window.__dubbelGestart = 0; window.startTournamentDubbelMatch = () => { window.__dubbelGestart++; }; });
  await page.evaluate(m => { state.matches = [Object.assign(m, { isDubbelTournament: true, discipline: 'Tornooi', cat: 'Iron' })]; }, nieuweMatch('T3M5'));
  claims.length = 0; await page.evaluate(() => window.selectMatch('T3M5')); await sleep(400);
  check('een bezig dubbeltje start niet', (await page.evaluate(() => window.__dubbelGestart)) === 0 && claims.includes('T3M5'));
  claimAntwoord = { status: 'ok', bezig: false, tafel: '' };
  await page.evaluate(() => window.selectMatch('T3M5')); await sleep(400);
  check('een vrij dubbeltje start wel', (await page.evaluate(() => window.__dubbelGestart)) === 1);

  console.log('5. Speciale competitie: bij het indrukken van Start');
  claimAntwoord = { status: 'ok', bezig: true, tafel: 'Tafel 4' };
  await page.evaluate(() => window.toonSpecialeSpelersKeuze('Dames')); await sleep(600);
  const knoppen = page.locator('#speciaalSpelersLijst button');
  await knoppen.nth(1).click(); await knoppen.nth(2).click();      // Bea + Cleo: mogen volgens de lijst
  claims.length = 0;
  await page.evaluate(() => document.getElementById('speciaalStartBtn').click()); await sleep(500);
  check('het koppel is net aan een andere tafel begonnen: de keuze blijft open met een melding', (await page.locator('#speciaalKeuzeOverlay').count()) === 1 && (await page.locator('#tijdelijkeMeldingBox').innerText()).includes('Tafel 4') && claims.includes('502-503'), claims.join());
  claimAntwoord = { status: 'ok', bezig: false, tafel: '' };
  await page.evaluate(() => document.getElementById('speciaalStartBtn').click()); await sleep(500);
  check('is het koppel vrij: de match start (de keuze verdwijnt)', (await page.locator('#speciaalKeuzeOverlay').count()) === 0 && (await page.evaluate(() => state.currentMatch && state.currentMatch.id)) === '502-503');

  check('geen JavaScript-fouten', errs.length === 0, errs.join('; '));
  await ctx.close();
  await browser.close(); srv.close();
  const bad = results.filter(r => !r).length;
  console.log(`\nResultaat: ${results.length - bad} van ${results.length} gecontroleerd en in orde${bad ? ', ' + bad + ' FOUT' : ''}.`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
