// js/scoring.js - SCHONE VERSIE (GEEN DUBBELE FUNCTIES)


// ==========================================
// 📡 MATCH STATUS UPDATEN NAAR SERVER
// ==========================================
async function updateMatchStatusOnServer(matchId, status) {
    try {
        console.log(`📡 Stuur signaal: Match ${matchId} is nu '${status}'`);
        
        const response = await serverFetch("/api/match-status", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
                match_id: matchId,
                status: status
            })
        });

        if (response.ok) {
            const data = await response.json();
            console.log(`✅ Server bevestigd:`, data);
        } else {
            console.error("❌ Server fout:", await response.text());
        }
    } catch (error) {
        // Foutafhandeling zodat de app niet crasht als het internet even wegvalt
        console.error("❌ Netwerkfout (match gaat lokaal gewoon door):", error);
    }
}


// ==========================================
// SCORE SCHERM UPDATES
// ==========================================
function updateScoringPage() {
    if (!state.currentMatch) return;

    // ✅ NIEUW: bij Dames bestaat er geen target, dus tonen we dat cijfer niet in de header
    const isDamesForHeader = window.isSpeciaal(state.currentMatch.discipline);

    // 1. Header update
    document.getElementById('headerTarget1').textContent = isDamesForHeader ? '' : state.wit.target;
    document.getElementById('headerTarget2').textContent = isDamesForHeader ? '' : state.geel.target;
    document.getElementById('headerName1').textContent = state.currentMatch.wit;
    document.getElementById('headerName2').textContent = state.currentMatch.geel;

    const cn = state.currentPlayer === 1 ? state.currentMatch.wit : state.currentMatch.geel;
    const btnName = document.getElementById('currentPlayerBtnName');
    if (btnName) btnName.textContent = cn;

    // ✅ 2. DYNAMISCHE DISCIPLINE BADGE (vervangt het zwaardje)
    const badge = window.headerBadge(state.currentMatch);
    const abbr = badge.abbr, colorClass = badge.klasse, cat = state.currentMatch.cat || "?";
    // (Koning(in)sprijskamp krijgt een kroontje, een gewoon tornooi een bekertje, zie headerBadge)

    // Update het HTML element met de nieuwe gekleurde box
    const badgeElement = document.getElementById('headerDisciplineBadge');
    if (badgeElement) {
        // ✅ Bij Koning(in)sprijskamp toont de badge enkel het kroontje, zonder
        // "-heren"/"-dames" erachter — dat voegt niets toe naast het symbool zelf.
        const badgeText = (cat === 'heren' || cat === 'dames') ? abbr : `${abbr}-${cat}`;
        badgeElement.innerHTML = `<span class="discipline-badge ${colorClass}">${badgeText}</span>`;
    }

    // 2. Spelerkaarten & Beurtenlijst
    const witCard = document.getElementById('player1Card');
    const geelCard = document.getElementById('player2Card');
    
    if (witCard && geelCard) {
        witCard.className = `player-card ${state.wit.isWhite ? 'player-white' : 'player-yellow'} ${state.currentPlayer === 1 ? 'player-active' : 'player-inactive'}`;
        geelCard.className = `player-card ${state.geel.isWhite ? 'player-white' : 'player-yellow'} ${state.currentPlayer === 2 ? 'player-active' : 'player-inactive'}`;

        if (typeof updateCurrentTurnSize === 'function') updateCurrentTurnSize();

        // Helper functie voor beurt-weergave (56 beurten, hoogste reeks groen, 0 rood)
        const renderTurns = (turns, player) => {
            if (!turns || turns.length === 0) {
                return '<div style="text-align:center;color:#666;padding:20px;font-size:0.9em;">Nog geen beurten</div>';
            }
            
            // ✅ DAMES: 20 beurten tonen (4 rijen van 5), HEREN: 56 beurten tonen
            const isDames = window.isSpeciaal(state.currentMatch.discipline);
            let speciaalBeurten = isDames ? window.speciaalSpel(state.currentMatch.discipline).beurten : 0;
            if (isDames && speciaalBeurten === 0) speciaalBeurten = Math.max(20, Math.ceil((turns.length + 1) / 5) * 5);      // geen maximum: de lijst groeit mee
            const minBeurten = isDames ? speciaalBeurten : 56;
            const totalToShow = Math.max(minBeurten, turns.length);
            const highest = player.highestSeries || 0;
            let html = '';
            
            // ✅ DAMES: Groepeer per 5 beurten (4 rijen van 5)
            if (isDames) {
                for (let group = 0; group < Math.ceil(speciaalBeurten / 5); group++) {
                    html += '<div class="turn-group">';
                    
                    for (let i = 1; i <= 5; i++) {
                        const turnIndex = (group * 5) + i;
                        if (turnIndex > speciaalBeurten) break;       // het laatste groepje kan korter zijn (bv. 12 beurten = 5 + 5 + 2)
                        const isPlayed = turnIndex <= turns.length;
                        let scoreDisplay = '−';
                        let classes = 'turn-row';
                        
                        if (isPlayed) {
                            const score = turns[turnIndex - 1];
                            
                            if (score === 0) {
                                scoreDisplay = '-';
                                classes += ' played zero-turn';
                            } else {
                                scoreDisplay = score;
                                classes += ' played';
                                
                                if (score === highest && highest > 0) {
                                    classes += ' highest-series';
                                }
                            }
                            
                            if (turnIndex === turns.length && score !== highest) {
                                classes += ' latest-turn';
                            }
                        } else {
                            classes += ' pending';
                        }
                        
                        html += `<div class="${classes}"><span>B${turnIndex}: ${scoreDisplay}</span></div>`;
                    }
                    
                    html += '</div>';
                }
            } else {
                // ✅ HEREN: Normale lange lijst
                for (let i = 1; i <= totalToShow; i++) {
                    const isPlayed = i <= turns.length;
                    let scoreDisplay = '−';
                    let classes = 'turn-row';
                    
                    if (isPlayed) {
                        const score = turns[i - 1];
                        
                        if (score === 0) {
                            scoreDisplay = '-';
                            classes += ' played zero-turn';
                        } else {
                            scoreDisplay = score;
                            classes += ' played';
                            
                            if (score === highest && highest > 0) {
                                classes += ' highest-series';
                            }
                        }
                        
                        if (i === turns.length && score !== highest) {
                            classes += ' latest-turn';
                        }
                    } else {
                        classes += ' pending';
                    }
                    
                    html += `<div class="${classes}"><span>B${i}: ${scoreDisplay}</span></div>`;
                }
            }
            
            return html;
        };

        // ✅ 1. Haal de discipline en categorie op
        const disc = state.currentMatch.discipline || "";
        const cat = state.currentMatch.cat || "";
        // Maak een subtiele tekst, bijv: "Vrijspel • Cat. 2"
        const matchInfo = (disc && cat) ? `<span class="match-info-badge">${disc} • ${cat}</span>` : "";

        // ✅ 2. Update Speler 1 kaart
        witCard.innerHTML = `
            <div>
                <h3>
                    ${state.currentMatch.wit} ${state.wit.isWhite ? '⚪' : '🟡'}
                    ${matchInfo} <!-- Hier wordt de info toegevoegd -->
                </h3>
            </div>
            <div class="turns-scroll-container">
                <div class="turns-list">${renderTurns(state.wit.turns, state.wit)}</div>
            </div>`;

        // ✅ 3. Update Speler 2 kaart
        geelCard.innerHTML = `
            <div>
                <h3>
                    ${state.currentMatch.geel} ${state.geel.isWhite ? '⚪' : '🟡'}
                    ${matchInfo} <!-- Hier wordt de info toegevoegd -->
                </h3>
            </div>
            <div class="turns-scroll-container">
                <div class="turns-list">${renderTurns(state.geel.turns, state.geel)}</div>
            </div>`;
    }

    // 3. Middenblok: Beurt info (DYNAMISCHE KLEUR)
    let currentBeurt = state.currentPlayer === 1 ? state.wit.beurtNummer : state.geel.beurtNummer;
    if (state.matchEnded) currentBeurt = Math.max(1, currentBeurt - 1);
    
    const isWhite = (state.currentPlayer === 1 && state.wit.isWhite) || (state.currentPlayer === 2 && state.geel.isWhite);
    const textColor = isWhite ? '#ffffff' : '#f1c40f';
    const glowColor = isWhite ? 'rgba(255, 255, 255, 0.4)' : 'rgba(241, 196, 15, 0.4)';
    
    let extraInfo = '';
    if (state.isNabeurt) {
        extraInfo = '<div style="margin-top:15px; font-size:1.3rem; color:#ffcc00; font-weight:bold; text-shadow: 0 0 10px rgba(255, 204, 0, 0.5);">⚠️ NABEURT</div>';
    } else if (state.firstToTarget === 1) {
        extraInfo = '<div style="margin-top:15px; font-size:1.3rem; color:#2ecc71; font-weight:bold; text-shadow: 0 0 10px rgba(46, 204, 113, 0.5);">✅ Laatste beurt voor speler 2</div>';
    } else if (state.currentMatch && (state.currentMatch.cat === 'heren' || state.currentMatch.cat === 'dames') && !isWhite && currentBeurt === 15) {
        // ✅ NIEUW: KONING(IN)SPRIJSKAMP - puur visueel signaal (geen echte score-
        // gebaseerde nabeurt, want die bestaat hier niet) zodat de scheids weet
        // dat hij de ballen moet opzetten voor de allerlaatste beurt van de
        // gele speler.
        extraInfo = '<div style="margin-top:15px; font-size:1.3rem; color:#ffcc00; font-weight:bold; text-shadow: 0 0 10px rgba(255, 204, 0, 0.5);">⚠️ NABEURT</div>';
    }

    document.getElementById('currentPlayerDisplay').innerHTML = `
        <div style="text-align:center; pointer-events: none;">
            <div style="font-size:12vh; font-weight:900; color:#7dc4ff; line-height:1; text-shadow: 0 0 25px rgba(125, 196, 255, 0.45);">
                ${currentBeurt}
            </div>
            <div style="margin-top:15px; font-size:1.1rem; color:#bdc3c7; font-weight:bold; text-transform: uppercase; letter-spacing: 1px;">

            </div>
            ${extraInfo}
        </div>`;

    // 4. Updates
    if (typeof updateSideScoreDisplays === 'function') updateSideScoreDisplays();
    updateCurrentScoreDisplay();
    updateHeaderButtons();
    // ✅ NIEUW: alternatief scorebord (pagina 50) live meebewegen, indien actief
    if (typeof window.updateAltScoreboard === 'function') window.updateAltScoreboard();
    
    const ub = document.getElementById('undoBtn');
    if (ub) ub.disabled = !window.lastStateBeforeAdd;
}

function updateCurrentScoreDisplay() {
    const witCurrentEl = document.getElementById('witCurrentVal');
    const geelCurrentEl = document.getElementById('geelCurrentVal');
    const witNeededEl = document.getElementById('witNeededVal');
    const geelNeededEl = document.getElementById('geelNeededVal');
    
    const witCurrentCell = document.getElementById('witCurrentCell');
    const geelCurrentCell = document.getElementById('geelCurrentCell');
    const witNeededCell = document.getElementById('witNeededCell');
    const geelNeededCell = document.getElementById('geelNeededCell');
    
    const witTotalCell = document.getElementById('witTotalCell');
    const geelTotalCell = document.getElementById('geelTotalCell');

    if (witCurrentEl) witCurrentEl.textContent = state.currentInput;
    if (geelCurrentEl) geelCurrentEl.textContent = state.currentInput;

    // ✅ NIEUW: KONING(IN)SPRIJSKAMP heeft geen gedeeld target — hier tonen we
    // in plaats daarvan hoeveel punten NODIG zijn om qua rendement (score÷TSG)
    // voorbij de tegenstander te gaan. Formule: nodig = ⌊tegenscore × (eigen
    // TSG ÷ tegen-TSG)⌋ + 1 (het "+1" om ECHT voorbij te gaan, niet enkel gelijk).
    const isKoningMatchDisplay = state.currentMatch && (state.currentMatch.cat === 'heren' || state.currentMatch.cat === 'dames');
    let n1, n2;
    if (isKoningMatchDisplay) {
        const witScore = state.wit.score + (state.currentPlayer === 1 ? state.currentInput : 0);
        const geelScore = state.geel.score + (state.currentPlayer === 2 ? state.currentInput : 0);
        const tsg1 = parseFloat(String(state.wit.fixedTSG).replace(',', '.')) || 1;
        const tsg2 = parseFloat(String(state.geel.fixedTSG).replace(',', '.')) || 1;
        n1 = Math.max(0, Math.floor(geelScore * (tsg1 / tsg2)) + 1 - witScore);
        n2 = Math.max(0, Math.floor(witScore * (tsg2 / tsg1)) + 1 - geelScore);
    } else {
        n1 = Math.max(0, state.wit.target - state.wit.score - (state.currentPlayer === 1 ? state.currentInput : 0));
        n2 = Math.max(0, state.geel.target - state.geel.score - (state.currentPlayer === 2 ? state.currentInput : 0));
    }
    
    if (witNeededEl) witNeededEl.textContent = n1;
    if (geelNeededEl) geelNeededEl.textContent = n2;

    const witDisplayScore = state.wit.score + (state.currentPlayer === 1 ? state.currentInput : 0);
    const geelDisplayScore = state.geel.score + (state.currentPlayer === 2 ? state.currentInput : 0);
    
    if (witTotalCell) document.getElementById('witTotalVal').textContent = witDisplayScore;
    if (geelTotalCell) document.getElementById('geelTotalVal').textContent = geelDisplayScore;

    witCurrentCell.className = 'score-cell current-turn-cell';
    geelCurrentCell.className = 'score-cell current-turn-cell';
    
    if (state.currentPlayer === 1) {
        witCurrentCell.classList.add('active-player');
        geelCurrentCell.classList.add('turn-hidden');
    } else {
        geelCurrentCell.classList.add('active-player');
        witCurrentCell.classList.add('turn-hidden');
    }

    if (witNeededCell) witNeededCell.classList.toggle('dimmed', state.currentPlayer !== 1);
    if (geelNeededCell) geelNeededCell.classList.toggle('dimmed', state.currentPlayer !== 2);
    if (witNeededCell) witNeededCell.classList.toggle('danger', !isKoningMatchDisplay && n1 <= 5 && n1 > 0);
    if (geelNeededCell) geelNeededCell.classList.toggle('danger', !isKoningMatchDisplay && n2 <= 5 && n2 > 0);
    // ✅ NIEUW: bij Koning een eigen kleurtje (goud/amber, in lijn met de rest
    // van het Koning-thema) i.p.v. het gewone rode "bijna klaar"-effect.
    if (witNeededCell) witNeededCell.classList.toggle('koning-close', isKoningMatchDisplay && n1 <= 5 && n1 > 0);
    if (geelNeededCell) geelNeededCell.classList.toggle('koning-close', isKoningMatchDisplay && n2 <= 5 && n2 > 0);

    // ✅ NIEUW: bij Dames bestaat er geen "te bereiken doel" (altijd vaste 20 beurten),
    // dus het groene aftelblok heeft daar geen betekenis en tonen we niet.
    // FIX: gewone .style.display werd overschreven door een CSS-regel met !important
    // (op .needed-cell), dus we moeten hier zelf ook !important gebruiken via setProperty.
    const isDamesMatch = state.currentMatch && window.isSpeciaal(state.currentMatch.discipline);
    if (witNeededCell) {
        if (isDamesMatch) {
            witNeededCell.style.setProperty('display', 'none', 'important');
        } else {
            witNeededCell.style.removeProperty('display');
        }
    }
    if (geelNeededCell) {
        if (isDamesMatch) {
            geelNeededCell.style.setProperty('display', 'none', 'important');
        } else {
            geelNeededCell.style.removeProperty('display');
        }
    }
    
    if (witTotalCell) witTotalCell.classList.toggle('dimmed', state.currentPlayer !== 1);
    if (geelTotalCell) geelTotalCell.classList.toggle('dimmed', state.currentPlayer !== 2);

    const fmtAvg = (p) => {
        // De speler aan de beurt telt zijn lopende beurt mee (live); na het einde van de match niet meer.
        const nr = p === state.wit ? 1 : 2;
        const lopend = state.currentPlayer === nr && !state.matchEnded;
        const beurten = (p.turns ? p.turns.length : 0) + (lopend ? 1 : 0);
        const punten = p.score + (lopend ? (state.currentInput || 0) : 0);
        return beurten > 0 ? (punten / beurten).toFixed(2).replace('.', ',') : '0,00';
    };
    const fmtTarget = (val) => val && val !== '−' ? parseFloat(String(val).replace(',', '.')).toFixed(2).replace('.', ',') : '−';

    document.getElementById('witPlayedAvg').textContent = fmtAvg(state.wit);
    document.getElementById('witHighest').textContent = state.wit.highestSeries || 0;
    document.getElementById('witTargetAvg').textContent = fmtTarget(state.wit.fixedTSG || '−');

    document.getElementById('geelPlayedAvg').textContent = fmtAvg(state.geel);
    document.getElementById('geelHighest').textContent = state.geel.highestSeries || 0;
    document.getElementById('geelTargetAvg').textContent = fmtTarget(state.geel.fixedTSG || '−');

    window.updateNodigBlokken();
}

// "Nodig": punten die je in DEZE beurt nog moet maken om na deze beurt op tempo te zitten
// (doel / referentiebeurten per beurt: standaard 20, driebanden 40, instelbaar in de planner), naar boven afgerond; live met het huidige punt.
// Gespeeld gemiddelde: lichtgroen bij gelijk of hoger dan het TSG, lichtrood eronder.
// Bij Dames en tornooien bestaat dit niet: geen blokje, geen kleur.
window.updateNodigBlokken = function() {
    const disc = state.currentMatch ? state.currentMatch.discipline : '';
    const geenNodig = window.isSpeciaal(disc) || disc === 'Tornooi';
    const doelBeurten = window.referentiebeurten(disc);   // komt van de planner (Puntentelling); standaard 20, driebanden 40
    const fmtNodig = (p, nr) => {
        const doel = parseFloat(String(p.target).replace(',', '.'));
        if (!doel || isNaN(doel)) return '−';
        const live = state.currentPlayer === nr ? (state.currentInput || 0) : 0;
        const rest = doel - p.score - live;
        if (rest <= 0) return '✓';
        const beurtenGespeeld = p.turns ? p.turns.length : 0;
        const tempoPunten = (doel * (beurtenGespeeld + 1)) / doelBeurten;
        const nodig = Math.ceil(tempoPunten - p.score - live - 1e-9);
        return String(Math.max(0, Math.min(nodig, rest)));
    };
    [1, 2].forEach(nr => {
        const box = document.getElementById('p' + nr + 'NodigAvg');
        if (!box) return;
        if (geenNodig) {
            box.style.setProperty('display', 'none', 'important');
        } else {
            box.style.removeProperty('display');
            box.textContent = fmtNodig(nr === 1 ? state.wit : state.geel, nr);
        }
    });

    const kleurGem = (p, id) => {
        const box = document.getElementById(id);
        if (!box) return;
        box.classList.remove('gem-goed', 'gem-slecht');
        if (geenNodig) return;
        const nr = p === state.wit ? 1 : 2;
        const lopend = state.currentPlayer === nr && !state.matchEnded;
        const beurten = (p.turns ? p.turns.length : 0) + (lopend ? 1 : 0);
        const tsg = parseFloat(String(p.fixedTSG).replace(',', '.'));
        if (!beurten || !tsg || isNaN(tsg)) return;
        const gem = Math.round(((p.score + (lopend ? (state.currentInput || 0) : 0)) / beurten) * 100) / 100;
        const tsgAfgerond = Math.round(tsg * 100) / 100;
        box.classList.add(gem >= tsgAfgerond ? 'gem-goed' : 'gem-slecht');
    };
    kleurGem(state.wit, 'witPlayedAvg');
    kleurGem(state.geel, 'geelPlayedAvg');
};

let geluidGemute = false;


// ==========================================
// 🗣️ SPRAAKFEEDBACK VOOR PUNTEN
// ==========================================
// ==========================================
// 🗣️ SPRAAKFEEDBACK VOOR PUNTEN
// ==========================================
// ✅ NIEUW: gedeelde AudioContext, hergebruikt over alle afspeel-aanroepen
// heen (een nieuwe aanmaken per geluid is onnodig zwaar, en sommige
// browsers beperken het aantal AudioContext-instanties).
let sharedAudioContext = null;
let wekToonGestart = false;

function getSharedAudioContext() {
    if (!sharedAudioContext) {
        sharedAudioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    return sharedAudioContext;
}

// ✅ NIEUW: een continue, quasi-onhoorbare toon die de versterker/speakers
// voortdurend "wakker" houdt — voorkomt dat het EERSTE geluid na een
// periode van stilte vervormd/zwak klinkt (hardware-verschijnsel: de
// versterker valt na inactiviteit in een soort spaarstand).
function startWekToon() {
    if (wekToonGestart) return;
    wekToonGestart = true;
    try {
        const ctx = getSharedAudioContext();
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();
        oscillator.frequency.value = 20;
        gainNode.gain.value = 0.003;
        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        oscillator.start();
        console.log('🔊 Wektoon gestart — versterker blijft actief');
    } catch (e) {
        console.error('Wektoon kon niet starten:', e);
    }
}

document.addEventListener('click', startWekToon, { once: true });
document.addEventListener('keydown', startWekToon, { once: true });

// ✅ Uitgeschakeld: de wektoon loste het echte probleem (koude start) al op —
// extra versterking op specifieke getallen zorgde voor lichte vervorming.
// Leeg laten (niet verwijderen) voor het geval dit ooit terug nodig is.
const EXTRA_VERSTERKTE_SCORES = new Set([]);
const ZEER_STERK_VERSTERKTE_SCORES = new Set([]);
const VERSTERKINGSFACTOR = 3.0;
const STERKE_VERSTERKINGSFACTOR = 6.0;

function playScoreSound(score) {
    if (geluidGemute) return;
    if (score < 1 || score > 500) return;

    const batchNum = Math.ceil(score / 100);
    const batchStart = String((batchNum - 1) * 100 + 1).padStart(3, '0');
    const batchEnd = String(batchNum * 100).padStart(3, '0');
    const bestandsnaam = String(score).padStart(3, '0') + '.wav';
    // ✅ FIX: WAV-bestanden i.p.v. MP3 — live gebruikt de eenvoudige,
    // NIET-geneste mapstructuur.
    const pad = `js/batch_${batchNum}_${batchStart}-${batchEnd}/${bestandsnaam}`;

    let factor = null;
    if (EXTRA_VERSTERKTE_SCORES.has(score)) factor = VERSTERKINGSFACTOR;
    else if (ZEER_STERK_VERSTERKTE_SCORES.has(score)) factor = STERKE_VERSTERKINGSFACTOR;

    if (factor !== null) {
        try {
            const ctx = getSharedAudioContext();
            fetch(pad)
                .then(res => res.arrayBuffer())
                .then(buf => ctx.decodeAudioData(buf))
                .then(audioBuffer => {
                    const source = ctx.createBufferSource();
                    source.buffer = audioBuffer;
                    const gainNode = ctx.createGain();
                    gainNode.gain.value = factor;
                    source.connect(gainNode);
                    gainNode.connect(ctx.destination);
                    source.start(0);
                })
                .catch(e => console.error('Versterkt geluid afspelen mislukt:', e));
        } catch (e) {
            console.error('Web Audio API niet beschikbaar, gewone afspeling:', e);
            const audio = new Audio(pad);
            audio.play().catch(err => console.error('Geluid afspelen mislukt:', err));
        }
    } else {
        const audio = new Audio(pad);
        audio.play().catch(e => console.error('Geluid afspelen mislukt:', e));
    }
}

// ==========================================
// SCORE ACTIES
// ==========================================
window.changeScore = function(delta) {
    if (state.matchEnded) return;
    
    const pot = state.currentInput + delta;
    let newInput = Math.max(0, pot);

    // ✅ NIEUW: bij tornooi-matchen mag je binnen één beurt niet voorbij het target
    // klikken (bij de gewone competitie mag dat wel — daar blijft alles ongewijzigd).
    // ✅ FIX: bij Koning(in)sprijskamp bestaat geen target (altijd 0, want de
    // winnaar wordt via rendement bepaald, niet via een te bereiken doelscore) —
    // die uitsluiten, anders blokkeert elke klik volledig (0 - 0 = geen ruimte).
    const isKoningCatMatch = state.currentMatch && (state.currentMatch.cat === 'heren' || state.currentMatch.cat === 'dames');
    if (state.currentMatch && state.currentMatch.discipline === 'Tornooi' && !isKoningCatMatch) {
        const p = state.currentPlayer === 1 ? state.wit : state.geel;
        const maxAllowed = Math.max(0, p.target - p.score);
        newInput = Math.min(newInput, maxAllowed);
    }

    state.currentInput = newInput;
    
    // ✅ HIER ROEPEN WE DE SPRAAKFUNCTIE AAN ALS ER PUNTEN BIJ KOMEN (+)
    // ✅ HIER ROEPEN WE DE SPRAAKFUNCTIE AAN ALS ER PUNTEN BIJ KOMEN (+)
    if (delta > 0) {
        playScoreSound(state.currentInput);
    }

    // ✅ NIEUW: ook het huidige, nog niet bevestigde cijfer meenemen in de
    // tussentijdse backup, zodat zelfs een onderbreking MIDDEN in een beurt
    // zo goed als niets meer kost.
    if (typeof backupMatchSilently === 'function' && state.currentMatch) {
        backupMatchSilently({
            matchId: state.currentMatch.id, wit: state.currentMatch.wit, geel: state.currentMatch.geel,
            date: state.currentMatch.date, witScore: state.wit.score, geelScore: state.geel.score,
            witTurns: [...state.wit.turns], geelTurns: [...state.geel.turns],
            witDoel: state.wit.target, geelDoel: state.geel.target,
            witHighest: state.wit.highestSeries, geelHighest: state.geel.highestSeries,
            witBeurtNummer: state.wit.beurtNummer, geelBeurtNummer: state.geel.beurtNummer,
            currentPlayer: state.currentPlayer, isNabeurt: state.isNabeurt,
            isFirstPlayerInRound: state.isFirstPlayerInRound, turnNumber: state.turnNumber,
            firstToTarget: state.firstToTarget, completed: state.matchEnded,
            currentInput: state.currentInput
        });
    }
    
    updateCurrentScoreDisplay();
    // ✅ NIEUW: het huidige, nog niet bevestigde cijfer + "nog te maken"
    // live bijwerken op het alternatieve scorebord (pagina 50).
    if (typeof window.updateAltCurrentInputDisplay === 'function') window.updateAltCurrentInputDisplay();
}



// ==========================================
// 💾 TUSSENTIJDSE BACKUP (bij elke beurt), voorkomt volledig gegevensverlies
// bij een onderbreking (stroomuitval, harde herlaad, enz.) tijdens een match.
// ==========================================
function backupMatchSilently(data) {
    const dataMetTijd = {...data, savedAt: Date.now()};

    try {
        localStorage.setItem('biljart_match_backup', JSON.stringify(dataMetTijd));
    } catch (e) {
        console.error('localStorage backup mislukt:', e);
    }

    // ✅ NIEUW: ALTIJD ook naar het lokale, Pi-eigen programmaatje sturen
    // (werkt via localhost, dus zonder internet) — dat schrijft de data naar
    // een echt bestand op de SD-kaart, wat een volledige Pi-herstart WEL
    // overleeft (in tegenstelling tot localStorage, dat gewist wordt door de
    // incognito-modus). We steunen hier NIET op navigator.onLine (onbetrouwbaar),
    // maar sturen dit gewoon telkens mee — het is lokaal en dus snel/goedkoop.
    fetch(LOKAAL_URL + '/backup', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(dataMetTijd)
    }).catch(e => console.error('Lokale Pi-backup mislukt (normaal als het programmaatje nog niet actief is):', e));
}

function clearMatchBackup(matchId) {
    localStorage.removeItem('biljart_match_backup');
    // ✅ NIEUW: ook de Pi-eigen, matchId-specifieke back-up wissen — maar
    // ENKEL wanneer dit aangeroepen wordt NA een bevestigd succesvolle
    // server-sync (zie de aangepaste aanroep in endMatch()/syncMatchToAPI()).
    if (matchId) {
        fetch(LOKAAL_URL + `/backup/${matchId}`, { method: 'DELETE' })
            .catch(e => console.error('Kon Pi-backup niet verwijderen:', e));
    }
}





window.addScore = function() {
    if (state.matchEnded) return;

    const score = state.currentInput;
    const p = state.currentPlayer === 1 ? state.wit : state.geel;
    const t = p.target;

    window.lastStateBeforeAdd = {
        wit: { score: state.wit.score, turns: [...state.wit.turns], beurtNummer: state.wit.beurtNummer, highestSeries: state.wit.highestSeries },
        geel: { score: state.geel.score, turns: [...state.geel.turns], beurtNummer: state.geel.beurtNummer, highestSeries: state.geel.highestSeries },
        currentPlayer: state.currentPlayer,
        turnNumber: state.turnNumber,
        isFirstPlayerInRound: state.isFirstPlayerInRound,
        firstToTarget: state.firstToTarget,
        isNabeurt: state.isNabeurt,
        matchEnded: state.matchEnded,
        currentInput: state.currentInput
    };

    p.score += score;
    p.turns.push(score);
    if (score > p.highestSeries) p.highestSeries = score;
    p.beurtNummer++;

    // ✅ CHECK: Is dit de allereerste beurt van de match?
    if (state.wit.turns.length === 1 && state.geel.turns.length === 0) {
        if (!state.currentMatch.isReportedStarted) {
            state.currentMatch.isReportedStarted = true;
            updateMatchStatusOnServer(state.currentMatch.id, "gestart");
        }
    }

    // Speciale competitie: check op het maximum aantal beurten (instelling van de planner, standaard 20)
    if (window.isSpeciaal(state.currentMatch.discipline)) {
        // Beide spelers hebben het maximum aantal beurten gespeeld? Match eindigt!
        const maxBeurten = window.speciaalSpel(state.currentMatch.discipline).beurten;      // 0 = geen maximum
        if (maxBeurten > 0 && state.wit.turns.length >= maxBeurten && state.geel.turns.length >= maxBeurten) {
            endMatch();
            return;
        }
    }

    const isKoningMatch = state.currentMatch.cat === 'heren' || state.currentMatch.cat === 'dames';
    // ✅ NIEUW: tornooi-matchen eindigen ONMIDDELLIJK, zonder nabeurt, zodra
    // wie dan ook (wit of geel) het doel bereikt — anders dan de gewone
    // competitie, die WEL een nabeurt geeft aan speler 2 wanneer speler
    // 1/wit als eerste zijn doel bereikt.
    const isTornooiMatch = state.currentMatch.discipline === 'Tornooi' && !isKoningMatch;

    if (isKoningMatch) {
        // ✅ NIEUW: tijdens een verlenging (bij een gelijke stand) is het
        // vereiste aantal beurten 5 i.p.v. de normale 15.
        const turnsNeeded = (state.koningExtensionRound && state.koningExtensionRound > 0) ? 5 : 15;
        if (state.wit.turns.length >= turnsNeeded && state.geel.turns.length >= turnsNeeded) {
            endMatch();
            return;
        }
    } else if (isTornooiMatch) {
        const reached = p.score >= t;
        if (reached) {
            endMatch();
            return;
        }
    } else {
        const reached = p.score >= t;

        if (reached && state.firstToTarget === null) {
            state.firstToTarget = state.currentPlayer;
            if (state.currentPlayer === 1) { 
                state.isNabeurt = true;
                state.currentPlayer = 2; 
                state.isFirstPlayerInRound = false;
                state.currentInput = 0;
                
                updateCurrentScoreDisplay();
                if (typeof updateSideScoreDisplays === 'function') updateSideScoreDisplays();
                updateScoringPage();
                return;
            } else { 
                endMatch();
                return;
            }
        }



        if (state.isNabeurt) {
            endMatch();
            return;
        }
    }

    if (state.isFirstPlayerInRound) {
        state.currentPlayer = 2;
        state.isFirstPlayerInRound = false;
    } else {
        state.currentPlayer = 1;
        state.isFirstPlayerInRound = true;
        state.turnNumber++;
    }

    state.currentInput = 0;

    if (typeof backupMatchSilently === 'function') {
        backupMatchSilently({
            matchId: state.currentMatch.id, wit: state.currentMatch.wit, geel: state.currentMatch.geel,
            date: state.currentMatch.date, witScore: state.wit.score, geelScore: state.geel.score,
            witTurns: [...state.wit.turns], geelTurns: [...state.geel.turns],
            witDoel: state.wit.target, geelDoel: state.geel.target,
            witHighest: state.wit.highestSeries, geelHighest: state.geel.highestSeries,
            witBeurtNummer: state.wit.beurtNummer, geelBeurtNummer: state.geel.beurtNummer,
            currentPlayer: state.currentPlayer, isNabeurt: state.isNabeurt,
            isFirstPlayerInRound: state.isFirstPlayerInRound, turnNumber: state.turnNumber,
            firstToTarget: state.firstToTarget, completed: state.matchEnded
        });
    }

    updateCurrentScoreDisplay();
    if (typeof updateSideScoreDisplays === 'function') updateSideScoreDisplays();
    updateScoringPage();
}

window.smartUndo = function() {
    if (state.currentInput > 0) {
        // ✅ Nog een niet-bevestigd cijfer: gewoon 1 punt aftrekken
        window.changeScore(-1);
        return;
    }

    // ✅ NIEUW: geen niet-bevestigd cijfer meer — haal gewoon de laatst
    // gespeelde, bevestigde beurt van de beurtenlijst zelf af, in plaats
    // van enkel 1 enkele snapshot te gebruiken. Dit maakt MEERDERE stappen
    // terug mogelijk, zoveel als er beurten gespeeld zijn.
    if (!state.currentMatch) return;

    // Bepaal wie het laatst speelde: als isFirstPlayerInRound nu FALSE is,
    // betekent dat speler 1 net speelde (binnen dezelfde ronde). Als TRUE,
    // speelde speler 2 net (en begon een nieuwe ronde).
    const laatsteSpelerNum = state.isFirstPlayerInRound ? 2 : 1;
    const p = laatsteSpelerNum === 1 ? state.wit : state.geel;

    if (!p.turns || p.turns.length === 0) {
        toonTijdelijkeMelding('Niets meer om terug te draaien voor deze match.', '#dc2626');
        return;
    }

    // Haal de laatste beurt eraf, en trek de punten af
    const verwijderdeScore = p.turns.pop();
    p.score -= verwijderdeScore;
    p.beurtNummer = Math.max(1, p.beurtNummer - 1);
    p.highestSeries = p.turns.length > 0 ? Math.max(...p.turns) : 0;

    // Herstel wie er nu weer aan de beurt is (vóór die beurt)
    state.currentPlayer = laatsteSpelerNum;
    if (laatsteSpelerNum === 1) {
        state.isFirstPlayerInRound = true;
    } else {
        state.isFirstPlayerInRound = false;
        state.turnNumber = Math.max(1, state.turnNumber - 1);
    }
    state.currentInput = 0;
    state.matchEnded = false;

    if (typeof updateCurrentScoreDisplay === 'function') updateCurrentScoreDisplay();
    if (typeof updateSideScoreDisplays === 'function') updateSideScoreDisplays();
    if (typeof updateScoringPage === 'function') updateScoringPage();
};





window.undoLastAdd = function() {
    if (!window.lastStateBeforeAdd) return;
    
    const s = window.lastStateBeforeAdd;
    state.wit.score = s.wit.score;
    state.wit.turns = [...s.wit.turns];
    state.wit.beurtNummer = s.wit.beurtNummer;
    state.wit.highestSeries = s.wit.highestSeries;
    
    state.geel.score = s.geel.score;
    state.geel.turns = [...s.geel.turns];
    state.geel.beurtNummer = s.geel.beurtNummer;
    state.geel.highestSeries = s.geel.highestSeries;
    
    state.currentPlayer = s.currentPlayer;
    state.isFirstPlayerInRound = s.isFirstPlayerInRound;
    state.firstToTarget = s.firstToTarget;
    state.isNabeurt = s.isNabeurt;
    state.matchEnded = s.matchEnded;
    state.currentInput = s.currentInput;
    
    window.lastStateBeforeAdd = null;
    document.getElementById('matchEndedAlert').style.display = 'none';
    
    if (typeof saveStateToStorage === 'function') saveStateToStorage();
    updateCurrentScoreDisplay();
    updateScoringPage();
};

function endMatch() {
    console.log("🔥 END MATCH FUNCTIE AANGEROEPEN!");

    // ✅ NIEUW: KONING(IN)SPRIJSKAMP - check op EXACT gelijk rendement, VOORDAT
    // er iets naar de server gemeld wordt. Bij een gelijke stand starten we een
    // verse verlenging van 5 beurten (score/beurten terug op 0) i.p.v. de match
    // als 'voltooid' door te geven — dus hier meteen 'return', de rest van
    // endMatch() (server-melding, samenvatting, ...) wordt dan niet uitgevoerd.
    const isKoningTieCheck = state.currentMatch && (state.currentMatch.cat === 'heren' || state.currentMatch.cat === 'dames');
    if (isKoningTieCheck) {
        const avg1 = state.wit.turns.length > 0 ? state.wit.score / state.wit.turns.length : 0;
        const avg2 = state.geel.turns.length > 0 ? state.geel.score / state.geel.turns.length : 0;
        const tsg1 = parseFloat(String(state.wit.fixedTSG).replace(',', '.')) || 1;
        const tsg2 = parseFloat(String(state.geel.fixedTSG).replace(',', '.')) || 1;
        const rendement1 = avg1 / tsg1;
        const rendement2 = avg2 / tsg2;
        // Afronden op 5 decimalen om floating-point-ruis te vermijden bij de gelijkheidscheck
        const r1Rounded = Math.round(rendement1 * 100000);
        const r2Rounded = Math.round(rendement2 * 100000);

        if (r1Rounded === r2Rounded) {
            state.koningExtensionRound = (state.koningExtensionRound || 0) + 1;
            state.wit.score = 0; state.wit.turns = []; state.wit.beurtNummer = 1; state.wit.highestSeries = 0;
            state.geel.score = 0; state.geel.turns = []; state.geel.beurtNummer = 1; state.geel.highestSeries = 0;
            state.matchEnded = false;
            state.currentPlayer = 1;
            state.isFirstPlayerInRound = true;
            state.turnNumber = 1;
            state.currentInput = 0;
            alert(`⚖️ Gelijke stand! Verlenging ${state.koningExtensionRound}: 5 nieuwe beurten, score terug op 0.`);
            updateCurrentScoreDisplay();
            if (typeof updateSideScoreDisplays === 'function') updateSideScoreDisplays();
            updateScoringPage();
            return;
        }
    }

    state.matchEnded = true;
    state.currentMatch.completed = true;

    // ✅ NIEUW: de actieve-match-backup bijwerken met completed:true, zodat
    // een latere herstel-check (bv. na een Pi-herstart, als de sync hierna
    // toch zou falen) weet dat dit een AFGEWERKTE match is, geen nog-lopende.
    if (typeof backupMatchSilently === 'function' && state.currentMatch) {
        backupMatchSilently({
            matchId: state.currentMatch.id, wit: state.currentMatch.wit, geel: state.currentMatch.geel,
            date: state.currentMatch.date, witScore: state.wit.score, geelScore: state.geel.score,
            witTurns: [...state.wit.turns], geelTurns: [...state.geel.turns],
            witDoel: state.wit.target, geelDoel: state.geel.target,
            witHighest: state.wit.highestSeries, geelHighest: state.geel.highestSeries,
            witBeurtNummer: state.wit.beurtNummer, geelBeurtNummer: state.geel.beurtNummer,
            currentPlayer: state.currentPlayer, isNabeurt: state.isNabeurt,
            isFirstPlayerInRound: state.isFirstPlayerInRound, turnNumber: state.turnNumber,
            firstToTarget: state.firstToTarget, completed: true,
            currentInput: state.currentInput,
            // ✅ NIEUW: deze velden ontbraken hier — nodig om, bij een latere
            // herstel-poging (bv. na een onvolledige verzending), de match
            // opnieuw correct naar de server te kunnen sturen.
            discipline: state.currentMatch.discipline,
            cat: state.currentMatch.cat,
            wit_club_id: state.currentMatch.wit_club_id,
            geel_club_id: state.currentMatch.geel_club_id
        });
    }

    // ✅ FIX: de backup NIET meer hier wissen — dat gebeurt nu pas ná een
    // BEVESTIGD succesvolle server-sync (zie syncMatchToAPI()), zodat een
    // mislukte verzending de backup niet langer verloren laat gaan.

    // ✅ STUUR SIGNAAL NAAR SERVER DAT MATCH GESPEELD IS
    updateMatchStatusOnServer(state.currentMatch.id, "voltooid");
    
    state.currentMatch.witScore = state.wit.score;
    state.currentMatch.geelScore = state.geel.score;
    state.currentMatch.witTurns = [...state.wit.turns];
    state.currentMatch.geelTurns = [...state.geel.turns];
    state.currentMatch.witHighest = state.wit.highestSeries;
    state.currentMatch.geelHighest = state.geel.highestSeries;
    
    // ✅ DAMES-COMPETITIE: Winner op basis van hoogste score + puntenverdeling (3-2-1)
    if (window.isSpeciaal(state.currentMatch.discipline)) {
        if (state.wit.score > state.geel.score) {
            // Speler 1 wint
            state.currentMatch.winner = state.currentMatch.wit;
            state.currentMatch.witMatchPoints = 3;
            state.currentMatch.geelMatchPoints = 1;
        } else if (state.geel.score > state.wit.score) {
            // Speler 2 wint
            state.currentMatch.winner = state.currentMatch.geel;
            state.currentMatch.witMatchPoints = 1;
            state.currentMatch.geelMatchPoints = 3;
        } else {
            // Gelijkspel
            state.currentMatch.winner = "Gelijk";
            state.currentMatch.witMatchPoints = 2;
            state.currentMatch.geelMatchPoints = 2;
        }
    } else if (state.currentMatch.cat === 'heren' || state.currentMatch.cat === 'dames') {
        // ✅ NIEUW: KONING(IN)SPRIJSKAMP - winnaar via rendement (gespeeld
        // gemiddelde ÷ eigen TSG), niet via ruwe score. Hergebruikt dezelfde
        // formule als bij de vriendschappelijke fase-matchen.
        const avg1 = state.wit.turns.length > 0 ? state.wit.score / state.wit.turns.length : 0;
        const avg2 = state.geel.turns.length > 0 ? state.geel.score / state.geel.turns.length : 0;
        const tsg1 = parseFloat(String(state.wit.fixedTSG).replace(',', '.')) || 1;
        const tsg2 = parseFloat(String(state.geel.fixedTSG).replace(',', '.')) || 1;
        const rendement1 = avg1 / tsg1;
        const rendement2 = avg2 / tsg2;
        console.log(`👑 Koningsprijskamp - Rendement Speler 1: ${(rendement1 * 100).toFixed(1)}% (${avg1.toFixed(3)}/${tsg1})`);
        console.log(`👑 Koningsprijskamp - Rendement Speler 2: ${(rendement2 * 100).toFixed(1)}% (${avg2.toFixed(3)}/${tsg2})`);
        state.currentMatch.winner = rendement1 >= rendement2 ? state.currentMatch.wit : state.currentMatch.geel;
    } else {
        // ✅ HEREN: Oude logica (wie haalt target)
        state.currentMatch.winner = state.wit.score >= state.wit.target ? state.currentMatch.wit : state.currentMatch.geel;
    }
    
    if (typeof saveStateToStorage === 'function') saveStateToStorage();
    
    // ✅ NIEUW: Stuur de volledige match-data naar de PythonAnywhere API
    if (typeof window.syncMatchToAPI === 'function') {
        console.log("📤 Probeer match te syncen met server...");
        window.syncMatchToAPI(state.currentMatch);
    }
    
    updateScoringPage();
    updateHeaderButtons();
    
    setTimeout(() => {
        renderMatchSummary();
        showPage(6);
    }, 600);
}

function updateHeaderButtons() {
    // We beheren nu de knop onderaan in plaats van in de header
    const bottomUndoBtn = document.getElementById('bottomUndoBtn');
    if (bottomUndoBtn) {
        if (state.matchEnded) {
            bottomUndoBtn.disabled = true;
            bottomUndoBtn.textContent = '🏠 Hoofdmenu';
            bottomUndoBtn.onclick = () => window.showPage(1);
            bottomUndoBtn.style.backgroundColor = '#2ecc71'; // Groen voor hoofdmenu
        } else {
            bottomUndoBtn.disabled = !window.lastStateBeforeAdd;
            bottomUndoBtn.textContent = '↩️';
            bottomUndoBtn.onclick = () => window.undoLastAdd();
            bottomUndoBtn.style.backgroundColor = ''; // Reset naar CSS standaard
        }
    }
}

// ==========================================
// BAL SELECTIE PAGINA (Pagina 4)
// ==========================================
window.updateBallSelectionPage = function() {
    if (!state.currentMatch) return;
    
    state.selectedWhitePlayer = null;
    
    const ball1Text = document.getElementById('whiteBall1Text');
    const ball2Text = document.getElementById('whiteBall2Text');
    
    if (ball1Text) ball1Text.textContent = state.currentMatch.eerste;
    if (ball2Text) ball2Text.textContent = state.currentMatch.tweede;
    
    document.querySelectorAll('.ball-option').forEach(el => el.classList.remove('selected'));
    document.querySelectorAll('.ball-circle').forEach(el => el.classList.remove('yellow', 'selected'));
    
    const startBtn = document.getElementById('startMatchBtn');
    if (startBtn) {
        startBtn.disabled = true;
        startBtn.classList.add('disabled-btn');
    }
};

window.selectWhitePlayer = function(playerNum) {
    state.selectedWhitePlayer = playerNum;
    
    // ✅ FIX: Verwijder 'selected' van alle ballen
    document.querySelectorAll('.ball-option').forEach(el => el.classList.remove('selected'));
    
    // ✅ FIX: Gebruik de playerNum parameter, niet event.currentTarget
    const ball1 = document.getElementById('whiteBall1');
    const ball2 = document.getElementById('whiteBall2');
    
    // Reset beide ballen
    ball1.classList.remove('selected', 'yellow');
    ball2.classList.remove('selected', 'yellow');
    
    // Voeg 'selected' toe aan de juiste bal
    if (playerNum === 1) {
        ball1.classList.add('selected');
        ball2.classList.add('yellow');
    } else {
        ball2.classList.add('selected');
        ball1.classList.add('yellow');
    }

    
    // Activeer start knop
    const startBtn = document.getElementById('startMatchBtn');
    if (startBtn) {
        startBtn.disabled = false;
        startBtn.classList.remove('disabled-btn');
    }
};

// ==========================================
// MATCH STARTEN (na bal-selectie) - ✅ FIXED!
// ==========================================
window.startMatch = function() {
    if (!state.selectedWhitePlayer) {
        return alert("Selecteer eerst wie met de witte bal speelt!");
    }

    // De planner gaf de spelers in zijn eigen volgorde door: eerste / tweede. Wit is degene met de witte bal.
    // Hier (en enkel hier) wordt dat omgezet naar wit / geel; vanaf nu werkt de hele app met wit en geel.
    const eerste_club_id = state.currentMatch.eerste_club_id;
    const tweede_club_id = state.currentMatch.tweede_club_id;
    const witIsTweede = (state.selectedWhitePlayer === 2);
    const witKant = witIsTweede
        ? { naam: state.currentMatch.tweede, club_id: state.currentMatch.tweede_club_id, doel: state.currentMatch.tweedeDoel }
        : { naam: state.currentMatch.eerste, club_id: state.currentMatch.eerste_club_id, doel: state.currentMatch.eersteDoel };
    const geelKant = witIsTweede
        ? { naam: state.currentMatch.eerste, club_id: state.currentMatch.eerste_club_id, doel: state.currentMatch.eersteDoel }
        : { naam: state.currentMatch.tweede, club_id: state.currentMatch.tweede_club_id, doel: state.currentMatch.tweedeDoel };

    // ✅ FIX: zoeken op naam is onveilig — bij tornooien bestaat dezelfde speler
    // twee keer in state.players (zijn gewone competitie-rij(en) ÉN zijn
    // synthetische tornooi-rij), allemaal met exact dezelfde naam. .find() pakte
    // dan de EERSTE match (vaak de competitie-TSG), niet de juiste tornooi-TSG.
    // Zoek daarom op club_id, die is altijd uniek.
    const tsgEerste = state.players.find(p => String(p.id) === String(eerste_club_id))?.tsg || '−';
    const tsgTweede = state.players.find(p => String(p.id) === String(tweede_club_id))?.tsg || '−';

    state.wit = {
        score: 0, turns: [], target: 0, beurtNummer: 1,
        highestSeries: 0, isWhite: false, fixedTSG: '−'
    };
    state.geel = {
        score: 0, turns: [], target: 0, beurtNummer: 1,
        highestSeries: 0, isWhite: false, fixedTSG: '−'
    };

    state.firstToTarget = null;
    state.isNabeurt = false;
    state.currentInput = 0;
    state.matchEnded = false;

    state.currentMatch.wit = witKant.naam;
    state.currentMatch.geel = geelKant.naam;
    state.currentMatch.wit_club_id = witKant.club_id;
    state.currentMatch.geel_club_id = geelKant.club_id;
    state.currentMatch.witDoel = witKant.doel;
    state.currentMatch.geelDoel = geelKant.doel;
    state.currentMatch.whitePlayer = witIsTweede ? 2 : 1;   // welke van de twee (in de volgorde van de planner) wit kreeg

    state.wit.isWhite = true;
    state.wit.target = witKant.doel;
    state.wit.fixedTSG = witIsTweede ? tsgTweede : tsgEerste;

    state.geel.isWhite = false;
    state.geel.target = geelKant.doel;
    state.geel.fixedTSG = witIsTweede ? tsgEerste : tsgTweede;

    state.currentPlayer = 1;
    state.turnNumber = 1;
    state.isFirstPlayerInRound = true;
    state.pendingEnd = false;
    window.lastStateBeforeAdd = null;

    const alertEl = document.getElementById('matchEndedAlert');
    if (alertEl) alertEl.style.display = 'none';

    document.getElementById('witCurrentVal').textContent = '0';
    document.getElementById('geelCurrentVal').textContent = '0';
    document.getElementById('witTotalVal').textContent = '0';
    document.getElementById('geelTotalVal').textContent = '0';

    ['witCurrentCell', 'geelCurrentCell', 'witNeededCell', 'geelNeededCell'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('active-player', 'turn-hidden', 'dimmed');
    });

    enableScoreButtons();

    if (typeof saveStateToStorage === 'function') saveStateToStorage();
    showPage(5);
    updateScoringPage();
};


function enableScoreButtons() {
    document.querySelectorAll('.score-btn').forEach(btn => {
        btn.disabled = false;
        btn.style.opacity = '1';
        btn.style.cursor = 'pointer';
    });
}



 
// ==========================================
// ✅ HELPER: Highlight match (KOPPEL AAN WINDOW ZODAT HIJ ALTIJD GEVONDEN WORDT)
// ==========================================
window.highlightMatch = function(cards) {
    if (!cards || cards.length === 0) return;
    
    if (typeof window.matchListFocusIndex !== 'number') {
        window.matchListFocusIndex = 0;
    }
    
    cards.forEach(c => c.classList.remove('focused'));
    
    // Voeg 'focused' toe aan de huidige kaart en scroll ernaartoe
    if (cards[window.matchListFocusIndex]) {
        cards[window.matchListFocusIndex].classList.add('focused');
        cards[window.matchListFocusIndex].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
};
 
// ==========================================
// PRESENTER CONTROLS (fixed + opgeruimd)
// ==========================================
 
// 🔧 Kleine helper: koppelt een "index" aan een bestaande window-variabele
// (bv. window.modalFocusIndex), zodat andere delen van de code die er
// nog direct naar verwijzen gewoon blijven werken.
function windowIndexRef(propName) {
    return {
        get value() { return window[propName]; },
        set value(v) { window[propName] = v; }
    };
}
 
// 🔧 Generieke "door een lijst navigeren met PageUp/PageDown/Tab"-logica.
// Dit is het recept dat voorheen 4x apart was uitgeschreven voor:
// de modal, de pageFriendly-pagina, page13 (witte bal) en page2/page11.
//
// items:     array van DOM-elementen om doorheen te navigeren
// indexRef:  object met .value (huidige positie), bv. via windowIndexRef()
// options.highlight(items, idx): hoe je het geselecteerde item laat zien
// options.onTab(items, idx):     wat er gebeurt bij Tab (standaard: .click())
//
// Returnt true als de toets is afgehandeld, anders false.
function navigateFocusableList(event, items, indexRef, options = {}) {
    if (!items || items.length === 0) return false;
    const { highlight, onTab, wrap = true } = options;
 
    if (indexRef.value === undefined || indexRef.value === -1) {
        indexRef.value = 0;
    }
 
    if (event.key === 'PageUp') {
        event.preventDefault();
        if (typeof hideCursor === 'function') hideCursor();
        indexRef.value = wrap
            ? (indexRef.value - 1 + items.length) % items.length
            : Math.max(indexRef.value - 1, 0);
        if (highlight) highlight(items, indexRef.value);
        return true;
    }
 
    if (event.key === 'PageDown') {
        event.preventDefault();
        if (typeof hideCursor === 'function') hideCursor();
        indexRef.value = wrap
            ? (indexRef.value + 1) % items.length
            : Math.min(indexRef.value + 1, items.length - 1);
        if (highlight) highlight(items, indexRef.value);
        return true;
    }
 
    if (event.key === 'Tab') {
        event.preventDefault();
        if (onTab) {
            onTab(items, indexRef.value);
        } else if (items[indexRef.value]) {
            items[indexRef.value].click();
        }
        return true;
    }
 
    return false;
}
 
function initPresenterControls() {
    let pageUpStartTime = null;
    let lastScoreTime = 0;
    const COOLDOWN = 1000;
    let lastTabTime = 0;
    // ✅ NIEUW: voor pagina 20 (Competitie) — lang PageUp indrukken = terug naar hoofdmenu
    let compPageUpStartTime = null;
    // ✅ NIEUW: aparte cooldown voor het vriendschappelijke scorebord (pagina 14 / 14-3player),
    // zodat 2x snel na elkaar op de afstandsbediening drukken niet 2x een punt bijschrijft.
    let friendlyLastScoreTime = 0;
    const FRIENDLY_COOLDOWN = 1000;
    window.matchListFocusIndex = 0;
 
document.addEventListener('keydown', function(event) {
        const activePage = document.querySelector('.page.active');
        if (!activePage) return;

        // ✅ NIEUW: universele detectie van "verkeerde modus" bij de presenter —
        // ArrowUp/ArrowDown/ArrowLeft/ArrowRight komen NERGENS meer normaal voor
        // (we vervingen overal PageUp/PageDown als enige geldige signalen),
        // dus als ze toch verschijnen, staat de presenter gegarandeerd in de
        // verkeerde modus. Niet tonen als de focus op een invulveld staat.
        const isInputFocused = ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);
        const isArrowKey = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key);
        const popupZichtbaar = document.getElementById('verkeerdeModusPopup')?.style.display === 'flex';

        // ✅ De pop-up sluit ENKEL bij een correct PageUp/PageDown-signaal —
        // dat bevestigt meteen dat de presenter effectief in de juiste modus
        // staat. Een Arrow-toets (nog steeds verkeerde modus) toont de pop-up
        // gewoon opnieuw, in plaats van ze te sluiten.
        if (popupZichtbaar && (event.key === 'PageUp' || event.key === 'PageDown')) {
            event.preventDefault();
            document.getElementById('verkeerdeModusPopup').style.display = 'none';
            return;
        }

        if (!isInputFocused && isArrowKey) {
            event.preventDefault();
            toonVerkeerdeModusPopup();
            return;
        }

        // ✅ VEILIGHEIDSFIX: enkel op pagina 5 (scoringsscherm) blokkeren we
        // Escape/F5 — daar mag een lange druk NOOIT een browserherlaad
        // veroorzaken (verlies van match-voortgang). Op andere pagina's
        // (bv. pagina 6/20) is dit signaal net bewust gebruikt om "lang
        // indrukken = naar hoofdmenu" te laten werken, dus daar niet blokkeren.
        // ✅ NIEUW: volumeknop-omhoog ("m") wisselt tussen de 2 scoreborden,
        // altijd, ongeacht of er al gescoord is — een betrouwbaar, enkel
        // signaal, in tegenstelling tot F5/Escape (die willekeurig alterneren).
        if ((activePage.id === 'page5' || activePage.id === 'page50') && (event.key === 'm' || event.key === 'M' || event.code === 'KeyM')) {
            event.preventDefault();
            if (activePage.id === 'page5') {
                if (typeof window.showPage === 'function') window.showPage(50);
                if (typeof window.updateAltScoreboard === 'function') window.updateAltScoreboard();
            } else {
                if (typeof window.showPage === 'function') window.showPage(5);
            }
            return;
        }

        if ((activePage.id === 'page5' || activePage.id === 'page50') && (event.key === 'F5' || event.key === 'Escape')) {
            event.preventDefault();
            // ✅ NIEUW: dit is het signaal dat de presenter stuurt bij een
            // LANGE druk op "omhoog" — gebruiken we nu om de match te
            // annuleren/verlaten, maar ENKEL als er nog geen enkel punt
            // ingegeven is (zelfde veiligheidsvoorwaarde als voorheen).
            if (state.currentMatch && !state.matchEnded) {
                const witT = state.wit.turns?.length || 0;
                const geelT = state.geel.turns?.length || 0;
                // ✅ FIX: ook checken of er al een niet-bevestigd cijfer
                // staat (state.currentInput) — zodra er al iets ingetikt is,
                // mag annuleren niet meer, ook al is er nog geen bevestigde
                // beurt.
                if (witT === 0 && geelT === 0 && state.currentInput === 0) {
                    if (typeof window.showPage === 'function') window.showPage(1);
                } else {
                    // ✅ NIEUW: zodra er al gescoord is, speelt F5/Escape (het
                    // signaal van de presenter bij een lange druk op omhoog)
                    // het zwijntje-geluid af — een leuk entertainment-geluidje
                    // dat de scheids handmatig kan triggeren bij een
                    // onbedoelde speler-fout.
                    if (!geluidGemute) {
                        const zwijnGeluid = new Audio('js/zwijn.wav');
                        zwijnGeluid.play();
                    }
                }
            }
        }
 

       // ✅ NIEUW: zwijntje-geluid bij volumeknop, werkt op elke pagina
       if (event.keyCode === 174) {
           const zwijnGeluid = new Audio('js/zwijn.wav');
           zwijnGeluid.play();
       }
 
        // ✅ PAGINA 1: Navigeer door knoppen en datum met PageUp/PageDown
        if (activePage.id === 'page1') {
            const dateInput = document.getElementById('dateSelect');
            const buttons = Array.from(document.querySelectorAll('#page1 .next-btn, #page1 .friendly-btn'));
            const focusables = [dateInput, ...buttons].filter(el => el);
 
            const currentIndex = focusables.indexOf(document.activeElement);
            const isDateFocused = document.activeElement === dateInput;
 
            // 🎯 Wanneer datum focus heeft: PageUp/PageDown wijzigt datum, Tab gaat naar knoppen
            if (isDateFocused) {
                if (event.key === 'PageUp') {
                    event.preventDefault();
                    if (dateInput && dateInput.value) {
                        const d = new Date(dateInput.value);
                        d.setDate(d.getDate() + 1);
                        dateInput.value = d.toISOString().split('T')[0];
                        state.selectedDate = dateInput.value;
                    }
                    return;
                }
                if (event.key === 'PageDown') {
                    event.preventDefault();
                    if (dateInput && dateInput.value) {
                        const d = new Date(dateInput.value);
                        d.setDate(d.getDate() - 1);
                        dateInput.value = d.toISOString().split('T')[0];
                        state.selectedDate = dateInput.value;
                    }
                    return;
                }
                if (event.key === 'Tab') {
                    event.preventDefault();
                    if (buttons.length > 0) {
                        buttons[0].focus();
                    }
                    return;
                }
                return;
            }
 
            // 🎯 Als GEEN element focus heeft (BODY), focus op eerste knop
            if (currentIndex === -1) {
                if (event.key === 'PageDown') {
                    event.preventDefault();
                    if (buttons.length > 0) buttons[0].focus();
                    return;
                }
                if (event.key === 'PageUp') {
                    event.preventDefault();
                    if (dateInput) dateInput.focus();
                    return;
                }
                return;
            }
 
            // 🎯 Navigeer tussen elementen
            if (event.key === 'PageDown') {
                event.preventDefault();
                const nextIndex = (currentIndex + 1) % focusables.length;
                focusables[nextIndex].focus();
                return;
            }
 
            if (event.key === 'PageUp') {
                event.preventDefault();
                const prevIndex = (currentIndex - 1 + focusables.length) % focusables.length;
                focusables[prevIndex].focus();
                return;
            }
 
            // 🎯 Tab: Activeer knop
            if (event.key === 'Tab') {
                event.preventDefault();
                if (buttons.includes(document.activeElement)) {
                    document.activeElement.click();
                }
                return;
            }
            return;
        }
 
 
        // ✅ PAGINA FRIENDLYQR: QR-pagina bij starten vriendschappelijke match
        // (2 knoppen: "Handmatig instellen" en "Terug naar hoofdmenu")
        if (activePage.id === 'pageFriendlyQR') {
            const buttons = Array.from(document.querySelectorAll('#pageFriendlyQR button'));
 
            if (buttons.length === 0) return;
 
            buttons.forEach(el => el.classList.remove('focused'));
 
            navigateFocusableList(event, buttons, windowIndexRef('friendlyQRFocusIndex'), {
                highlight: (items, idx) => items[idx].classList.add('focused')
            });
            return;
        }
 
 
        // ✅ MODAL OPEN: Navigeer door spelerslijst
        const modal = document.querySelector('.modal-overlay:not(.hidden)');
        if (modal) {
            // Bouw lijst van belangrijke elementen (mode knoppen + spelers + actie knoppen)
            const modeButtons = Array.from(modal.querySelectorAll('#btnModeClub, #btnModeGuest'));
            const players = Array.from(modal.querySelectorAll('.player-list-item'));
            const actionButtons = Array.from(modal.querySelectorAll('.modal-actions .modal-btn'));
            const focusables = [...modeButtons, ...players, ...actionButtons];
 
            if (focusables.length === 0) return;
 
            focusables.forEach(el => el.classList.remove('focused'));
 
            navigateFocusableList(event, focusables, windowIndexRef('modalFocusIndex'), {
                highlight: (items, idx) => {
                    items[idx].classList.add('focused');
                    // Scroll naar zichtbare positie als het een speler is
                    if (items[idx].classList.contains('player-list-item')) {
                        items[idx].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                    }
                }
            });
            return;
        }
 
 
        // ✅ PAGINA FRIENDLY: Navigeer door alle elementen met visuele highlight
        if (activePage.id === 'pageFriendly') {
            // Bouw lijst van alle focusbare elementen in volgorde
            const focusables = Array.from(document.querySelectorAll(
                '#pageFriendly .back-btn, ' +
                '#friendlyResetBtn, ' +
                '#pageFriendly .config-card:not(.dimmed), ' +
                '#btnStartFriendlyMatch'
            )).filter(el => {
                // Filter uit elementen die verborgen zijn of disabled
                return el.offsetParent !== null && !el.disabled;
            });
 
            if (focusables.length === 0) return;
 
            focusables.forEach(el => el.classList.remove('focused'));
 
            navigateFocusableList(event, focusables, windowIndexRef('friendlyFocusIndex'), {
                highlight: (items, idx) => items[idx].classList.add('focused')
            });
            return;
        }
 
        // ✅ PAGINA 13: Witte bal selectie (Vriendschappelijk)
        if (activePage.id === 'page13') {
            const ballOptions = Array.from(document.querySelectorAll('#page13 .ball-option'));
 
            if (ballOptions.length === 0) return;
 
            ballOptions.forEach(el => el.classList.remove('focused'));

            navigateFocusableList(event, ballOptions, windowIndexRef('ballFocusIndex'), {
                highlight: (items, idx) => {
                    items[idx].classList.add('focused');
                    // ✅ NIEUW: simuleer een klik zodat de wit/geel-kleuren live meebewegen
                    // tijdens het navigeren met de afstandsbediening, net als bij een muisklik.
                    items[idx].click();
                },
                onTab: (items, idx) => {
                    // Klik op de geselecteerde optie
                    items[idx].click();
                    // ✅ Start automatisch de match na selectie
                    setTimeout(() => {
                        if (typeof window.startFriendlyMatchFromBallSelection === 'function') {
                            window.startFriendlyMatchFromBallSelection();
                        }
                    }, 300);
                }
            });
            return;
        }
 
 
        // ✅ PAGINA 11: Door matchen navigeren + selecteren
        // ✅ PAGINA 11: Door matchen navigeren + selecteren, MET de "Terug naar
        // Hoofdmenu"-knop vooraan in de navigatielijst, bereikbaar via PageUp vanaf
        // de eerste match, of via PageDown (wrap) voorbij de laatste match.
        if (activePage.id === 'page11') {
            const cards = Array.from(document.querySelectorAll('#matchList .match-card'));
            const backBtn = document.querySelector(`#${activePage.id} .back-btn`);
            // ✅ FIX: kaarten EERST, "Terug" LAATST — dit moet overeenkomen met de
            // index-0-reset die matches.js doet bij het laden van de lijst
            // (window.matchListFocusIndex = 0, wat toen "eerste kaart" betekende).
            // Dankzij wrap:true blijft "Terug" alsnog bereikbaar via PageUp vanaf de
            // eerste kaart (wrapt naar het einde), zonder de aanvangspositie te breken.
            const focusables = backBtn ? [...cards, backBtn] : cards;
        
            if (focusables.length > 0) {
                window.matchListFocusIndex = Math.max(0, Math.min(window.matchListFocusIndex, focusables.length - 1));
                navigateFocusableList(event, focusables, windowIndexRef('matchListFocusIndex'), {
                    highlight: (items, idx) => {
                        cards.forEach(c => c.classList.remove('focused'));
                        if (backBtn) backBtn.style.outline = 'none';
                        const matchListEl = document.getElementById('matchList');
                        // ✅ FIX: kaarten staan nu EERST in focusables, "Terug"
                        // LAATST — dit stemt overeen met hoe matchListFocusIndex=0
                        // elders (highlightMatch, bij het laden) al "eerste kaart"
                        // betekende. Voorheen stond backBtn vooraan, waardoor
                        // index 0 "Terug" betekende i.p.v. de eerste match —
                        // spelers dachten op de eerste match te staan, maar
                        // Tab stuurde hen onverwacht naar het hoofdmenu.
                        if (idx === cards.length) {
                            if (backBtn) backBtn.style.outline = '3px solid #00d2d3';
                            if (matchListEl) matchListEl.style.opacity = '0.3';
                            // ✅ NIEUW: expliciet naar de "Terug"-knop scrollen,
                            // aangezien die zich boven de matchenlijst bevindt en
                            // anders niet automatisch in beeld komt na het
                            // scrollen door een lange lijst matchen.
                            if (backBtn) backBtn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                        } else {
                            cards[idx].classList.add('focused');
                            cards[idx].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                            if (matchListEl) matchListEl.style.opacity = '1';
                        }
                    },
                    wrap: true
                });
            }
            return;
        }
 
        // ✅ PAGINA 15-3PLAYER-SUMMARY: Samenvatting na 3-speler vriendschappelijke match
        // Er is hier maar 1 knop ("Terug naar Hoofdmenu"), dus enkel Tab is nodig.
        if (activePage.id === 'page15-3player-summary') {
            if (event.key === 'Tab') {
                event.preventDefault();
                const backBtn = document.querySelector('#page15-3player-summary .summary3p-back-btn');
                if (backBtn) backBtn.click();
            }
            return;
        }
 
        // ✅ PAGINA 14 / PAGINA 14-3PLAYER: VRIENDSCHAPPELIJKE SCORING (2, 3 of 4 spelers)
        // FIX: stond voorheen (deels dood) in de keyup-listener, waardoor preventDefault()
        // te laat kwam en de browser Tab/PageUp al zijn eigen standaardgedrag had uitgevoerd
        // (focus verspringen / scrollen) vóórdat onze eigen actie liep. Nu net als alle
        // andere pagina's afgehandeld op keydown.
        // FIX: pagina 14-3player gebruikt een ANDERE score-engine dan pagina 14 (2/4 spelers):
        // window.change3PlayerScore / window.end3PlayerTurn / window.undo3PlayerAction i.p.v.
        // window.friendlyChangeScore / window.friendlyMiss / window.friendlyUndo. Voorheen werden
        // bij 3 spelers altijd de verkeerde (friendly*) functies aangeroepen, die niets deden
        // omdat ze op een andere state-structuur werken (state3p i.p.v. turnState) — vandaar dat
        // de afstandsbediening met 3 spelers niet werkte.
        if (activePage.id === 'page14' || activePage.id === 'page14-3player') {
            const isThreePlayer = activePage.id === 'page14-3player';
 
            if (event.key === 'PageUp') {
                event.preventDefault();
                // ✅ NIEUW: cooldown zodat 2x snel na elkaar drukken niet 2x scoort
                const now = Date.now();
                if (now - friendlyLastScoreTime < FRIENDLY_COOLDOWN) return;
                friendlyLastScoreTime = now;
 
                if (isThreePlayer) {
                    if (typeof window.change3PlayerScore === 'function') window.change3PlayerScore(1);
                } else if (typeof window.friendlyChangeScore === 'function') {
                    window.friendlyChangeScore(1);
                }
                return;
            }
            if (event.key === 'PageDown') {
                event.preventDefault();
                // ✅ NIEUW: cooldown zodat 2x snel na elkaar drukken niet 2x scoort
                const now = Date.now();
                if (now - friendlyLastScoreTime < FRIENDLY_COOLDOWN) return;
                friendlyLastScoreTime = now;
 
                if (isThreePlayer) {
                    if (typeof window.change3PlayerScore === 'function') window.change3PlayerScore(-1);
                } else if (typeof window.friendlyChangeScore === 'function') {
                    window.friendlyChangeScore(-1);
                }
                return;
            }
            if (event.key === 'Tab') {
                event.preventDefault();
                if (isThreePlayer) {
                    if (typeof window.end3PlayerTurn === 'function') window.end3PlayerTurn();
                } else if (typeof window.friendlyMiss === 'function') {
                    window.friendlyMiss();
                }
                return;
            }
            if (event.key === 'b' || event.key === 'B' || event.code === 'KeyB') {
                event.preventDefault();
                if (isThreePlayer) {
                    if (typeof window.undo3PlayerAction === 'function') window.undo3PlayerAction();
                } else if (typeof window.friendlyUndo === 'function') {
                    window.friendlyUndo();
                }
                return;
            }
            return;
        }
        // ✅ PAGINA 20: Competitie — doorbladeren door alle discipline+categorie
        // combinaties i.p.v. dropdowns. PageDown = direct volgende. PageUp start
        // enkel de timer (de echte actie gebeurt in keyup, zie onderaan: kort = vorige,
        // lang ingedrukt houden = terug naar hoofdmenu).
        if (activePage.id === 'page20') {
            // ✅ NIEUW: de presenter stuurt bij een LANGE druk op omhoog soms
            // F5, soms Escape (alterneert willekeurig) — beide moeten hier
            // rechtstreeks naar het hoofdmenu leiden.
            if (event.key === 'F5' || event.key === 'Escape') {
                event.preventDefault();
                if (typeof window.showPage === 'function') window.showPage(1);
                return;
            }
            if (event.key === 'PageUp') {
                event.preventDefault();
                compPageUpStartTime = Date.now();
                return;
            }
            if (event.key === 'PageDown') {
                event.preventDefault();
                if (typeof window.goToCompCombo === 'function' && window.compComboList && window.compComboList.length > 0) {
                    window.goToCompCombo(window.compComboIndex + 1);
                }
                return;
            }
            if (event.key === 'Tab') {
                event.preventDefault();
                if (typeof window.toggleCompView === 'function') window.toggleCompView();
                return;
            }
            return;
        }


 
        // ✅ PAGINA 4: Witte bal kiezen + match starten
        // ✅ NIEUW: volledige navigatie i.p.v. directe PageUp/PageDown-acties.
        // Tab is context-afhankelijk: start de match als een bal-optie
        // gemarkeerd is, klikt anders gewoon de gemarkeerde knop (Terug/
        // Hoofdmenu) — voorkomt dat je per ongeluk de match start terwijl
        // "Terug" gemarkeerd staat.
        if (activePage.id === 'page4') {
            // Lang pijltje-omhoog op de presenter = F5 of Escape: terug naar het
            // hoofdmenu (en de browser-eigen F5-herlaad blokkeren).
            if (event.key === 'F5' || event.key === 'Escape') {
                event.preventDefault();
                if (typeof window.showPage === 'function') window.showPage(1);
                return;
            }

            const ballOptions = Array.from(document.querySelectorAll('#page4 .ball-option'));
            const backBtn = document.querySelector('#page4 .back-btn');
            const homeBtn = document.querySelector('#page4 .home-btn');
            const focusables = [...ballOptions, backBtn, homeBtn].filter(el => el);

            if (focusables.length === 0) return;

            if (event.key === 'Tab') {
                event.preventDefault();
                const huidigeIdx = window.page4FocusIndex || 0;
                const gemarkeerd = focusables[huidigeIdx];
                if (gemarkeerd === backBtn) {
                    backBtn.click();
                } else if (gemarkeerd === homeBtn) {
                    homeBtn.click();
                } else {
                    if (typeof window.startMatch === 'function' && state.selectedWhitePlayer) window.startMatch();
                }
                return;
            }

            // Alleen de 2 ballen zijn nog te kiezen: elke pijltjesdruk wisselt
            // de speler met de witte bal (1e druk = speler 1).
            if (event.key === 'PageUp' || event.key === 'PageDown') {
                event.preventDefault();
                const volgende = state.selectedWhitePlayer === 1 ? 2 : 1;
                window.page4FocusIndex = volgende - 1;
                focusables.forEach(el => el.classList.remove('focused'));
                focusables[volgende - 1].classList.add('focused');
                if (typeof window.selectWhitePlayer === 'function') window.selectWhitePlayer(volgende);
            }
            return;
        }
 
 
        // ✅ PAGINA 6: Match Overzicht — simpelweg elke presenter-knop = naar Hoofdmenu
        if (activePage.id === 'page6') {
            if (event.key === 'Tab' || event.key === 'PageUp' || event.key === 'PageDown') {
                event.preventDefault();
                const homeBtn = document.querySelector('#page6 .home-btn');
                if (homeBtn) homeBtn.click();
            }
            return;
        }

        // ✅ PAGINA 5: SCORING
        // FIX: `now` was nergens gedefinieerd — toegevoegd als Date.now()
        if (activePage.id === 'page5' || activePage.id === 'page50') {
            if (!state.currentMatch || state.matchEnded) return;

            const now = Date.now();

            // ✅ NIEUW: lange druk op Tab (via de presenter) stuurt "Alt" —
            // gebruiken we om te wisselen tussen de 2 scoreborden.
            if (event.key === 'Alt') {
                event.preventDefault();
                if (activePage.id === 'page5') {
                    if (typeof window.showPage === 'function') window.showPage(50);
                    if (typeof window.updateAltScoreboard === 'function') window.updateAltScoreboard();
                } else {
                    if (typeof window.showPage === 'function') window.showPage(5);
                }
                return;
            }

            if (event.key === 'PageUp') {
                event.preventDefault();
                pageUpStartTime = Date.now();
                return;
            }
            if (event.key === 'PageDown') {
                event.preventDefault();
                if (now - lastScoreTime >= COOLDOWN) {
                    if (typeof window.changeScore === 'function') window.changeScore(-1);
                    lastScoreTime = now;
                }
                return;
            }
            if (event.key === 'b' || event.key === 'B' || event.code === 'KeyB') {
                event.preventDefault();
                if (typeof window.smartUndo === 'function') window.smartUndo();
                lastScoreTime = now;
                return;
            }
            if (event.key === 'Tab') {
                event.preventDefault();
                if (now - lastTabTime < 500) return;
                lastTabTime = now;
                if (typeof window.addScore === 'function') window.addScore();
            }
            return;
        }
    });
 
 
    // 🔼 KEYUP: enkel nog nodig voor pagina 5 (beslissen bij loslaten van PageUp:
    // kort indrukken = score+1, lang ingedrukt houden = terug naar hoofdmenu).
    // Pagina 14 / 14-3player zijn verplaatst naar keydown (zie hierboven).
    document.addEventListener('keyup', function(event) {
        const activePage = document.querySelector('.page.active');
        if (!activePage) return;
 
        // ✅ PAGINA 20: kort PageUp = vorige combinatie, lang ingedrukt (≥2s) = terug naar hoofdmenu
        if (activePage.id === 'page20') {
            if (event.key === 'PageUp') {
                event.preventDefault();
                if (compPageUpStartTime === null) return;
                const holdDuration = Date.now() - compPageUpStartTime;
                compPageUpStartTime = null;

                if (holdDuration >= 2000) {
                    if (typeof window.showPage === 'function') window.showPage(1);
                } else if (typeof window.goToCompCombo === 'function' && window.compComboList && window.compComboList.length > 0) {
                    window.goToCompCombo(window.compComboIndex - 1);
                }
            }
            return;
        }

        // ✅ PAGINA 5: hold-to-go-back logica bij loslaten van PageUp
        if (activePage.id === 'page5' || activePage.id === 'page50') {
            if (event.key === 'PageUp') {
                event.preventDefault();
                if (pageUpStartTime === null) return;
 
                const holdDuration = Date.now() - pageUpStartTime;
                pageUpStartTime = null;
 
                if (holdDuration >= 2000) {
                    const witT = state.wit.turns?.length || 0;
                    const geelT = state.geel.turns?.length || 0;
                    if (witT === 0 && geelT === 0) {
                        if (typeof window.showPage === 'function') window.showPage(1);
                    }
                } else {
                    if (Date.now() - lastScoreTime >= COOLDOWN) {
                        if (typeof window.changeScore === 'function') window.changeScore(1);
                        lastScoreTime = Date.now();
                    }
                }
            }
            return;
        }
    });
}
// ==========================================
// MATCH SAMENVATTING RENDEREN (Pagina 6)
// ==========================================
// ==========================================
// MATCH SAMENVATTING RENDEREN (Pagina 6)
// ==========================================
function renderMatchSummary() {
    if (!state.currentMatch) return;

    const calcAvg = (score, turns) => (!turns || turns === 0) ? "0,00" : (score / turns).toFixed(2).replace('.', ',');
    
    // ✅ FIX: niet opnieuw op NAAM zoeken (onveilig — dezelfde speler kan
    // meerdere rijen hebben, bv. Vrijspel/Bandstoten/Driebanden, allemaal met
    // dezelfde naam maar een andere TSG). state.wit/geel.fixedTSG is
    // tijdens het starten van de match al correct, per club_id, toegewezen —
    // gebruik die rechtstreeks, geen nieuwe opzoeking nodig.
    const getTSG = (playerNum) => {
        const p = playerNum === 1 ? state.wit : state.geel;
        return p && p.fixedTSG ? p.fixedTSG : '−';
    };

    const renderTurnsHorizontal = (turns) => {
        if (!turns || turns.length === 0) {
            return '<div style="color: #7f8c8d; text-align: center; padding: 10px;">Geen beurten gespeeld</div>';
        }
        
        const highest = Math.max(...turns);
        let html = '<div class="summary-turns-list">';
        
        turns.forEach((score, index) => {
            let classes = 'summary-turn';
            let displayScore = score;
            
            if (score === highest && highest > 0) {
                classes += ' highest';
            } else if (score === 0) {
                classes += ' zero';
                displayScore = '-';
            }
            
            html += `
                <div class="${classes}">
                    <div class="summary-turn-number">B${index + 1}</div>
                    <div class="summary-turn-score">${displayScore}</div>
                </div>
            `;
        });
        
        return html + '</div>';
    };

    const witNaam = state.currentMatch.wit;
    const witScore = state.wit.score;
    const witTurns = state.wit.turns.length;
    const witHighest = state.wit.highestSeries;
    const witAvg = calcAvg(witScore, witTurns);
    const geenDoel = window.isSpeciaal(state.currentMatch.discipline) && state.wit.target >= window.GEEN_DOEL;      // een competitie zonder doel toont een streepje
    const witDoel = geenDoel ? '–' : state.wit.target;
    const witTSG = getTSG(1);

    const geelNaam = state.currentMatch.geel;
    const geelScore = state.geel.score;
    const geelTurns = state.geel.turns.length;
    const geelHighest = state.geel.highestSeries;
    const geelAvg = calcAvg(geelScore, geelTurns);
    const geelDoel = geenDoel ? '–' : state.geel.target;
    const geelTSG = getTSG(2);

    // ✅ NIEUW: Check of dit een vriendschappelijke match is
    const isFriendly = state.currentMatch.cat === 'Vriendschappelijk';
    
    // ✅ NIEUW: Bepaal winnaar alleen bij vriendschappelijke matches
    let witWint = false;
    let geelWint = false;
    let witNaamTekst = `${witNaam} ⚪`;
    let geelNaamTekst = `${geelNaam} 🟡`;
    let witCardStyle = '';
    let geelCardStyle = '';
    
    if (isFriendly && state.currentMatch.winner) {
        const winner = state.currentMatch.winner;
        witWint = (witNaam === winner);
        geelWint = (geelNaam === winner);
        
        // Maak een duidelijke winnaars-badge
        const winnerBadge = '<span style="display:inline-block; margin-left:10px; padding:4px 12px; background:#2ecc71; color:white; border-radius:20px; font-size:0.9rem; font-weight:900; box-shadow: 0 2px 8px rgba(46, 204, 113, 0.4);">🏆 WINNAAR</span>';
        
        if (witWint) witNaamTekst += ` ${winnerBadge}`;
        if (geelWint) geelNaamTekst += ` ${winnerBadge}`;
        
        // Groene rand voor de winnaarskaart
        if (witWint) witCardStyle = 'style="border: 3px solid #2ecc71; box-shadow: 0 0 20px rgba(46, 204, 113, 0.3);"';
        if (geelWint) geelCardStyle = 'style="border: 3px solid #2ecc71; box-shadow: 0 0 20px rgba(46, 204, 113, 0.3);"';
    }

    // Klassementspunten van deze match (enkel competitiematchen): de PLANNER rekent ze uit en stuurt ze terug op het moment dat de
    // uitslag aankomt (zie syncMatchToAPI); de app rekent zelf niets uit. Tot dan staat er een stipje.
    const toonKlassementspunten = !isFriendly && state.currentMatch.discipline !== 'Tornooi';
    const puntenBlok = (nr) => toonKlassementspunten ? `
            <div class="summary-stats-grid">
                <div class="summary-stat summary-punten">
                    <div class="summary-label">Klassementspunten</div>
                    <div class="summary-value" id="summaryPunten${nr}">…</div>
                </div>
            </div>` : '';

    const html1 = `
        <div class="summary-player-card" ${witCardStyle}>
            <div class="summary-player-name">${witNaamTekst}</div>
            
            <div class="summary-stats-grid">
                <div class="summary-stat">
                    <div class="summary-label">Eindscore</div>
                    <div class="summary-value">${witScore}</div>
                </div>
                <div class="summary-stat">
                    <div class="summary-label">Beurten</div>
                    <div class="summary-value">${witTurns}</div>
                </div>
                <div class="summary-stat">
                    <div class="summary-label">Hoogste</div>
                    <div class="summary-value">${witHighest}</div>
                </div>
            </div>
            
            <div class="summary-stats-grid">
                <div class="summary-stat">
                    <div class="summary-label">Target</div>
                    <div class="summary-value">${witDoel}</div>
                </div>
                <div class="summary-stat">
                    <div class="summary-label">Gemiddelde</div>
                    <div class="summary-value">${witAvg}</div>
                </div>
                <div class="summary-stat tsg-stat">
                    <div class="summary-label">TSG</div>
                    <div class="summary-value">${witTSG}</div>
                </div>
            </div>
            
            ${puntenBlok(1)}
            <div class="summary-turns-container">
                <div class="summary-turns-title">📊 Alle Beurten</div>
                ${renderTurnsHorizontal(state.wit.turns)}
            </div>
        </div>
    `;

    const html2 = `
        <div class="summary-player-card" ${geelCardStyle}>
            <div class="summary-player-name">${geelNaamTekst}</div>
            
            <div class="summary-stats-grid">
                <div class="summary-stat">
                    <div class="summary-label">Eindscore</div>
                    <div class="summary-value">${geelScore}</div>
                </div>
                <div class="summary-stat">
                    <div class="summary-label">Beurten</div>
                    <div class="summary-value">${geelTurns}</div>
                </div>
                <div class="summary-stat">
                    <div class="summary-label">Hoogste</div>
                    <div class="summary-value">${geelHighest}</div>
                </div>
            </div>
            
            <div class="summary-stats-grid">
                <div class="summary-stat">
                    <div class="summary-label">Target</div>
                    <div class="summary-value">${geelDoel}</div>
                </div>
                <div class="summary-stat">
                    <div class="summary-label">Gemiddelde</div>
                    <div class="summary-value">${geelAvg}</div>
                </div>
                <div class="summary-stat tsg-stat">
                    <div class="summary-label">TSG</div>
                    <div class="summary-value">${geelTSG}</div>
                </div>
            </div>
            
            ${puntenBlok(2)}
            <div class="summary-turns-container">
                <div class="summary-turns-title">📊 Alle Beurten</div>
                ${renderTurnsHorizontal(state.geel.turns)}
            </div>
        </div>
    `;

    document.getElementById('summaryPlayer1').innerHTML = html1;
    document.getElementById('summaryPlayer2').innerHTML = html2;
    window.updateKlassementspuntenOverzicht();
}

// Zet de punten van de planner in het overzicht na de match: groen bij plus, rood bij min, grijs bij nul.
window.updateKlassementspuntenOverzicht = function() {
    const m = state.currentMatch;
    if (!m) return;
    [1, 2].forEach(function(nr) {
        const el = document.getElementById('summaryPunten' + nr);
        if (!el) return;
        const id = String(nr === 1 ? m.wit_club_id : m.geel_club_id);
        const p = m.klassementspunten ? m.klassementspunten[id] : undefined;
        if (Number.isFinite(p)) {
            el.textContent = p > 0 ? '+' + p : String(p);
            el.style.color = p > 0 ? '#2ecc71' : (p < 0 ? '#e74c3c' : '#bdc3c7');
            el.style.fontSize = '';
        } else if (m.klassementspuntenStatus === 'later') {
            el.textContent = 'volgen zodra de uitslag verstuurd is';
            el.style.color = '#95a5a6';
            el.style.fontSize = '0.8rem';
        } else {
            el.textContent = '…';
        }
    });
};

// De planner antwoordt op een uitslag met de klassementspunten van beide spelers (null = de uitslag is nog niet aangekomen)
window.zetKlassementspunten = function(match, punten) {
    match.klassementspunten = punten || null;
    match.klassementspuntenStatus = punten ? 'klaar' : 'later';
    if (state.currentMatch === match) window.updateKlassementspuntenOverzicht();
};
// ✅ NAVIGATIE NAAR VRIENDSCHAPPELIJKE MATCH PAGINA
window.startFriendlyMatch = function() {
    console.log("🍻 Navigatie naar Vriendschappelijke Match configuratie");
    
    // ✅ GEBRUIK showPage in plaats van manueel tonen
    // Dit zorgt ervoor dat initFriendlyQRPage automatisch wordt aangeroepen
    if (typeof window.showPage === 'function') {
        window.showPage('pageFriendly');
    } else {
        // Fallback als showPage niet bestaat
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        const friendlyPage = document.getElementById('pageFriendly');
        if (friendlyPage) {
            friendlyPage.classList.add('active');
        }
    }
};

// ✅ 1. RESET FUNCTIE: Zorgt dat alles normaal is bij terugkeer naar Pagina 1
window.resetPage1State = function() {
    const officialContainer = document.getElementById('containerOfficial');
    const friendlyContainer = document.getElementById('containerFriendly');
    
    if (officialContainer) officialContainer.classList.remove('inactive-mode');
    if (friendlyContainer) friendlyContainer.classList.remove('inactive-mode');
};

// ✅ 2. HOVER LOGICA: Dim het andere vak ZODRA je over een knop gaat
// ✅ NIEUW: herbruikbaar gemaakt, zodat dit ook bewaar wordt aangeroepen
// zodra de presenter (afstandsbediening) een knop focust — niet enkel bij
// een echte muis-hover. window.highlightPage1Button(el) doet dit voor de
// gegeven knop; window.clearPage1Dim() zet alles weer terug normaal.
window.highlightPage1Button = function(el) {
    const contOfficial = document.getElementById('containerOfficial');
    const contFriendly = document.getElementById('containerFriendly');
    if (!el || !contOfficial || !contFriendly) return;
    if (el.closest('#containerOfficial')) {
        contFriendly.classList.add('inactive-mode');
        contOfficial.classList.remove('inactive-mode');
    } else if (el.closest('#containerFriendly')) {
        contOfficial.classList.add('inactive-mode');
        contFriendly.classList.remove('inactive-mode');
    }
};
window.clearPage1Dim = function() {
    const contOfficial = document.getElementById('containerOfficial');
    const contFriendly = document.getElementById('containerFriendly');
    if (contOfficial) contOfficial.classList.remove('inactive-mode');
    if (contFriendly) contFriendly.classList.remove('inactive-mode');
};

document.addEventListener("DOMContentLoaded", function() {
    // ✅ NIEUW: ALLE knoppen op pagina 1 verzamelen (ongeacht kader/klasse),
    // zodat ELKE knop apart kan oplichten met alle anderen gedimd — in
    // plaats van enkel het "andere kader" te dimmen.
    const alleKnoppenPagina1 = document.querySelectorAll('#page1 .next-btn, #page1 .friendly-btn');

    function dimAlleAnderen(actieveBtn) {
        alleKnoppenPagina1.forEach(btn => {
            if (btn !== actieveBtn) {
                btn.style.opacity = '0.35';
            }
        });
    }
    function herstelAlleKnoppen() {
        alleKnoppenPagina1.forEach(btn => {
            btn.style.opacity = '1';
        });
    }

    alleKnoppenPagina1.forEach(btn => {
        btn.addEventListener('mouseenter', () => dimAlleAnderen(btn));
        btn.addEventListener('mouseleave', () => herstelAlleKnoppen());
        btn.addEventListener('focus', () => dimAlleAnderen(btn));
        btn.addEventListener('blur', () => herstelAlleKnoppen());
    });

    window.highlightPage1Button = dimAlleAnderen;
    window.clearPage1Dim = herstelAlleKnoppen;
});

// ✅ 3. KLIK LOGICA: Dim definitief en voer actie uit
window.selectMode = function(mode) {
    // Eerst alles resetten om 'stuck' states te voorkomen
    window.resetPage1State();

    const officialContainer = document.getElementById('containerOfficial');
    const friendlyContainer = document.getElementById('containerFriendly');
    
    if (mode === 'official') {
        officialContainer.classList.remove('inactive-mode');
        friendlyContainer.classList.add('inactive-mode'); // Blijf gedimd tijdens actie
        
        if (typeof syncAndGoToMatches === 'function') {
            syncAndGoToMatches();
        }
    } else if (mode === 'friendly') {
        friendlyContainer.classList.remove('inactive-mode');
        officialContainer.classList.add('inactive-mode'); // Blijf gedimd tijdens actie
        
        if (typeof window.startFriendlyMatch === 'function') {
            window.startFriendlyMatch();
        }
    }
};


/* =========================================================================
   ✅ VRIENDSCHAPPELIJKE MATCH: CONFIGURATIE LOGICA (GEUPDATE & WATERDICHT)
   ========================================================================= */

// 1. SPELERS KIEZEN (MET FILTER VOOR 4 SPELERS)
window.selectPlayers = function(numPlayers) {
    // Reset alle spelers-kaartjes
    document.querySelectorAll('#step1Players .config-card').forEach(card => {
        card.classList.remove('selected', 'dimmed');
    });
    
    const selectedCard = document.querySelector(`#step1Players .config-card[data-players="${numPlayers}"]`);
    if (selectedCard) selectedCard.classList.add('selected');
    
    document.querySelectorAll('#step1Players .config-card').forEach(card => {
        if (card !== selectedCard) card.classList.add('dimmed');
    });

    document.querySelectorAll('#step2GameType .config-card').forEach(card => {
        card.classList.remove('dimmed', 'selected');
    });
    
    // ✅ FILTER SPELTYPE OP BASIS VAN AANTAL SPELERS
    const allGameCards = document.querySelectorAll('#step2GameType .config-card');
    allGameCards.forEach(card => {
        const type = card.getAttribute('data-gametype');
        
        if (numPlayers < 4 && type === 'dubbeltje') {
            // ❌ Bij 2 of 3 spelers: verberg dubbeltje (alleen voor 4 spelers)
            card.style.display = 'none';
        } else {
            // ✅ Bij 4 spelers of andere speltypen: toon
            card.style.display = '';
        }
    });
    
    // ✅ VERBERG STAP 1 (aantal spelers) voor meer ruimte
    let step1 = document.getElementById('step1Players');
    if (step1) step1.classList.add('hidden');
    
    // ✅ TOON STAP 2 (speltype)
    const step2 = document.getElementById('step2GameType');
    if (step2) step2.classList.remove('hidden');
    
    // ✅ NIEUW: Bouw de spelers-display dynamisch op
    window.buildPlayersDisplay(numPlayers);
    
    state.friendlyMatch = state.friendlyMatch || {};
    state.friendlyMatch.numPlayers = numPlayers;

    // ✅ NIEUW: Verberg QR sectie na selectie
    toggleQRSection();
};


// ✅ NIEUW: Bouw de display voor het gekozen aantal spelers
window.buildPlayersDisplay = function(numPlayers) {
    const container = document.getElementById('chosenPlayersContainer');
    if (!container) return;
    
    // ✅ Expliciete toewijzing van icoon aan speler-nummer
    const icons = {
        1: "🧙‍♂️",
        2: "👷‍♂️",
        3: "👮‍♂️",
        4: "👨‍🚀"
    };
    
    let html = '';
    for (let i = 1; i <= numPlayers; i++) {
        html += `<div class="chosen-player" id="displayPlayer${i}">
                    ${icons[i]} Speler ${i}: Nog niet gekozen
                 </div>`;
    }
    
    container.innerHTML = html;
    
    // Verberg het blok voorlopig (totdat er minstens 1 speler gekozen is)
    document.getElementById('step3PlayersDisplay').classList.add('hidden');
};


// 2. SPELTYPE KIEZEN
window.selectGameType = function(gameType) {
    // A. Reset alle speltype-kaartjes
    document.querySelectorAll('#step2GameType .config-card').forEach(card => {
        card.classList.remove('selected', 'dimmed');
    });
    
    // B. Markeer de gekozen kaart
    const selectedCard = document.querySelector(`#step2GameType .config-card[data-gametype="${gameType}"]`);
    if (selectedCard) {
        selectedCard.classList.add('selected');
    }
    
    // C. Dim de andere speltype-kaartjes
    document.querySelectorAll('#step2GameType .config-card').forEach(card => {
        if (card !== selectedCard) {
            card.classList.add('dimmed');
        }
    });
    
    // D. Sla op in state
    state.friendlyMatch = state.friendlyMatch || {};
    state.friendlyMatch.gameType = gameType;
    
    console.log(`✅ Speltype gekozen: ${gameType}`);
    
    // ✅ NIEUW: Verberg Stap 1 (Aantal spelers) voor meer ruimte
    let step1 = document.getElementById('step1Players');
    if (step1) step1.classList.add('hidden');
    
    // ✅ NIEUW: Open direct de speler-selectie modal voor Speler 1
    setTimeout(() => {
        window.openPlayerSelection(1);
    }, 200);
};

// 3. RESET KNOP LOGICA (100% Waterdicht)
window.resetFriendlyConfig = function() {
    console.log("🔄 Reset knop geactiveerd!");
    
    // 1. Verwijder ALLE selecties en schaduwen van ALLE kaartjes op de pagina
    document.querySelectorAll('#pageFriendly .config-card').forEach(card => {
        card.classList.remove('selected', 'dimmed');
    });
    
    // ✅ NIEUW: Zorg dat alle speltype-opties weer zichtbaar zijn na een reset
    document.querySelectorAll('#step2GameType .config-card').forEach(card => {
        card.style.display = '';
    });

    // ✅ NIEUW: Reset QR code sectie
    qrSessionId = null;
    if (qrPollingInterval) clearInterval(qrPollingInterval);
    qrPollingInterval = null;
    const qrDisplay = document.getElementById('qrCodeDisplay');
    if (qrDisplay) qrDisplay.innerHTML = '<div style="color: #7f8c8d; padding: 20px;">⏳ QR code genereren...</div>';
    const qrStatus = document.getElementById('qrStatus');
    if (qrStatus) qrStatus.textContent = '⏳ Wachten op setup...';
    const qrSessionInfo = document.getElementById('qrSessionInfo');
    if (qrSessionInfo) qrSessionInfo.textContent = '';
    
    // 2. Verberg Stap 2, Stap 3 en Stap 4 expliciet
    const step2 = document.getElementById('step2GameType');
    if (step2) step2.classList.add('hidden');
    
    const step3 = document.getElementById('step3PlayersDisplay');
    if (step3) step3.classList.add('hidden');
    
    const step4 = document.getElementById('step4TeamSetup');
    if (step4) step4.classList.add('hidden');
    
    // 3. Zorg dat Stap 1 weer ZICHTBAAR en AANKLIKBAR wordt
    let step1 = document.getElementById('step1Players');
    if (step1) {
        step1.classList.remove('hidden');
        step1.style.display = '';
        console.log("✅ Stap 1 is weer zichtbaar en aanklikbaar gemaakt");
    }
    
    // 4. Wis de data volledig uit de state
    state.friendlyMatch = null;
    console.log("🗑️ Friendly match state gewist");
    
    // ✅ FIX: Roep toggleQRSection aan om QR sectie te tonen
    if (typeof toggleQRSection === 'function') {
        toggleQRSection();
    }
    
    // 5. Scroll netjes naar boven voor de beste gebruikerservaring
    window.scrollTo({ top: 0, behavior: 'smooth' });
    
    // ✅ FIX: Genereer alleen een nieuwe QR code als de vriendschappelijke
    // configuratie-pagina ook echt zichtbaar is. resetFriendlyConfig wordt namelijk
    // óók aangeroepen via resetPage1State bij elke terugkeer naar het hoofdmenu,
    // en dan werd er telkens onnodig een QR-sessie aangemaakt + polling gestart.
    const friendlyPageActive = document.getElementById('pageFriendly')?.classList.contains('active');
    if (friendlyPageActive && typeof window.initFriendlyQRPage === 'function') {
        console.log('📱 Nieuwe QR code genereren na reset...');
        window.initFriendlyQRPage();
    }
};

// 4. ZORG DAT RESET OOK Werkt als we via "Terug" naar Pagina 1 gaan
const originalResetPage1State = window.resetPage1State;
window.resetPage1State = function() {
    if (originalResetPage1State) originalResetPage1State();
    window.resetFriendlyConfig(); 
};


/**
 * Genereer QR code automatisch wanneer pageFriendly opent
 */
window.initFriendlyQRPage = async function() {
    // Voorkom dubbele generatie
    if (document.getElementById('qrcode')?.innerHTML) return;
    if (qrSessionId) return;
    
    const qrDisplay = document.getElementById('qrCodeDisplay');
    const qrStatus = document.getElementById('qrStatus');
    const qrSessionInfo = document.getElementById('qrSessionInfo');
    
    if (!qrDisplay) return;
    
    qrDisplay.innerHTML = '<div style="color: #7f8c8d; padding: 20px;">⏳ QR code genereren...</div>';
    qrStatus.textContent = '⏳ Genereren...';
    qrSessionInfo.textContent = '';
    
    try {
        const response = await serverFetch('/api/friendly-setup/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        
        if (!response.ok) throw new Error(`Server fout: ${response.status}`);
        const data = await response.json();
        qrSessionId = data.session_id;
        
        console.log(`✅ QR Sessie aangemaakt: ${qrSessionId}`);
        // ✅ Converteer UTC naar lokale tijd en formatteer mooi
        const expiresUTC = new Date(data.expires_at + ' UTC');
        const expiresLocal = new Date(expiresUTC.getTime());
        const dag = String(expiresLocal.getDate()).padStart(2, '0');
        const maand = String(expiresLocal.getMonth() + 1).padStart(2, '0');
        const jaar = expiresLocal.getFullYear();
        const uur = String(expiresLocal.getHours()).padStart(2, '0');
        const minuut = String(expiresLocal.getMinutes()).padStart(2, '0');
        const geldigTot = `${dag}-${maand}-${jaar} ${uur}:${minuut}`;
        
        qrSessionInfo.textContent = `Sessie: ${qrSessionId.substring(0, 8)}... | Geldig tot: ${geldigTot}`;
        
        const qrUrl = serverUrl(`/friendly-setup/${qrSessionId}`);
        qrDisplay.innerHTML = '<div id="qrcode"></div>';
        
        new QRCode(document.getElementById('qrcode'), {
            text: qrUrl,
            width: 250,
            height: 250,
            colorDark: '#000000',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.H
        });
        
        qrStatus.textContent = '📱 Scan de QR code met je GSM';
        startQRPolling();
        
    } catch (error) {
        console.error('❌ Fout bij QR generatie:', error);
        qrDisplay.innerHTML = '<div style="color: #e74c3c; padding: 20px;">❌ Fout bij genereren</div>';
        qrStatus.textContent = '❌ Controleer je internetverbinding';
    }
};



/* =========================================================================
   ✅ PLAYER SELECTIE MODAL LOGICA
   ========================================================================= */

// ✅ HAAL ECHTE SPELERS OP UIT STATE.PLAYERS
function getPlayerNames() {
    // Check of er spelers zijn geladen
    if (!state.players || state.players.length === 0) {
        console.warn("⚠️ Geen spelers geladen in state.players");
        return [];
    }
    
    // Haal alle unieke namen op (een speler kan meerdere stats hebben)
    const uniqueNames = new Set();
    state.players.forEach(player => {
        if (player.name && player.name.trim()) {
            uniqueNames.add(player.name.trim());
        }
    });
    
    // Converteer naar array en sorteer alfabetisch
    const sortedNames = Array.from(uniqueNames).sort((a, b) => a.localeCompare(b));
    
    console.log(`✅ ${sortedNames.length} unieke spelersnamen geladen voor modal`);
    return sortedNames;
}

let currentPlayerSlot = 1; // 1 of 2
let currentSearchString = "";

/* =========================================================================
   ✅ UNIFIED PLAYER SELECTIE MODAL LOGICA
   ========================================================================= */

let isGuestMode = false;

// 1. Open de modal (start altijd in Clublid modus)
window.openPlayerSelection = function(playerNum) {
    console.log(`🔧 openPlayerSelection aangeroepen voor speler ${playerNum}`);
    
    currentPlayerSlot = playerNum;
    currentSearchString = "";
    
    const icons = { 1: "🧙‍♂️", 2: "👷‍♂️", 3: "👮‍♂️", 4: "👨‍🚀" };
    const icon = icons[playerNum] || "👤";
    
    const titleEl = document.getElementById('modalTitle');
    if (titleEl) {
        titleEl.textContent = `Speler ${playerNum} (${icon}) instellen`;
        console.log(`✅ Titel ingesteld: ${titleEl.textContent}`);
    } else {
        console.error('❌ modalTitle element niet gevonden!');
    }
    
    const modal = document.getElementById('playerSelectModal');
    if (modal) {
        console.log(`📦 Modal classes voor remove: ${modal.className}`);
        modal.classList.remove('hidden');
        console.log(`📦 Modal classes na remove: ${modal.className}`);
        console.log(`👁️ Modal display: ${window.getComputedStyle(modal).display}`);
    } else {
        console.error('❌ playerSelectModal element niet gevonden!');
    }
    
    // Start standaard in Clublid modus
    if (typeof window.setMode === 'function') {
        window.setMode('club');
        console.log('✅ setMode("club") aangeroepen');
    } else {
        console.error('❌ window.setMode functie niet gevonden!');
    }
};

// 2. Schakel tussen Modus
window.setMode = function(mode) {
    currentSearchString = "";
    window.updateSearchDisplay();
    
    const btnClub = document.getElementById('btnModeClub');
    const btnGuest = document.getElementById('btnModeGuest');
    
    if (mode === 'club') {
        isGuestMode = false;
        
        btnClub.classList.add('mode-active-club');
        btnGuest.classList.remove('mode-active-guest');
        
        // Toon spelerslijst
        window.renderPlayerList();
        
    } else if (mode === 'guest') {
        isGuestMode = true;
        
        btnGuest.classList.add('mode-active-guest');
        btnClub.classList.remove('mode-active-club');
        
        // Toon hint in plaats van spelerslijst
        document.getElementById('playerList').innerHTML = 
            '<div class="player-list-item" style="color: #95a5a6; text-align: center; font-style: italic; padding: 40px 20px;">Type de naam van de gast met de letters en de groene spatiebalk...</div>';
    }
};

// 3. Render A-Z Grid + SPATIE (Wordt 1x aangeroepen bij openen)
window.renderAlphabetGrid = function() {
    const grid = document.getElementById('alphabetGrid');
    if (grid.children.length > 0) return; // Al gerenderd? Stop.
    
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    for (let char of alphabet) {
        const btn = document.createElement('button');
        btn.className = 'alpha-btn';
        btn.textContent = char;
        btn.onclick = () => window.addSearchLetter(char);
        grid.appendChild(btn);
    }
    
    // Spatie knop
    const spaceBtn = document.createElement('button');
    spaceBtn.className = 'alpha-btn space-bar';
    spaceBtn.textContent = '⎵ SPATIE';
    spaceBtn.onclick = () => window.addSearchLetter(' ');
    grid.appendChild(spaceBtn);
};

// Roep dit 1x aan bij het laden van de pagina (voeg dit toe onderaan je JS bestand)
window.renderAlphabetGrid();

// 4. Update het invoervak
window.updateSearchDisplay = function() {
    const display = document.getElementById('currentSearchText');
    if (display) display.textContent = currentSearchString;
};

// 5. Voeg letter toe
window.addSearchLetter = function(letter) {
    currentSearchString += letter;
    window.updateSearchDisplay();
    
    // ✅ NIEUW: Update target info na elke letter
    window.updatePlayerTargetInfo(currentSearchString);
    
    if (!isGuestMode) window.renderPlayerList();
};

// 6. Wis laatste letter
window.clearSearchLetter = function() {
    currentSearchString = currentSearchString.slice(0, -1);
    window.updateSearchDisplay();
    if (!isGuestMode) window.renderPlayerList();
};

// 7. Render de gefilterde spelerslijst (MET DUBBELE-CONTROLE)
window.renderPlayerList = function() {
    const listContainer = document.getElementById('playerList');
    listContainer.innerHTML = '';
    
    const allPlayers = getPlayerNames();
    if (allPlayers.length === 0) {
        listContainer.innerHTML = '<div class="player-list-item" style="color: #e74c3c; text-align: center;">⚠️ Geen spelers geladen<br><small>Sync eerst via Beheer Matchen</small></div>';
        return;
    }
    
    // ✅ NIEUW: Haal al gekozen spelers op
    const alreadyChosen = [];
    if (state.friendlyMatch && state.friendlyMatch.players) {
        Object.values(state.friendlyMatch.players).forEach(name => {
            if (name) alreadyChosen.push(name);
        });
    }
    
    const filtered = allPlayers.filter(player => {
        // Filter op zoekstring EN niet al gekozen
        const matchesSearch = player.toUpperCase().startsWith(currentSearchString);
        const notChosenYet = !alreadyChosen.includes(player);
        return matchesSearch && notChosenYet;
    });
    
    if (filtered.length === 0) {
        const msg = alreadyChosen.length > 0 
            ? 'Geen beschikbare spelers voor "' + currentSearchString + '"<br><small>(Sommige zijn al gekozen)</small>'
            : 'Geen resultaten voor "' + currentSearchString + '"';
        listContainer.innerHTML = `<div class="player-list-item" style="color: #95a5a6; text-align: center;">${msg}</div>`;
        return;
    }
    
    filtered.forEach(player => {
        const item = document.createElement('div');
        item.className = 'player-list-item';
        const regex = new RegExp(`^(${currentSearchString})`, 'i');
        item.innerHTML = player.replace(regex, '<span style="color: #2ecc71; font-weight: 900;">$1</span>');
        
        // ✅ NIEUW: Klikken zet naam in zoekbalk en update target info
        item.onclick = () => {
            currentSearchString = player;
            window.updateSearchDisplay();
            
            // ✅ Update target info met de gekozen speler
            window.updatePlayerTargetInfo(currentSearchString);
            
            console.log(`📝 Naam in zoekbalk gezet: ${player}`);

            // ✅ NIEUW: automatisch naar de "Bevestigen"-knop springen, zodat
            // je met de presenter meteen op Tab kan drukken om te bevestigen.
            const modal = document.querySelector('.modal-overlay:not(.hidden)');
            if (modal) {
                const modeButtons = Array.from(modal.querySelectorAll('#btnModeClub, #btnModeGuest'));
                const players = Array.from(modal.querySelectorAll('.player-list-item'));
                const actionButtons = Array.from(modal.querySelectorAll('.modal-actions .modal-btn'));
                const focusables = [...modeButtons, ...players, ...actionButtons];

                const bevestigIndex = modeButtons.length + players.length + 1; // 2de actieknop = "Bevestigen naam"
                window.modalFocusIndex = bevestigIndex;

                focusables.forEach(el => el.classList.remove('focused'));
                if (focusables[bevestigIndex]) {
                    focusables[bevestigIndex].classList.add('focused');
                }
            }
        };
        
        listContainer.appendChild(item);
    });
};

// 8. Bevestig naam (met Target Validatie)
window.confirmTypedName = function() {
    if (currentSearchString.trim() === "") {
        alert("⚠️ Voer eerst een naam in!\n\nKlik op een naam uit de lijst of typ een naam met de letters.");
        return;
    }
    
    // ✅ VALIDATIE: Target mag niet 0 zijn, BEHALVE bij triatlon en dubbeltje
    const gameType = state.friendlyMatch?.gameType;
    const requiresTarget = window.isGewoneDiscipline(gameType);
    
    if (requiresTarget && window.tempPlayerTarget === 0) {
        alert("⚠️ Het te spelen doel mag niet 0 zijn.\n\nKies een waarde uit het dropdown menu of controleer de naam.");
        return;
    }

    // Check of deze naam al gekozen is (werkt nu met objecten)
    if (state.friendlyMatch && state.friendlyMatch.players) {
        const alreadyChosenNames = Object.values(state.friendlyMatch.players).map(p => typeof p === 'object' ? p.name : p);
        if (alreadyChosenNames.includes(currentSearchString.trim())) {
            alert(`⚠️ "${currentSearchString.trim()}" is al gekozen als een andere speler!\n\nKies een andere speler.`);
            return;
        }
    }
    
    // Roep finalize aan met de volledige data als object
    window.finalizePlayerSelection({
        name: currentSearchString.trim(),
        target: window.tempPlayerTarget,
        average: window.tempPlayerAverage,
        isGuest: isGuestMode
    });
};

// 9. Finaliseer keuze (Aangepast om object op te slaan)
window.finalizePlayerSelection = function(playerData) {
    // Veiligheid: ondersteun ook oude string-aanroepen
    const name = typeof playerData === 'object' ? playerData.name : playerData;
    const target = typeof playerData === 'object' ? playerData.target : 0;
    const average = typeof playerData === 'object' ? playerData.average : 0;
    const isGuest = typeof playerData === 'object' ? playerData.isGuest : false;

    console.log(`✅ Speler ${currentPlayerSlot} bevestigd:`, name, `| Target:`, target);
    
    // Sla op in state als OBJECT
    state.friendlyMatch = state.friendlyMatch || {};
    if (!state.friendlyMatch.players) state.friendlyMatch.players = {};
    state.friendlyMatch.players[currentPlayerSlot] = { name, target, average, isGuest };
    
    // Update de display met het juiste icoontje
    const icons = { 1: "🧙‍♂️", 2: "👷‍♂️", 3: "👮‍♂️", 4: "👨‍🚀" };
    const displayEl = document.getElementById(`displayPlayer${currentPlayerSlot}`);
    if (displayEl) displayEl.textContent = `${icons[currentPlayerSlot]} ${name}`;
    
    // Toon het display blok
    document.getElementById('step3PlayersDisplay').classList.remove('hidden');
    
    // Sluit de modal
    window.closePlayerModal();
    
    const totalPlayers = state.friendlyMatch.numPlayers || 2;
    
    if (currentPlayerSlot < totalPlayers) {
        setTimeout(() => {
            console.log(`🔄 Open nu modal voor Speler ${currentPlayerSlot + 1}`);
            window.openPlayerSelection(currentPlayerSlot + 1);
        }, 600);
    } else {
        console.log(`🎉 Alle ${totalPlayers} spelers zijn gekozen!`);
        
        if (totalPlayers === 4) {
            setTimeout(() => {
                window.showTeamSetup();
                document.getElementById('step4TeamSetup').scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 500);
        } else {
            setTimeout(() => {
                console.log(`⚪🟡🔴 Ga naar Pagina 13 voor ${totalPlayers} spelers`);
                window.prepareFriendlyBallSelection();
                showPage(13);
            }, 500);
        }
    }
};


/* =========================================================================
   ✅ SMART DISABLE: TEAM INDDELING LOGICA
   ========================================================================= */

// Roep deze functie aan nadat de 4e speler is gekozen
window.showTeamSetup = function() {
    const players = state.friendlyMatch.players;
    if (!players || Object.keys(players).length !== 4) return;

    // Initialiseer state voor teams en volgorde als die nog niet bestaat
    if (!state.friendlyMatch.teams) state.friendlyMatch.teams = {};
    if (!state.friendlyMatch.orders) state.friendlyMatch.orders = {};

    const container = document.getElementById('teamSetupRows');
    container.innerHTML = '';

    const icons = { 1: "🧙‍♂️", 2: "👷‍♂️", 3: "👮‍♂️", 4: "👨‍🚀" };

    // Bouw de 4 rijen
    for (let i = 1; i <= 4; i++) {
        const playerName = players[i]?.name || `Speler ${i}`;
        const row = document.createElement('div');
        row.className = 'team-setup-row';
        row.id = `teamRow${i}`;
        row.innerHTML = `
            <div class="player-name-label">${icons[i]} ${playerName}</div>
            <div class="toggle-group">
                <button class="toggle-btn" id="t1-btn-${i}" onclick="window.assignTeam(${i}, 1)">Team 1</button>
                <button class="toggle-btn" id="t2-btn-${i}" onclick="window.assignTeam(${i}, 2)">Team 2</button>
            </div>
            <div class="toggle-group">
                <button class="toggle-btn" id="o1-btn-${i}" onclick="window.assignOrder(${i}, 1)">1e</button>
                <button class="toggle-btn" id="o2-btn-${i}" onclick="window.assignOrder(${i}, 2)">2e</button>
            </div>
        `;
        container.appendChild(row);
    }

    document.getElementById('step4TeamSetup').classList.remove('hidden');
    window.updateTeamButtons(); // Pas direct de Smart Disable regels toe
};

// 1. Wijs team toe
window.assignTeam = function(playerNum, teamNum) {
    state.friendlyMatch.teams[playerNum] = teamNum;
    // Reset volgorde als team verandert, om conflicten te voorkomen
    state.friendlyMatch.orders[playerNum] = null; 
    window.updateTeamButtons();
};

// 2. Wijs volgorde toe
window.assignOrder = function(playerNum, orderNum) {
    state.friendlyMatch.orders[playerNum] = orderNum;
    window.updateTeamButtons();
};

// 3. DE SMART DISABLE LOGICA (100% Waterdicht)
window.updateTeamButtons = function() {
    const teams = state.friendlyMatch.teams;
    const orders = state.friendlyMatch.orders;
    let allComplete = true;

    // 1. Tel en check bezette plekken per team én per positie
    let t1Count = 0, t2Count = 0;
    let t1HasFirst = false, t1HasSecond = false;
    let t2HasFirst = false, t2HasSecond = false;

    for (let i = 1; i <= 4; i++) {
        if (teams[i] === 1) t1Count++;
        if (teams[i] === 2) t2Count++;
        
        if (teams[i] === 1 && orders[i] === 1) t1HasFirst = true;
        if (teams[i] === 1 && orders[i] === 2) t1HasSecond = true;
        if (teams[i] === 2 && orders[i] === 1) t2HasFirst = true;
        if (teams[i] === 2 && orders[i] === 2) t2HasSecond = true;
    }

    // 2. Evalueer elke speler en pas de knoppen aan
    for (let i = 1; i <= 4; i++) {
        const currentTeam = teams[i];
        const currentOrder = orders[i];
        const row = document.getElementById(`teamRow${i}`);

        // Check of deze rij volledig is (voor de groene rand en startknop)
        if (currentTeam && currentOrder) {
            row.classList.add('complete');
        } else {
            row.classList.remove('complete');
            allComplete = false;
        }

        // --- TEAM KNOPPEN ---
        // Team 1 is disabled als het vol is (2) EN deze speler zit er niet in
        const disableT1 = (t1Count >= 2 && currentTeam !== 1);
        window.setBtnState(`t1-btn-${i}`, disableT1, currentTeam === 1, 'active-team-1');

        // Team 2 is disabled als het vol is (2) EN deze speler zit er niet in
        const disableT2 = (t2Count >= 2 && currentTeam !== 2);
        window.setBtnState(`t2-btn-${i}`, disableT2, currentTeam === 2, 'active-team-2');

        // --- VOLGORDE KNOPPEN ---
        if (!currentTeam) {
            // Geen team gekozen? Dan mogen volgorde knoppen niet
            window.setBtnState(`o1-btn-${i}`, true, false, 'active-order');
            window.setBtnState(`o2-btn-${i}`, true, false, 'active-order');
        } else {
            // Bepaal of de plekken in het gekozen team al bezet zijn
            const teamHasFirst = (currentTeam === 1) ? t1HasFirst : t2HasFirst;
            const teamHasSecond = (currentTeam === 1) ? t1HasSecond : t2HasSecond;

            // Mag "1e" zijn? Alleen als het team nog geen "1e" heeft, OF als deze speler al de "1e" is.
            const canBeFirst = !teamHasFirst || currentOrder === 1;
            window.setBtnState(`o1-btn-${i}`, !canBeFirst, currentOrder === 1, 'active-order');

            // ✅ FIX: Mag "2e" zijn? Alleen als het team nog geen "2e" heeft, OF als deze speler al de "2e" is.
            const canBeSecond = !teamHasSecond || currentOrder === 2;
            window.setBtnState(`o2-btn-${i}`, !canBeSecond, currentOrder === 2, 'active-order');
        }
    }

    // 3. Activeer de startknop alleen als alles ingevuld is
    const startBtn = document.getElementById('btnStartFriendlyMatch');
    if (startBtn) startBtn.disabled = !allComplete;
};




/* =========================================================================
   ✅ ONTBREKENDE MODAL & START FUNCTIES (PLAK DIT HELEMAAL ONDERAAN)
   ========================================================================= */

// 10. Sluit modal volledig
window.closePlayerModal = function() {
    const modal = document.getElementById('playerSelectModal');
    if (modal) {
        modal.classList.add('hidden');
    }
};

// 11. Reset modal naar begin (voor de "Terug" knop in de modal)
window.resetPlayerModal = function() {
    currentSearchString = "";
    window.updateSearchDisplay();
    
    // Ga terug naar Clublid modus
    window.setMode('club');
};

/* =========================================================================
   ✅ FINALE START ACTIE (NAAR PAGINA 13)
   ========================================================================= */

window.startFriendlyMatchFinal = function() {
    console.log("✅ Configuratie compleet, voorbereiden Pagina 13...");
    
    // 1. Bereid de nieuwe, veilige pagina voor met de juiste data
    window.prepareFriendlyBallSelection();
    
    // 2. Navigeer naar Pagina 13 (Vriendschappelijke Bal Selectie)
    showPage(13); 
};

// Helper functie om knop states te zetten
window.setBtnState = function(btnId, isDisabled, isActive, activeClass) {
    const btn = document.getElementById(btnId);
    if (!btn) return;

    if (isDisabled) {
        btn.classList.add('disabled');
        btn.classList.remove(activeClass);
    } else {
        btn.classList.remove('disabled');
        if (isActive) {
            btn.classList.add(activeClass);
        } else {
            btn.classList.remove(activeClass);
        }
    }
};


/* =========================================================================
   ✅ PAGINA 13: VRIENDSCHAPPELIJKE BAL SELECTIE (GEÏSOLEERD)
   ========================================================================= */

// 1. Bereid de pagina voor op basis van het aantal spelers
window.prepareFriendlyBallSelection = function() {
    const fm = state.friendlyMatch;
    if (!fm || !fm.numPlayers) return;

    const container = document.getElementById('friendlyBallOptions');
    const title = document.getElementById('friendlyBallTitle');
    const subtitle = document.getElementById('friendlyBallSubtitle');
    const startBtn = document.getElementById('friendlyStartMatchBtn');
    const resetBtn = document.getElementById('btnResetFriendlyColors');
    
    // Reset state
    container.innerHTML = '';
    startBtn.disabled = true;
    startBtn.classList.add('disabled-btn');
    // ✅ NIEUW: knoptekst aanpassen naargelang het een tornooi- of vriendschappelijke match is
    startBtn.textContent = fm.tournamentMatchId ? '🏆 Start Tornooimatch' : '🍻 Start Vriendschappelijke Match';
    state.friendlyMatch.colorAssignments = {};
    state.friendlyMatch.whiteBallOwner = null;

    if (resetBtn) resetBtn.classList.add('hidden');

    // ✅ HULPFUNCTIE: Haal de naam uit het object (of gebruik de string direct)
    const getPlayerName = (player) => {
        if (typeof player === 'object' && player !== null) {
            return player.name;
        }
        return player;
    };

    if (fm.numPlayers === 2) {
        title.textContent = "Kies Witte Bal";
        subtitle.innerHTML = "Wie speelt met de witte bal?<br><small>(De ander krijgt automatisch de gele bal)</small>";
        
        const witName = getPlayerName(fm.players[1]);
        const geelName = getPlayerName(fm.players[2]);
        
        container.innerHTML = `
            <div class="ball-option" onclick="window.selectFriendlyWhite(1, this)">
                <div class="ball-circle white"><div>${witName}</div></div>
            </div>
            <div class="ball-option" onclick="window.selectFriendlyWhite(2, this)">
                <div class="ball-circle white"><div>${geelName}</div></div>
            </div>
        `;
    }
    else if (fm.numPlayers === 4) {
        title.textContent = "Kies Team Kleuren";
        subtitle.innerHTML = "Welk team speelt met welke bal?<br><small>(Klik op het team)</small>";
        
        const t1Keys = Object.keys(fm.players).filter(p => fm.teams[p] === 1).sort((a, b) => fm.orders[a] - fm.orders[b]);
        const t2Keys = Object.keys(fm.players).filter(p => fm.teams[p] === 2).sort((a, b) => fm.orders[a] - fm.orders[b]);
        
        const getFirstName = (fullName) => {
            const name = getPlayerName(fullName);
            return name.split(' ')[0];
        };

        const team1Name = `${getFirstName(fm.players[t1Keys[0]])} & ${getFirstName(fm.players[t1Keys[1]])}`;
        const team2Name = `${getFirstName(fm.players[t2Keys[0]])} & ${getFirstName(fm.players[t2Keys[1]])}`;
        
        container.innerHTML = `
            <div class="ball-option" onclick="window.selectFriendlyWhite('T1', this)">
                <div class="ball-circle white" style="font-size: 1rem;"><div>Team 1<br><small>${team1Name}</small></div></div>
            </div>
            <div class="ball-option" onclick="window.selectFriendlyWhite('T2', this)">
                <div class="ball-circle white" style="font-size: 1rem;"><div>Team 2<br><small>${team2Name}</small></div></div>
            </div>
        `;
        // ✅ NIEUW: wissel-knopjes tonen zodat de spelers zelf kunnen bepalen wie
        // "speler 1" en "speler 2" van elk team is (niet enkel wie de witte bal heeft).
        window.renderOrderSwapUI();
    }
    else if (fm.numPlayers === 3) {
        title.textContent = "Wijs Unieke Kleuren Toe";
        subtitle.innerHTML = "Klik op de gewenste kleur voor elke speler<br><small>(Elke kleur ⚪🟡🔴 mag maar 1x)</small>";
        
        if (resetBtn) resetBtn.classList.remove('hidden');

        let html = '<div class="player-color-assignment">';
        for (let i = 1; i <= 3; i++) {
            const pName = getPlayerName(fm.players[i]);
            html += `
            <div class="player-color-row" data-player="${i}">
                <div class="player-color-name">${pName}</div>
                <div class="player-color-choices">
                    <div class="color-dot white" onclick="window.assignFriendlyColor(${i}, 'white', event)" title="Witte Bal">⚪</div>
                    <div class="color-dot yellow" onclick="window.assignFriendlyColor(${i}, 'yellow', event)" title="Gele Bal">🟡</div>
                    <div class="color-dot red" onclick="window.assignFriendlyColor(${i}, 'red', event)" title="Rode Bal">🔴</div>
                </div>
            </div>`;
        }
        html += '</div>';
        container.innerHTML = html;
    }
};

// 2. Logica voor 2 of 4 spelers/teams (Geïsoleerd voor Pagina 13)
window.selectFriendlyWhite = function(identifier, element) {
    state.friendlyMatch.whiteBallOwner = identifier;
    
    const options = document.querySelectorAll('#page13 .ball-option');
    
    // Reset alles naar standaard (wit, geen selectie)
    options.forEach(opt => {
        opt.classList.remove('selected');
        const circle = opt.querySelector('.ball-circle');
        if (circle) {
            circle.classList.remove('yellow');
        }
    });

    // Pas visuele staat toe
    if (element) {
        const clickedOption = element.closest('.ball-option');
        clickedOption.classList.add('selected'); // Groene gloed voor gekozen (wit)
        
        // De ANDERE optie krijgt automatisch de gele bal
        options.forEach(opt => {
            if (opt !== clickedOption) {
                const otherCircle = opt.querySelector('.ball-circle');
                if (otherCircle) otherCircle.classList.add('yellow');
            }
        });
    }
    
    // Activeer startknop
    const startBtn = document.getElementById('friendlyStartMatchBtn');
    if (startBtn) {
        startBtn.disabled = false;
        startBtn.classList.remove('disabled-btn');
    }
    
    console.log(`✅ Witte bal gekozen: ${identifier} (Andere krijgt automatisch geel)`);
}; // ← ✅ DEZE WAS VERDWENEN!

// 3. Logica voor 3 spelers (Strikte "Lock-out" + Kleurwissel)
window.assignFriendlyColor = function(playerNum, color, event) {
    if (event) event.stopPropagation();
    
    if (!state.friendlyMatch.colorAssignments) state.friendlyMatch.colorAssignments = {};
    const assignments = state.friendlyMatch.colorAssignments;
    const oldColor = assignments[playerNum];

    // Klikte je op dezelfde kleur? Negeer.
    if (oldColor === color) return;

    // Is de NIEUWE kleur al door een ANDERE speler gekozen?
    const isTakenByOther = Object.entries(assignments).some(([p, c]) => p != playerNum && c === color);
    if (isTakenByOther) {
        console.log(`⚠️ Kleur ${color} is al gekozen door een andere speler!`);
        return;
    }

    // Wijs toe en update UI
    assignments[playerNum] = color;
    window.updateFriendly3PlayerUI();
    console.log(`✅ Speler ${playerNum} heeft nu de ${color} bal`);
};

// 4. Update UI voor 3 spelers (Nu met de juiste class-namen)
window.updateFriendly3PlayerUI = function() {
    const assignments = state.friendlyMatch.colorAssignments || {};
    const isComplete = Object.keys(assignments).length === 3;

    // 1. Reset ALLE ballen naar basis
    document.querySelectorAll('.color-dot').forEach(dot => {
        dot.classList.remove('active', 'disabled');
    });

    // 2. Markeer gekozen ballen als ACTIVE
    Object.entries(assignments).forEach(([pNum, color]) => {
        const row = document.querySelector(`.player-color-row[data-player="${pNum}"]`);
        if (row) {
            const activeDot = row.querySelector(`.color-dot.${color}`);
            if (activeDot) {
                activeDot.classList.add('active');
            }
        }
    });

    // 3. ✅ LOCK-OUT: Maak bezette kleuren grijs voor de andere spelers
    Object.values(assignments).forEach(takenColor => {
        document.querySelectorAll(`.color-dot.${takenColor}`).forEach(dot => {
            if (!dot.classList.contains('active')) {
                dot.classList.add('disabled');
            }
        });
    });

    // 4. Activeer startknop
    const startBtn = document.getElementById('friendlyStartMatchBtn');
    if (isComplete) {
        startBtn.disabled = false;
        startBtn.classList.remove('disabled-btn');
    } else {
        startBtn.disabled = true;
        startBtn.classList.add('disabled-btn');
    }
};


// 5. Finale start van de vriendschappelijke match (MET WITTE BAL SWAP LOGICA)
window.startFriendlyMatchFromBallSelection = function() {
    console.log("🚀 VRIENDSCHAPPELIJKE MATCH GESTART!", state.friendlyMatch);
    
    const fm = state.friendlyMatch;
    if (!fm) return;

    // ✅ SWAP LOGICA: Zorg dat de speler/team met de witte bal ALTIJD links (positie 1) staat
    if (fm.numPlayers === 2) {
        // 2 SPELERS: Als speler 2 de witte bal heeft, swap spelers 1 en 2
        if (fm.whiteBallOwner === 2 || fm.whiteBallOwner === '2') {
            console.log("🔄 Swap: Speler 2 heeft witte bal → wissel posities");
            const tempPlayer = fm.players[1];
            fm.players[1] = fm.players[2];
            fm.players[2] = tempPlayer;
            fm.whiteBallOwner = 1;
        }
    }
    else if (fm.numPlayers === 4) {
        // 4 SPELERS (TEAMS): Als Team 2 de witte bal heeft, swap team-toewijzingen
        // ✅ FIX: Accepteer zowel integer 2 als string 'T2' of '2'
        if (fm.whiteBallOwner === 2 || fm.whiteBallOwner === '2' || fm.whiteBallOwner === 'T2') {
            console.log("🔄 Swap: Team 2 heeft witte bal → wissel teams");
            for (let i = 1; i <= 4; i++) {
                if (fm.teams[i] === 1) {
                    fm.teams[i] = 2;
                } else if (fm.teams[i] === 2) {
                    fm.teams[i] = 1;
                }
            }
            fm.whiteBallOwner = 1;
        }
    }
    else if (fm.numPlayers === 3) {
        console.log("🎯 3 SPELERS: Kleuren toewijzen en ECHTE targets ophalen");
        
        const sortedPlayers = [];
        const colorOrder = ['white', 'yellow', 'red'];
        
        for (const color of colorOrder) {
            const playerNum = Object.keys(fm.colorAssignments).find(key => fm.colorAssignments[key] === color);
            
            if (playerNum) {
                const playerObj = fm.players[playerNum];
                
                const playerName = typeof playerObj === 'object' && playerObj !== null ? playerObj.name : playerObj;
                const target = typeof playerObj === 'object' && playerObj !== null ? (playerObj.target || 50) : 50;
                
                const playerData = state.players ? state.players.find(p => p.name === playerName) : null;
                const tsg = playerData ? (playerData.tsg || playerData.average || '1,000') : '1,000';
                
                sortedPlayers.push({
                    name: playerName,
                    color: color,
                    target: target,
                    tsg: tsg
                });
            }
        }
        
        console.log("✅ Gesorteerde spelers met echte targets:", sortedPlayers);
        
        fm.players = sortedPlayers;
        window.init3PlayerScoring();
        
        console.log("🔄 Navigeren naar 3-speler pagina...");
        
        // ✅ VERBERG ALLE PAGINA'S EN RUIM OP
        document.querySelectorAll('.page').forEach(p => {
            p.classList.remove('active');
            p.classList.remove('hidden');
            p.style.display = '';
        });
        
        // ✅ TOON 3-SPELER PAGINA
        const page3p = document.getElementById('page14-3player');
        if (page3p) {
            page3p.classList.add('active');
            page3p.classList.remove('hidden');
            page3p.style.display = '';
            state.currentPage = 14;
        }
        
        return;
    }

    // ✅ Voor 2 en 4 spelers: navigeer naar Pagina 14
    showPage(14);
    window.initFriendlyScoring();
};


/**
 * ✅ NIEUW: Toont per team wie momenteel "speler 1" en "speler 2" is, met een
 * knopje om die volgorde te wisselen — nodig omdat bij een tornooi-match de
 * teamindeling al vastligt (via het bracket), maar de VOLGORDE binnen elk team
 * nooit gekozen werd. Herbruikt gewoon fm.orders, exact hetzelfde mechanisme
 * als bij de gewone team-indeling van een vriendschappelijke match.
 */
window.renderOrderSwapUI = function() {
    // Uitgeschakeld: de volgorde per team wordt nu bepaald in het volledige-
    // schermvenster (toonTeamVolgordeOverlay in matches.js), met de presenter.
    const leegContainer = document.getElementById('friendlyOrderSwap');
    if (leegContainer) leegContainer.innerHTML = '';
    return;
    const fm = state.friendlyMatch;
    const container = document.getElementById('friendlyOrderSwap');
    if (!container || !fm || fm.numPlayers !== 4) { if (container) container.innerHTML = ''; return; }

    const buildTeamBlock = (teamNum) => {
        const keys = Object.keys(fm.players).filter(p => fm.teams[p] === teamNum).sort((a, b) => fm.orders[a] - fm.orders[b]);
        const first = fm.players[keys[0]].name;
        const second = fm.players[keys[1]].name;
        return `
            <div style="flex:1;min-width:200px;background:#f8fafc;border-radius:8px;padding:10px;text-align:center;">
                <div style="font-weight:700;margin-bottom:6px;">Team ${teamNum}</div>
                <div style="font-size:0.9rem;color:#334155;margin-bottom:8px;">1️⃣ ${first}<br>2️⃣ ${second}</div>
                <button onclick="window.toggleTeamOrder(${teamNum})" style="padding:6px 12px;border:1px solid #94a3b8;border-radius:6px;background:white;cursor:pointer;font-size:0.85rem;">🔄 Wissel volgorde</button>
            </div>`;
    };

    container.innerHTML = `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:15px;">${buildTeamBlock(1)}${buildTeamBlock(2)}</div>`;
};

window.toggleTeamOrder = function(teamNum) {
    const fm = state.friendlyMatch;
    const keys = Object.keys(fm.players).filter(p => fm.teams[p] === teamNum);
    if (keys.length !== 2) return;
    const tmp = fm.orders[keys[0]];
    fm.orders[keys[0]] = fm.orders[keys[1]];
    fm.orders[keys[1]] = tmp;
    // ✅ Enkel de wissel-UI zelf herbouwen — de bal-keuze (wit/geel) blijft
    // ongemoeid, ook als je die al vóór het wisselen had aangeduid.
    window.renderOrderSwapUI();
};


/* =========================================================================
   ✅ PAGINA 14: VRIENDSCHAPPELIJK SCOREBORD - COMPLETE LOGICA
   ========================================================================= */

// 1. INIT: Wordt aangeroepen wanneer Pagina 14 wordt geopend
window.initFriendlyScoring = function() {
    const fm = state.friendlyMatch;
    if (!fm) return;

    // A. Bepaal de limieten en drempels per fase op basis van het speltype (zie js/spelregels.js)
    const spelregels = window.spelregelsVan(fm.gameType);
    fm.limits = Object.assign({}, spelregels.limieten);
    fm.thresholds = Object.assign({}, spelregels.drempels);

    // B. Initialiseer de turn state (als die nog niet bestaat)
    if (!fm.turnState) {
        fm.turnState = {
            activeSide: 'left',
            currentRun: 0,
            phase: 'vrijspel', // Blijft voor backward compatibility
            leftPhase: 'vrijspel',   // ✅ NIEUW: Fase van Team 1
            rightPhase: 'vrijspel',  // ✅ NIEUW: Fase van Team 2
            leftPlayerIndex: 1,
            rightPlayerIndex: 1,
            leftTotalScore: 0,
            rightTotalScore: 0,
            leftPhaseScore: 0,
            rightPhaseScore: 0,
            lastMissedBy: null,
            leftBeurtNummer: 1,
            rightBeurtNummer: 1,
            leftTurns: [],
            rightTurns: [],
            leftHighestSeries: 0,
            rightHighestSeries: 0,
            firstToTarget: null,
            isNabeurt: false,
            matchEnded: false
        };
    }

    // C. Update de UI voor het eerst
    window.updateFriendlyUI();
};

// 2. DE MOTOR: Update de hele UI op basis van de state
window.updateFriendlyUI = function() {
    const fm = state.friendlyMatch;
    const ts = fm.turnState;
    const isTeam = fm.numPlayers === 4;

    // ✅ HULPFUNCTIE: Haal speler-data op (object of string)
    const getPlayerData = (player) => {
        if (typeof player === 'object' && player !== null) {
            return player;
        }
        return { name: player, target: 0, average: 0 };
    };

    // --- A. Bepaal de namen, targets en gemiddelden ---
    let leftName = "", rightName = "";
    let leftTarget = 0, rightTarget = 0;
    let leftAvg = "0,000", rightAvg = "0,000";

    if (isTeam) {
        const t1Keys = Object.keys(fm.players).filter(p => fm.teams[p] === 1).sort((a, b) => fm.orders[a] - fm.orders[b]);
        const t2Keys = Object.keys(fm.players).filter(p => fm.teams[p] === 2).sort((a, b) => fm.orders[a] - fm.orders[b]);
        
        const getFirstName = (fullName) => {
            const name = typeof fullName === 'object' ? fullName.name : fullName;
            return name.split(' ')[0];
        };

        const leftPData = getPlayerData(fm.players[t1Keys[ts.leftPlayerIndex - 1]]);
        const rightPData = getPlayerData(fm.players[t2Keys[ts.rightPlayerIndex - 1]]);

        leftName = getFirstName(leftPData.name);
        rightName = getFirstName(rightPData.name);
        leftTarget = leftPData.target || 0;
        rightTarget = rightPData.target || 0;
        leftAvg = leftPData.average ? leftPData.average.toFixed(3).replace('.', ',') : "0,000";
        rightAvg = rightPData.average ? rightPData.average.toFixed(3).replace('.', ',') : "0,000";
    } else {
        const leftPData = getPlayerData(fm.players[1]);
        const rightPData = getPlayerData(fm.players[2]);
        
        leftName = leftPData.name;
        rightName = rightPData.name;
        leftTarget = leftPData.target || 0;
        rightTarget = rightPData.target || 0;
        leftAvg = leftPData.average ? leftPData.average.toFixed(3).replace('.', ',') : "0,000";
        rightAvg = rightPData.average ? rightPData.average.toFixed(3).replace('.', ',') : "0,000";
    }

    // --- B. Update de Header ---
    
    // ✅ NIEUW: Voeg emoji toe en verberg de '0' bij Triatlon/Dubbeltje (4 spelers)
    const isPhaseGameHeader = window.isFaseSpel(fm.gameType);
    const icons = { 1: "🧙‍♂️", 2: "👷‍♂️", 3: "👮‍♂️", 4: "👨‍🚀" };
    
    let displayLeftName = leftName;
    let displayRightName = rightName;

    if (isPhaseGameHeader && isTeam) {
        // Haal de globale speler-index op (1 t/m 4) op basis van team en volgorde
        const t1Keys = Object.keys(fm.players).filter(p => fm.teams[p] == 1).sort((a, b) => fm.orders[a] - fm.orders[b]);
        const t2Keys = Object.keys(fm.players).filter(p => fm.teams[p] == 2).sort((a, b) => fm.orders[a] - fm.orders[b]);
        
        const leftGlobalIdx = t1Keys[ts.leftPlayerIndex - 1];
        const rightGlobalIdx = t2Keys[ts.rightPlayerIndex - 1];
        
        const leftEmoji = icons[leftGlobalIdx] || "";
        const rightEmoji = icons[rightGlobalIdx] || "";
        
        // Voeg emoji toe aan de naam
        displayLeftName = `${leftEmoji} ${leftName}`;
        displayRightName = `${rightName} ${rightEmoji}`;
        
        // Verberg het target (de '0') in de header bij fase-spellen
        document.getElementById('friendlyHeaderTarget1').textContent = ""; 
        document.getElementById('friendlyHeaderTarget2').textContent = "";
    } else {
        // Bij normale spellen: toon gewoon het target
        document.getElementById('friendlyHeaderTarget1').textContent = leftTarget;
        document.getElementById('friendlyHeaderTarget2').textContent = rightTarget;
    }

    // Update de namen in de header
    document.getElementById('friendlyHeaderName1').textContent = displayLeftName;
    document.getElementById('friendlyHeaderName2').textContent = displayRightName;

    // ✅ FIX: bij een GEWONE 1-tegen-1 match (Vrijspel/Bandstoten/Driebanden,
    // geen Triatlon/Dubbeltje) blijft ts.leftPhase/rightPhase altijd hardcoded
    // op 'vrijspel' staan (dat veld is enkel bedoeld voor fase-overgangen bij
    // Triatlon/Dubbeltje) — daardoor toonde de titel altijd "VRIJSPEL", ook bij
    // een Driebanden-match. Gebruik voor gewone matches gewoon fm.gameType.
    const isPhaseGameTitle = window.isFaseSpel(fm.gameType);
    const activePhase = isPhaseGameTitle
        ? (ts.activeSide === 'left' ? ts.leftPhase : ts.rightPhase)
        : fm.gameType;
    
    let phaseText = '';
    let phaseColor = '';
    
    if (activePhase === 'vrijspel') {
        phaseText = 'VRIJSPEL';
        phaseColor = '#f39c12'; // Goud/Geel
    } else if (activePhase === 'bandstoten') {
        phaseText = 'BANDSTOTEN';
        phaseColor = '#3498db'; // Blauw
    } else if (activePhase === 'driebanden') {
        phaseText = 'DRIEBANDEN';
        phaseColor = '#e74c3c'; // Rood
    } else if (activePhase) {
        // een andere discipline van de club: haar eigen naam, neutrale kleur
        phaseText = String(window.disciplineVanSleutel(activePhase)).toUpperCase();
        phaseColor = window.disciplineKleur(phaseText);
    }

    const disciplineEl = document.getElementById('friendlyHeaderDiscipline');
    disciplineEl.textContent = phaseText;
    disciplineEl.style.setProperty('color', phaseColor, 'important'); // ✅ Forceer met !important

    // --- C. Update de Score Cellen ---
    // ✅ Bepaal of het een fase-spel is (eenmalige declaratie voor heel sectie C)
    const isPhaseGameCheck = window.isFaseSpel(fm.gameType);
    
    // ✅ HUIDIG: Toont altijd de punten van de huidige beurt (currentRun)
    // Dit geldt voor ALLE speltypes (normaal, Triatlon, Dubbeltje)
    const leftCurrentDisplay = ts.activeSide === 'left' ? ts.currentRun : 0;
    const rightCurrentDisplay = ts.activeSide === 'right' ? ts.currentRun : 0;
    
    // ✅ NODIG: Bij phase games toont het het resterende fasedoel
    let leftNeeded, rightNeeded;
    
    if (isPhaseGameCheck) {
        // Bij Triatlon/Dubbeltje: toon het resterende fasedoel
        const leftThreshold = fm.thresholds[ts.leftPhase];
        const rightThreshold = fm.thresholds[ts.rightPhase];
        
        leftNeeded = Math.max(0, leftThreshold - ts.leftPhaseScore);
        rightNeeded = Math.max(0, rightThreshold - ts.rightPhaseScore);
    } else {
        // Bij normale matches: toon het resterende target
        leftNeeded = Math.max(0, leftTarget - ts.leftTotalScore);
        rightNeeded = Math.max(0, rightTarget - ts.rightTotalScore);
    }
    
    document.getElementById('friendlyP1NeededVal').textContent = leftNeeded;
    document.getElementById('friendlyP1CurrentVal').textContent = leftCurrentDisplay;
    document.getElementById('friendlyP1TotalVal').textContent = ts.leftTotalScore;

    document.getElementById('friendlyP2NeededVal').textContent = rightNeeded;
    document.getElementById('friendlyP2CurrentVal').textContent = rightCurrentDisplay;
    document.getElementById('friendlyP2TotalVal').textContent = ts.rightTotalScore;

    // ✅ ROOD KLEUREN: 100% Zelfstandig blok (klasse op de parent cel zetten)
    const witNeededCell = document.getElementById('friendlyP1NeededCell');
    const geelNeededCell = document.getElementById('friendlyP2NeededCell');
    
    // 1. Bepaal of het een fase-spel is
    const isPhaseLocal = window.isFaseSpel(fm.gameType);
    
    // 2. Bepaal de huidige discipline per team
    const leftPhaseLocal = isPhaseLocal ? ts.leftPhase : fm.gameType;
    const rightPhaseLocal = isPhaseLocal ? ts.rightPhase : fm.gameType;
    
    // 3. Drempels per discipline
    const getThresholdLocal = (phase) => (phase === 'driebanden' ? 2 : 5);
    const leftThresh = getThresholdLocal(leftPhaseLocal);
    const rightThresh = getThresholdLocal(rightPhaseLocal);
    
    // 4. Bereken wat er nodig is (opnieuw, om 100% zeker te zijn)
    const calcLeftNeeded = isPhaseLocal 
        ? Math.max(0, fm.thresholds[ts.leftPhase] - ts.leftPhaseScore) 
        : Math.max(0, leftTarget - ts.leftTotalScore);
        
    const calcRightNeeded = isPhaseLocal 
        ? Math.max(0, fm.thresholds[ts.rightPhase] - ts.rightPhaseScore) 
        : Math.max(0, rightTarget - ts.rightTotalScore);

    // 5. DEBUG: Laat in de console zien dat deze code echt wordt uitgevoerd
    console.log("🚨 UI CHECK: Links nodig:", calcLeftNeeded, "vs drempel:", leftThresh, "-> Rood?", calcLeftNeeded <= leftThresh);

    // 6. Pas de klasse toe
    if (calcLeftNeeded <= leftThresh) {
        witNeededCell.classList.add('danger');
    } else {
        witNeededCell.classList.remove('danger');
    }
    
    if (calcRightNeeded <= rightThresh) {
        geelNeededCell.classList.add('danger');
    } else {
        geelNeededCell.classList.remove('danger');
    }
        

    // --- D. Update de Statistieken (Fase-blokjes of Gemiddelden) ---
    
    // ✅ DEZE TWEE BLIJVEN ALTIJD BESTAAN (ook bij triatlon, voor elders op het scherm)
    const stat1El = document.getElementById('friendlyStat1');
    const stat2El = document.getElementById('friendlyStat2');
    if (stat1El) stat1El.textContent = leftAvg;
    if (stat2El) stat2El.textContent = rightAvg;
    
    // Check of we een speltype spelen met fases
    const isPhaseGame = window.isFaseSpel(fm.gameType);

    // Helper functie: vergelijkt de fase van DIT team met de kolom die we willen tonen
    const getPhaseBox = (teamPhase, phaseName, targetValue) => {
        const phases = ['vrijspel', 'bandstoten', 'driebanden'];
        const teamIndex = phases.indexOf(teamPhase);
        const targetIndex = phases.indexOf(phaseName);

        if (targetIndex < teamIndex) {
            return { text: '✅', class: 'phase-box-passed' }; // Gehaald
        } else if (targetIndex === teamIndex) {
            return { text: targetValue, class: 'phase-box-active' }; // Actief
        } else {
            return { text: targetValue, class: 'phase-box-future' }; // Toekomst (grijs)
        }
    };

    if (isPhaseGame) {
        const targets = fm.thresholds; 

        // ✅ LINKS: Gebruik ts.leftPhase
        const witVrij = getPhaseBox(ts.leftPhase, 'vrijspel', targets.vrijspel);
        const witBand = getPhaseBox(ts.leftPhase, 'bandstoten', targets.bandstoten);
        const witDrie = getPhaseBox(ts.leftPhase, 'driebanden', targets.driebanden);

        const witBox1 = document.getElementById('friendlyP1PlayedAvg');
        const witBox2 = document.getElementById('friendlyP1Highest');
        const witBox3 = document.getElementById('friendlyP1TargetAvg');
        
        if (witBox1) { witBox1.textContent = witVrij.text; witBox1.className = `stat-box ${witVrij.class}`; }
        if (witBox2) { witBox2.textContent = witBand.text; witBox2.className = `stat-box ${witBand.class}`; }
        if (witBox3) { witBox3.textContent = witDrie.text; witBox3.className = `stat-box ${witDrie.class}`; }

        // ✅ RECHTS: Gebruik ts.rightPhase
        const geelVrij = getPhaseBox(ts.rightPhase, 'vrijspel', targets.vrijspel);
        const geelBand = getPhaseBox(ts.rightPhase, 'bandstoten', targets.bandstoten);
        const geelDrie = getPhaseBox(ts.rightPhase, 'driebanden', targets.driebanden);

        const geelBox1 = document.getElementById('friendlyP2PlayedAvg');
        const geelBox2 = document.getElementById('friendlyP2Highest');
        const geelBox3 = document.getElementById('friendlyP2TargetAvg');

        if (geelBox1) { geelBox1.textContent = geelVrij.text; geelBox1.className = `stat-box ${geelVrij.class}`; }
        if (geelBox2) { geelBox2.textContent = geelBand.text; geelBox2.className = `stat-box ${geelBand.class}`; }
        if (geelBox3) { geelBox3.textContent = geelDrie.text; geelBox3.className = `stat-box ${geelDrie.class}`; }

    } else {
        // NORMALE SPELTYPES: ONVERANDERD
        const leftPlayedAvg = ts.leftTurns.length > 0 ? (ts.leftTotalScore / ts.leftTurns.length).toFixed(2).replace('.', ',') : "0,00";
        const rightPlayedAvg = ts.rightTurns.length > 0 ? (ts.rightTotalScore / ts.rightTurns.length).toFixed(2).replace('.', ',') : "0,00";

        document.getElementById('friendlyP1PlayedAvg').textContent = leftPlayedAvg;
        document.getElementById('friendlyP1Highest').textContent = ts.leftHighestSeries;
        document.getElementById('friendlyP1TargetAvg').textContent = leftAvg;

        document.getElementById('friendlyP2PlayedAvg').textContent = rightPlayedAvg;
        document.getElementById('friendlyP2Highest').textContent = ts.rightHighestSeries;
        document.getElementById('friendlyP2TargetAvg').textContent = rightAvg;
    }


    // --- E. Update de Middenknop (B1, B2, etc.) ---
    const centerInfo = document.getElementById('friendlyCenterInfo');
    
    // Haal het huidige beurt nummer op
    const currentBeurt = ts.activeSide === 'left' ? ts.leftBeurtNummer : ts.rightBeurtNummer;
    
    // Bepaal kleur (Wit voor links/speler 1, Geel voor rechts/speler 2)
    const isWhite = ts.activeSide === 'left';
    const textColor = isWhite ? '#ffffff' : '#f1c40f';
    const glowColor = isWhite ? 'rgba(255, 255, 255, 0.4)' : 'rgba(241, 196, 15, 0.4)';
    
    // ✅ NIEUW: Nabeurt waarschuwing
    let extraInfo = '';
    if (ts.isNabeurt) {
        extraInfo = '<div style="margin-top:15px; font-size:1.3rem; color:#ffcc00; font-weight:bold; text-shadow: 0 0 10px rgba(255, 204, 0, 0.5);">⚠️ NABEURT</div>';
    }
    
    centerInfo.innerHTML = `
        <div style="text-align:center; pointer-events: none;">
            <div style="font-size:12vh; font-weight:900; color:#7dc4ff; line-height:1; text-shadow: 0 0 25px rgba(125, 196, 255, 0.45);">
                ${currentBeurt}
            </div>
            <div style="margin-top:15px; font-size:1.1rem; color:#bdc3c7; font-weight:bold; text-transform: uppercase; letter-spacing: 1px;">

            </div>
            ${extraInfo}
        </div>`;


    // --- F. Visuele Feedback: Actieve speler highlighten, andere dimmen ---
    const witCells = [
        document.getElementById('friendlyP1CurrentCell'),
        document.getElementById('friendlyP1TotalCell'),
        document.getElementById('friendlyP1NeededCell')
    ];
    const geelCells = [
        document.getElementById('friendlyP2CurrentCell'),
        document.getElementById('friendlyP2TotalCell'),
        document.getElementById('friendlyP2NeededCell')
    ];

    // Eerst alle states resetten
    [...witCells, ...geelCells].forEach(el => {
        if (el) el.classList.remove('active-player', 'dimmed', 'turn-hidden');
    });

    if (ts.activeSide === 'left') {
        // Speler 1 is aan de beurt
        witCells.forEach(el => el && el.classList.add('active-player'));
        geelCells.forEach(el => el && el.classList.add('dimmed'));
        
        // HUIDIG blok van speler 2 volledig verbergen
        if (geelCells[0]) geelCells[0].classList.add('turn-hidden');
    } else {
        // Speler 2 is aan de beurt
        geelCells.forEach(el => el && el.classList.add('active-player'));
        witCells.forEach(el => el && el.classList.add('dimmed'));
        
        // HUIDIG blok van speler 1 volledig verbergen
        if (witCells[0]) witCells[0].classList.add('turn-hidden');
    }
    // --- G. Update Statistieken & Spelerkaarten (Beurtenlijst) ---
    
    // ✅ ALLEEN uitvoeren als het GEEN phase game is
    if (!isPhaseGame) {
        // 1. Bereken live gemiddelde (Totaal / Aantal voltooide beurten)
        const leftPlayedAvg = ts.leftTurns.length > 0 ? (ts.leftTotalScore / ts.leftTurns.length).toFixed(2).replace('.', ',') : "0,00";
        const rightPlayedAvg = ts.rightTurns.length > 0 ? (ts.rightTotalScore / ts.rightTurns.length).toFixed(2).replace('.', ',') : "0,00";
    
        // 2. Update de 3 statistiek-blokken per kant
        document.getElementById('friendlyP1PlayedAvg').textContent = leftPlayedAvg;
        document.getElementById('friendlyP1Highest').textContent = ts.leftHighestSeries;
        document.getElementById('friendlyP1TargetAvg').textContent = leftAvg;
    
        document.getElementById('friendlyP2PlayedAvg').textContent = rightPlayedAvg;
        document.getElementById('friendlyP2Highest').textContent = ts.rightHighestSeries;
        document.getElementById('friendlyP2TargetAvg').textContent = rightAvg;
    }


    // 3. Helper functie om de beurtenlijst te bouwen (EXACTE KOPIE VAN COMPETITIE)
    const renderTurnsList = (turns, highestSeries) => {
        if (!turns || turns.length === 0) {
            return '<div style="text-align:center;color:#95a5a6;padding:20px;font-size:0.9em;">Nog geen beurten</div>';
        }
        
        const minBeurten = 56;
        const totalToShow = Math.max(minBeurten, turns.length);
        const highest = highestSeries || 0;
        let html = '';
        
        for (let i = 1; i <= totalToShow; i++) {
            const isPlayed = i <= turns.length;
            let scoreDisplay = '−';
            let classes = 'turn-row';
            
            if (isPlayed) {
                const score = turns[i - 1];
                
                if (score === 0) {
                    scoreDisplay = '-';
                    classes += ' played zero-turn';
                } else {
                    scoreDisplay = score;
                    classes += ' played';
                    
                    if (score === highest && highest > 0) {
                        classes += ' highest-series';
                    }
                }
                
                if (i === turns.length && score !== highest) {
                    classes += ' latest-turn';
                }
            } else {
                classes += ' pending';
            }
            
            html += `<div class="${classes}"><span>B${i}: ${scoreDisplay}</span></div>`;
        }
        return html;
    };

    // 4. Update de Spelerkaarten zelf
    const isLeftActive = ts.activeSide === 'left';
    const isRightActive = ts.activeSide === 'right';

    const witCard = document.getElementById('friendlyPlayer1Card');
    const geelCard = document.getElementById('friendlyPlayer2Card');

    if (witCard) {
        witCard.className = `player-card player-white ${isLeftActive ? 'player-active' : 'player-inactive'}`;
        witCard.innerHTML = `
            <h3>${leftName} ⚪</h3>
            <div class="turns-scroll-container">
                <div class="turns-list">${renderTurnsList(ts.leftTurns, ts.leftHighestSeries)}</div>
            </div>
        `;
    }

    if (geelCard) {
        geelCard.className = `player-card player-yellow ${isRightActive ? 'player-active' : 'player-inactive'}`;
        geelCard.innerHTML = `
            <h3>${rightName} 🟡</h3>
            <div class="turns-scroll-container">
                <div class="turns-list">${renderTurnsList(ts.rightTurns, ts.rightHighestSeries)}</div>
            </div>
        `;
    }
};

// 3. SCORE WIJZIGEN (+1 of -1) - HERSTELD
window.friendlyChangeScore = function(delta) {
    const fm = state.friendlyMatch;
    const ts = fm.turnState;
    
    // ✅ Als de match al voorbij is, doe niets
    if (ts.matchEnded) return;

    // Sla state op voor undo
    window.lastFriendlyState = JSON.parse(JSON.stringify(fm));

    // Update de score
    ts.currentRun += delta;
    
    if (ts.activeSide === 'left') {
        ts.leftTotalScore += delta;
        ts.leftPhaseScore += delta;
        ts.leftTeamRun = (ts.leftTeamRun || 0) + delta; 
        console.log("🔵 LINKS gescoord:", delta, "| Huidige reeks:", ts.currentRun, "| TEAM RUN:", ts.leftTeamRun);
    } else {
        ts.rightTotalScore += delta;
        ts.rightPhaseScore += delta;
        ts.rightTeamRun = (ts.rightTeamRun || 0) + delta;
        console.log("🟡 RECHTS gescoord:", delta, "| Huidige reeks:", ts.currentRun, "| TEAM RUN:", ts.rightTeamRun);
    }

    // ✅ CHECK 1: Heeft het actieve team zijn fase-drempel bereikt? (EERST checken!)
    const isPhaseGame = window.isFaseSpel(fm.gameType);
    if (isPhaseGame) {
        const activePhase = ts.activeSide === 'left' ? ts.leftPhase : ts.rightPhase;
        const currentPhaseScore = ts.activeSide === 'left' ? ts.leftPhaseScore : ts.rightPhaseScore;
        const threshold = fm.thresholds[activePhase];

        if (currentPhaseScore >= threshold) {
            // ✅ Update UI eerst, zodat gebruiker de eindstand even ziet
            window.updateFriendlyUI();
            
            if (activePhase === 'driebanden') {
                // ✅ MATCH IS VOORBIJ! Sla de laatste TEAM-reeks op
                if (ts.activeSide === 'left') {
                    const finalScore = ts.leftTeamRun || ts.currentRun;
                    ts.leftTurns.push(finalScore);
                    if (finalScore > ts.leftHighestSeries) ts.leftHighestSeries = finalScore;
                } else {
                    const finalScore = ts.rightTeamRun || ts.currentRun;
                    ts.rightTurns.push(finalScore);
                    if (finalScore > ts.rightHighestSeries) ts.rightHighestSeries = finalScore;
                }

                window.updateFriendlyUI();
                window.endFriendlyMatch();
                return;
            } else {
                // Nog een volgende fase, dus wissel van fase
                window.friendlyAdvancePhase();
                return;
            }
        }
    }

    // ✅ CHECK 2: Check of het maximum is bereikt (bij dubbeltje)
    // Dit komt NU PAS, zodat de threshold check eerst kan zien of de match moet eindigen
    if (fm.gameType === 'dubbeltje') {
        const activePhase = ts.activeSide === 'left' ? ts.leftPhase : ts.rightPhase;
        const limit = fm.limits[activePhase];
        
        if (ts.currentRun >= limit) {
            // Max reeks bereikt! Beurt is direct over, wissel naar partner.
            window.friendlySwitchToPartner();
            return;
        }
    }
    if (isPhaseGame) {
        const activePhase = ts.activeSide === 'left' ? ts.leftPhase : ts.rightPhase;
        const currentPhaseScore = ts.activeSide === 'left' ? ts.leftPhaseScore : ts.rightPhaseScore;
        const threshold = fm.thresholds[activePhase];

        if (currentPhaseScore >= threshold) {
            // ✅ Update UI eerst, zodat gebruiker de eindstand even ziet
            window.updateFriendlyUI();
            
            if (activePhase === 'driebanden') {
                // ✅ CRUCIAAL: Sla de laatste, winnende TEAM-reeks op!
                if (ts.activeSide === 'left') {
                    const finalScore = ts.leftTeamRun || ts.currentRun;
                    ts.leftTurns.push(finalScore);
                    if (finalScore > ts.leftHighestSeries) ts.leftHighestSeries = finalScore;
                } else {
                    const finalScore = ts.rightTeamRun || ts.currentRun;
                    ts.rightTurns.push(finalScore);
                    if (finalScore > ts.rightHighestSeries) ts.rightHighestSeries = finalScore;
                }

                // Update UI één laatste keer zodat de laatste beurt zichtbaar is in de kaart
                window.updateFriendlyUI();
                
                // Nu pas de match beëindigen
                window.endFriendlyMatch();
                return;
            } else {
                // Nog een volgende fase, dus wissel van fase
                window.friendlyAdvancePhase();
                return;
            }
        }
    }

    // Update UI (voor alle andere gevallen)
    window.updateFriendlyUI();
};





// 4. MISS / EINDE BEURT (MET TARGET EN NABEURT CHECK)
window.friendlyMiss = function() {
    const fm = state.friendlyMatch;
    const ts = fm.turnState;

    // Sla state op voor undo
    window.lastFriendlyState = JSON.parse(JSON.stringify(fm));

    // ✅ CHECK: Is dit een phase game (Triatlon/Dubbeltje)?
    const isPhaseGame = window.isFaseSpel(fm.gameType);

    // 1. Sla de huidige reeks op in de beurtenlijst en update hoogste reeks
    // ✅ Voor fase-spellen: gebruik de team-run (totaal van beide partners)
    // ✅ Voor normale matches: gebruik currentRun (alleen van de huidige speler)
    if (ts.activeSide === 'left') {
        const scoreToRecord = isPhaseGame ? (ts.leftTeamRun || ts.currentRun) : ts.currentRun;
        ts.leftTurns.push(scoreToRecord);
        if (scoreToRecord > ts.leftHighestSeries) ts.leftHighestSeries = scoreToRecord;
        ts.leftTeamRun = 0; // Reset team-run voor de volgende beurt
    } else {
        const scoreToRecord = isPhaseGame ? (ts.rightTeamRun || ts.currentRun) : ts.currentRun;
        ts.rightTurns.push(scoreToRecord);
        if (scoreToRecord > ts.rightHighestSeries) ts.rightHighestSeries = scoreToRecord;
        ts.rightTeamRun = 0; // Reset team-run voor de volgende beurt
    }

    if (!isPhaseGame) {
        // NORMALE SPELTYPES: Target check (zoals vroeger)
        
        // 2. TARGET CHECK: Heeft de speler die net stopte zijn doel bereikt?
        const activeScore = ts.activeSide === 'left' ? ts.leftTotalScore : ts.rightTotalScore;
        const activeTarget = ts.activeSide === 'left' ? fm.players[1].target : fm.players[2].target;
        const reached = activeScore >= activeTarget;

        // Geval A: Eerste speler die het target haalt
        if (reached && ts.firstToTarget === null) {
            ts.firstToTarget = ts.activeSide;
            
            if (ts.activeSide === 'left') {
                // Speler 1 haalde als eerste het target → Nabeurt voor Speler 2
                ts.isNabeurt = true;
                ts.lastMissedBy = 'left';
                ts.activeSide = 'right';
                ts.currentRun = 0;
                ts.rightBeurtNummer++;
                window.updateFriendlyUI();
                return;
            } else {
                // Speler 2 haalde als eerste het target → Match is direct voorbij
                window.endFriendlyMatch();
                return;
            }
        }

        // Geval B: We zaten al in de nabeurt
        if (ts.isNabeurt) {
            window.endFriendlyMatch();
            return;
        }
    }
    // ✅ Bij phase games: geen target check, geen nabeurt logica

    // Geval C: Normale wissel (niemand heeft het target gehaald, of het was geen eerste keer)
    ts.lastMissedBy = ts.activeSide; // 1. Onthoud wie er net miste
    ts.activeSide = ts.activeSide === 'left' ? 'right' : 'left'; // 2. Draai de beurt om
    ts.currentRun = 0;

    // 3. Update de partner van het team dat NET miste (lastMissedBy), niet de nieuwe actieve kant!
    if (ts.lastMissedBy === 'left') {
        ts.leftPlayerIndex = ts.leftPlayerIndex === 1 ? 2 : 1;
        ts.leftBeurtNummer++;
    } else {
        ts.rightPlayerIndex = ts.rightPlayerIndex === 1 ? 2 : 1;
        ts.rightBeurtNummer++;
    }

    // Update UI
    window.updateFriendlyUI();
};

// 5. WISSEL NAAR PARTNER (bij max punten of fase-overgang)
window.friendlySwitchToPartner = function() {
    const fm = state.friendlyMatch;
    const ts = fm.turnState;

    // Wissel binnen hetzelfde team
    if (ts.activeSide === 'left') {
        ts.leftPlayerIndex = ts.leftPlayerIndex === 1 ? 2 : 1;
    } else {
        ts.rightPlayerIndex = ts.rightPlayerIndex === 1 ? 2 : 1;
    }

    // ✅ Reset ALLEEN de currentRun (voor de nieuwe speler)
    // De TeamRun blijft staan want die hoort bij de teambeurt!
    ts.currentRun = 0;

    // Update UI
    window.updateFriendlyUI();
};

// 6. FASE-OVERGANG (Alleen voor het actieve team!)
window.friendlyAdvancePhase = function() {
    const fm = state.friendlyMatch;
    const ts = fm.turnState;

    // Wissel alleen de fase van het team dat aan de beurt is
    if (ts.activeSide === 'left') {
        if (ts.leftPhase === 'vrijspel') {
            ts.leftPhase = 'bandstoten';
            ts.phase = 'bandstoten';
        } else if (ts.leftPhase === 'bandstoten') {
            ts.leftPhase = 'driebanden';
            ts.phase = 'driebanden';
        }
        ts.leftPhaseScore = 0; // Reset fasescore
    } else {
        if (ts.rightPhase === 'vrijspel') {
            ts.rightPhase = 'bandstoten';
            ts.phase = 'bandstoten';
        } else if (ts.rightPhase === 'bandstoten') {
            ts.rightPhase = 'driebanden';
            ts.phase = 'driebanden';
        }
        ts.rightPhaseScore = 0; // Reset fasescore
    }

    // Alleen wisselen van partner bij Dubbeltje
    if (fm.gameType === 'dubbeltje') {
        window.friendlySwitchToPartner();
    }

    // Update UI
    window.updateFriendlyUI();
};
// 7. UNDO
window.friendlyUndo = function() {
    if (!window.lastFriendlyState) return;
    
    state.friendlyMatch = window.lastFriendlyState;
    window.lastFriendlyState = null;
    
    window.updateFriendlyUI();
};

// 5. MATCH EINDE & SAMENVATTING (HERGEBRUIKT PAGINA 6)
window.endFriendlyMatch = function() {
    const fm = state.friendlyMatch;
    const ts = fm.turnState;

    // 1. Markeer de match als beëindigd
    ts.matchEnded = true;

    // ✅ NIEUW: als dit een tornooi-dubbeltje-match was (herkenbaar aan
    // tournamentMatchId, gezet in startTournamentDubbelMatch), stuur de uitslag
    // meteen naar het tornooisysteem — vóórdat we verder gaan met de gewone
    // vriendschappelijke-samenvatting (die blijft ook gewoon getoond worden).
    if (fm.tournamentMatchId && typeof window.syncTournamentDubbelResult === 'function') {
        window.syncTournamentDubbelResult(fm, ts);
    }

    // 2. ✅ Bepaal de winnaar
    let winnerName = "";
    const isPhaseGame = window.isFaseSpel(fm.gameType);

    if (isPhaseGame) {
        // ✅ FASE-SPELLEN: Wie het target in driebanden haalt, wint direct (geen nabeurt, geen rendement)
        // Het team dat aan de beurt was toen de match eindigde, is de winnaar
        winnerName = ts.activeSide === 'left' ? fm.players[1].name : fm.players[2].name;
        
        // Bij 4-speler mode: toon de teamnaam (beide spelers)
        if (fm.numPlayers === 4) {
            const t1Keys = Object.keys(fm.players).filter(p => fm.teams[p] == 1).sort((a, b) => fm.orders[a] - fm.orders[b]);
            const t2Keys = Object.keys(fm.players).filter(p => fm.teams[p] == 2).sort((a, b) => fm.orders[a] - fm.orders[b]);
            
            if (ts.activeSide === 'left') {
                winnerName = `${fm.players[t1Keys[0]].name} & ${fm.players[t1Keys[1]].name}`;
            } else {
                winnerName = `${fm.players[t2Keys[0]].name} & ${fm.players[t2Keys[1]].name}`;
            }
        }
    } else {
        // ✅ NORMALE MATCHES: Rendement-logica (zoals vroeger)
        if (ts.firstToTarget === 'right') {
            // Speler 2 haalde als eerste het target → Directe winst
            winnerName = fm.players[2].name;
        } else {
            // Speler 1 haalde als eerste het target, Speler 2 heeft zijn nabeurt gehad
            // Nu vergelijken we het rendement
            
            const tsg1 = fm.players[1].average ? parseFloat(fm.players[1].average) : 1.0;
            const tsg2 = fm.players[2].average ? parseFloat(fm.players[2].average) : 1.0;

            const avg1 = ts.leftTotalScore / Math.max(1, ts.leftTurns.length);
            const avg2 = ts.rightTotalScore / Math.max(1, ts.rightTurns.length);

            const rendement1 = avg1 / tsg1;
            const rendement2 = avg2 / tsg2;

            console.log(`📊 Rendement Speler 1: ${(rendement1 * 100).toFixed(1)}%`);
            console.log(`📊 Rendement Speler 2: ${(rendement2 * 100).toFixed(1)}%`);

            if (rendement2 > rendement1) {
                winnerName = fm.players[2].name;
            } else {
                winnerName = fm.players[1].name;
            }
        }
    }

    // 3. Bereid de data voor zodat we Pagina 6 (Competitie Samenvatting) kunnen hergebruiken
    
    // ✅ NIEUW: Bepaal de weergavenamen (met emojis voor 4-speler fase-spellen)
    let displayP1 = fm.players[1].name;
    let displayP2 = fm.players[2].name;
    const isPhaseGameSummary = window.isFaseSpel(fm.gameType);

    if (fm.numPlayers === 4 && isPhaseGameSummary) {
        const icons = { 1: "🧙‍♂️", 2: "👷‍♂️", 3: "👮‍♂️", 4: "👨‍🚀" };
        
        // Haal de spelers per team op, gesorteerd op volgorde
        const t1Keys = Object.keys(fm.players).filter(p => fm.teams[p] == 1).sort((a, b) => fm.orders[a] - fm.orders[b]);
        const t2Keys = Object.keys(fm.players).filter(p => fm.teams[p] == 2).sort((a, b) => fm.orders[a] - fm.orders[b]);
        
        const wit_1 = fm.players[t1Keys[0]];
        const wit_2 = fm.players[t1Keys[1]];
        const geel_1 = fm.players[t2Keys[0]];
        const geel_2 = fm.players[t2Keys[1]];

        // Maak een mooie string met emojis en namen
        displayP1 = `${icons[t1Keys[0]]} ${wit_1.name} & ${icons[t1Keys[1]]} ${wit_2.name}`;
        displayP2 = `${icons[t2Keys[0]]} ${geel_1.name} & ${icons[t2Keys[1]]} ${geel_2.name}`;
    }

    // We mappen de friendly data naar de state.currentMatch structuur
    state.currentMatch = {
        id: 'friendly_' + Date.now(),
        wit: displayP1, // ✅ Gebruik de aangepaste naam (links = wit)
        geel: displayP2, // ✅ Gebruik de aangepaste naam
        date: new Date().toISOString().split('T')[0],
        discipline: window.disciplineVanSleutel(fm.gameType),   // de echte naam van de discipline, nooit stilzwijgend een andere
        cat: 'Vriendschappelijk',
        witScore: ts.leftTotalScore,
        geelScore: ts.rightTotalScore,
        witTurns: [...ts.leftTurns],
        geelTurns: [...ts.rightTurns],
        witHighest: ts.leftHighestSeries,
        geelHighest: ts.rightHighestSeries,
        witDoel: fm.players[1].target,
        geelDoel: fm.players[2].target,
        completed: true,
        winner: winnerName
    };

    // We mappen ook de spelers voor de statistieken op Pagina 6
    state.wit = {
        score: ts.leftTotalScore,
        turns: [...ts.leftTurns],
        highestSeries: ts.leftHighestSeries,
        target: fm.players[1].target,
        fixedTSG: fm.players[1].average ? fm.players[1].average.toFixed(3).replace('.', ',') : '−'
    };

    state.geel = {
        score: ts.rightTotalScore,
        turns: [...ts.rightTurns],
        highestSeries: ts.rightHighestSeries,
        target: fm.players[2].target,
        fixedTSG: fm.players[2].average ? fm.players[2].average.toFixed(3).replace('.', ',') : '−'
    };

    // 4. Update de UI van Pagina 14 één laatste keer (voor de visuele overgang)
    window.updateFriendlyUI();

    // 5. Navigeer na een korte vertraging naar de samenvatting (Pagina 6)
    setTimeout(() => {
        if (typeof renderMatchSummary === 'function') {
            renderMatchSummary();
        }
        if (typeof showPage === 'function') {
            showPage(6);
        }
    }, 600);
};


/* =========================================================================
   ✅ MODAL: TARGET & GEMIDDELDE LOGICA (DEEL 1: INFO TONEN)
   ========================================================================= */

// Tijdelijke variabelen om de gekozen target/gemiddelde op te slaan
window.tempPlayerTarget = 0;
window.tempPlayerAverage = 0;

// Update de info in de modal op basis van de ingevoerde naam
window.updatePlayerTargetInfo = function(playerName) {
    const fm = state.friendlyMatch;
    const infoDiv = document.getElementById('playerTargetInfo');
    if (!infoDiv) return; // Veiligheidscheck
    
    // Alleen tonen bij vrijspel, bandstoten of driebanden
    if (!fm || !window.isGewoneDiscipline(fm.gameType) || !playerName || playerName.trim() === '') {
        infoDiv.classList.add('hidden');
        infoDiv.classList.remove('data-found', 'manual-input');
        return;
    }

    // Zoek speler in state.players (naam + discipline)
    const foundPlayers = state.players.filter(p => 
        p.name.toLowerCase().trim() === playerName.toLowerCase().trim() &&
        p.discipline.toLowerCase().trim() === fm.gameType.toLowerCase().trim()
    );

    if (foundPlayers.length > 0) {
        // SCENARIO A: Data gevonden
        const player = foundPlayers[0];
        window.tempPlayerTarget = parseInt(player.target) || 0;
        window.tempPlayerAverage = parseFloat(player.tsg.replace(',', '.')) || 0;

        infoDiv.classList.remove('hidden', 'manual-input');
        infoDiv.classList.add('data-found');
        infoDiv.innerHTML = `
            <div class="target-info-row">
                <div class="target-stat">
                    <span class="label" style="color: #3498db;">🎯 Doel</span>
                    <span class="value green">${window.tempPlayerTarget}</span>
                </div>
                <div class="target-stat">
                    <span class="label" style="color: #3498db;">📊 Gemiddelde</span>
                    <span class="value yellow">${player.tsg}</span>
                </div>
            </div>
        `;
    } else {
        // SCENARIO B: Geen data (Dropdown tonen)
        window.tempPlayerTarget = 0; 
        window.tempPlayerAverage = 0;

        infoDiv.classList.remove('hidden', 'data-found');
        infoDiv.classList.add('manual-input');
        
        let options = '<option value="0">-- Kies doel (0) --</option>';
        for (let i = 1; i <= 100; i += 1) {
            options += `<option value="${i}">${i}</option>`;
        }

        infoDiv.innerHTML = `
            <div class="target-info-row">
                <div class="target-stat" style="align-items: flex-start;">
                    <span class="label" style="color: #e74c3c;">⚠️ Geen data</span>
                    <span style="font-size: 0.8rem; color: #95a5a6;">Kies handmatig:</span>
                </div>
                <div class="target-stat" style="flex: 2;">
                    <select id="manualTargetSelect" class="target-select" onchange="window.setManualTarget(this.value)">
                        ${options}
                    </select>
                </div>
            </div>
        `;
    }
};

// Wordt aangeroepen wanneer de dropdown verandert
window.setManualTarget = function(value) {
    window.tempPlayerTarget = parseInt(value);
    console.log(`✅ Handmatig doel ingesteld op: ${window.tempPlayerTarget}`);
};


/* =========================================================================
   3-SPELERS VRIENDSCHAPPELIJKE MODUS (100% GEÏSOLEERD + FAIL-SAFE)
   ========================================================================= */


// 1. INITIALISATIE: Zet de basisstate op voor 3 spelers
window.init3PlayerScoring = function() {
    console.log("🚀 init3PlayerScoring wordt aangeroepen...");
    const fm = state.friendlyMatch;
    
    if (!fm) {
        console.error("❌ FOUT: state.friendlyMatch bestaat niet!");
        return;
    }

    // ✅ NIEUW: Gebruik de echte spelersdata als die beschikbaar is (uit de bal-selectie)
    if (fm.players && fm.players.length === 3 && fm.players[0].name) {
        console.log("✅ Echte spelersdata gevonden, gebruiken...");
        
        if (!fm.state3p) {
            fm.state3p = {
                activeIndex: 0, // Start altijd met de witte speler (index 0)
                currentRun: 0,
                matchEnded: false,
                firstToTarget: null,
                nabeurtQueue: [],
                players: [
                    { id: 1, name: fm.players[0].name, color: 'white', target: fm.players[0].target, total: 0, turns: [], highest: 0 },
                    { id: 2, name: fm.players[1].name, color: 'yellow', target: fm.players[1].target, total: 0, turns: [], highest: 0 },
                    { id: 3, name: fm.players[2].name, color: 'red', target: fm.players[2].target, total: 0, turns: [], highest: 0 }
                ]
            };
        }
    } else {
        // ✅ FAIL-SAFE: Maak test-data aan als er geen echte data is (voor direct testen)
        console.log("⚠️ Geen echte spelersdata, fail-safe testdata aanmaken...");
        if (!fm.state3p) {
            fm.state3p = {
                activeIndex: 0,
                currentRun: 0,
                matchEnded: false,
                firstToTarget: null,
                nabeurtQueue: [],
                players: [
                    { id: 1, name: "Speler 1 (Wit)", color: 'white', target: 15, total: 0, turns: [], highest: 0 },
                    { id: 2, name: "Speler 2 (Geel)", color: 'yellow', target: 15, total: 0, turns: [], highest: 0 },
                    { id: 3, name: "Speler 3 (Rood)", color: 'red', target: 15, total: 0, turns: [], highest: 0 }
                ]
            };
        }
    }
    
    window.update3PlayerUI();
};

// 2. SCORE WIJZIGEN (+1 of -1)
window.change3PlayerScore = function(delta) {
    console.log(`👉 change3PlayerScore aangeroepen met delta: ${delta}`);
    
    // ✅ FAIL-SAFE: Initialiseer automatisch als het nog niet bestaat
    if (!state.friendlyMatch || !state.friendlyMatch.state3p) {
        window.init3PlayerScoring();
    }

    const fm = state.friendlyMatch;
    const s3 = fm.state3p;
    
    if (s3.matchEnded) {
        console.log("⛔ Match is al beëindigd.");
        return; 
    }

    // ✅ NIEUW: Sla de huidige staat op VOORDAT we iets veranderen
    window.last3pState = JSON.parse(JSON.stringify(state.friendlyMatch));
    
    const activePlayer = s3.players[s3.activeIndex];
    console.log(`   Huidige speler: ${activePlayer.name}, Huidige reeks was: ${s3.currentRun}`);
    
    // Update scores
    s3.currentRun += delta;
    activePlayer.total += delta;
    console.log(`   Nieuwe reeks: ${s3.currentRun}, Nieuwe totaal: ${activePlayer.total}`);

    // Update UI direct
    window.update3PlayerUI();
};

// 3. EINDE BEURT (MET SLIMME NABEURT WACHTRIJ)
window.end3PlayerTurn = function() {
    console.log("🛑 end3PlayerTurn aangeroepen");
    if (!state.friendlyMatch || !state.friendlyMatch.state3p) {
        window.init3PlayerScoring();
        return; 
    }

    const fm = state.friendlyMatch;
    const s3 = fm.state3p;
    if (s3.matchEnded) return;

    // ✅ NIEUW: Sla de huidige staat op VOORDAT we iets veranderen
    window.last3pState = JSON.parse(JSON.stringify(state.friendlyMatch));

    const activePlayer = s3.players[s3.activeIndex];
    const activeIndex = s3.activeIndex;

    // 1. Sla de reeks op in de beurtenlijst en update hoogste reeks
    activePlayer.turns.push(s3.currentRun);
    if (s3.currentRun > activePlayer.highest) {
        activePlayer.highest = s3.currentRun;
    }

    // 2. CHECK: Heeft deze speler zojuist zijn target gehaald én is hij de EERSTE die dat doet?
    const reachedTarget = activePlayer.total >= activePlayer.target;
    
    if (reachedTarget && s3.firstToTarget === null) {
        console.log(`🎯 ${activePlayer.name} heeft als EERSTE het target gehaald!`);
        s3.firstToTarget = activeIndex; // Onthoud wie als eerste uit was

        // Bepaal wie er nog een nabeurt krijgt (de wachtrij)
        if (activeIndex === 0) { // Wit was als eerste
            s3.nabeurtQueue = [1, 2]; // Geel, dan Rood
        } else if (activeIndex === 1) { // Geel was als eerste
            s3.nabeurtQueue = [2]; // Alleen Rood (Wit had zijn beurt al)
        } else if (activeIndex === 2) { // Rood was als eerste
            s3.nabeurtQueue = []; // Niemand meer, Rood wint direct
        }
    }

    // 3. Bepaal wie er nu aan de beurt is
    if (s3.nabeurtQueue.length > 0) {
        // We zitten in de nabeurt-fase: haal de volgende speler uit de wachtrij
        s3.activeIndex = s3.nabeurtQueue.shift(); // Haalt de eerste uit de array
        console.log(`➡️ Nabeurt: volgende speler is index ${s3.activeIndex}`);
        
        // Als de wachtrij nu leeg is, is de match na deze beurt voorbij
        if (s3.nabeurtQueue.length === 0) {
            // We markeren de match als beëindigd, maar laten de speler eerst zijn beurt maken
            // (De daadwerkelijke 'matchEnded' check doen we na hun beurt, of we doen het nu en ze spelen hun laatste beurt)
            // Laten we het simpel houden: als de queue leeg is, is dit de allerlaatste beurt van de match.
        }
    } else if (s3.firstToTarget !== null) {
        // De wachtrij was al leeg, en iemand had al gewonnen. Match is nu echt voorbij.
        s3.matchEnded = true;
        console.log("🏁 Match beëindigd!");
    } else {
        // Normale wissel (nog niemand heeft het target gehaald)
        s3.activeIndex = (s3.activeIndex + 1) % 3;
    }

    // Reset de huidige reeks voor de volgende speler
    s3.currentRun = 0;

    window.update3PlayerUI();
    
    // 4. Als de match net is geëindigd, trigger de eindafhandeling
    if (s3.matchEnded) {
        setTimeout(() => window.end3PlayerMatch(), 500);
    }
};

/* =========================================================================
   HELPER: BEURTENLIJST RENDEREN VOOR 3 SPELERS (COMPETITIE-STIJL)
   ========================================================================= */
const render3PTurnsList = (turns, highest) => {
    if (!turns || turns.length === 0) {
        return '<div style="text-align:center;color:#7f8c8d;padding:15px;font-size:0.85em;">Nog geen beurten</div>';
    }
    
    const minBeurten = 56; // Zelfde als competitie
    const totalToShow = Math.max(minBeurten, turns.length);
    const highestVal = highest || 0;
    
    let html = '';
    
    for (let i = 1; i <= totalToShow; i++) {
        const isPlayed = i <= turns.length;
        let scoreDisplay = '−';
        let classes = 'turn-row';
        
        if (isPlayed) {
            const score = turns[i - 1];
            
            if (score === 0) {
                scoreDisplay = '-';
                classes += ' played zero-turn';
            } else {
                scoreDisplay = score;
                classes += ' played';
                
                if (score === highestVal && highestVal > 0) {
                    classes += ' highest-series';
                }
            }
            
            if (i === turns.length && score !== highestVal) {
                classes += ' latest-turn';
            }
        } else {
            classes += ' pending';
        }
        
        // Compacte layout voor smalle kolom
        html += `<div class="${classes}"><span>B${i}: ${scoreDisplay}</span></div>`;
    }
    return html;
};


/* =========================================================================
   UI UPDATEN: MET STATISTIEKEN, BEURTENLIJST, NAAM, TARGET EN HUIDIG LOGICA
   ========================================================================= */
// Hulpfunctie om namen af te korten (bijv. "Alain AUREAU" -> "Alain A.")
const formatShortName = (fullName) => {
    if (!fullName) return "Onbekend";
    const parts = fullName.trim().split(' ');
    if (parts.length >= 2) {
        return `${parts[0]} ${parts[1].charAt(0)}.`;
    }
    return parts[0]; // Als er maar 1 naam is
};

window.update3PlayerUI = function() {
    const fm = state.friendlyMatch;
    if (!fm || !fm.state3p) return;
    
    const s3 = fm.state3p;
    const colorNames = ['WIT', 'GEEL', 'ROOD'];

    // 1. Update de middenknop
    const turnIndicator = document.getElementById('friendly3p-turn-indicator');
    if (turnIndicator) {
        let turnText = `BEURT: ${colorNames[s3.activeIndex]}`;
        let turnColor = s3.activeIndex === 0 ? '#ffffff' : (s3.activeIndex === 1 ? '#f1c40f' : '#e74c3c');
        
        if (s3.firstToTarget !== null && !s3.matchEnded) {
            turnText += ' ⚠️ NABEURT';
            turnColor = '#ffcc00';
        } else if (s3.matchEnded) {
            turnText = 'MATCH VOORBIJ';
            turnColor = '#e74c3c';
        }

        turnIndicator.textContent = turnText;
        turnIndicator.style.color = turnColor;
    }

    // 2. Update de 3 kolommen (inclusief NAAM, TARGET, stats en beurtenlijst)
    s3.players.forEach((player, index) => {
        const nameEl = document.getElementById(`friendly3p-name${index + 1}`);
        const targetEl = document.getElementById(`friendly3p-target${index + 1}`);
        const currentEl = document.getElementById(`friendly3p-current${index + 1}`);
        const totalEl = document.getElementById(`friendly3p-total${index + 1}`);
        const col = document.getElementById(`friendlyP3Col${index + 1}`);

        if (nameEl && targetEl && currentEl && totalEl && col) {
            // Naam en Target updaten
            nameEl.textContent = formatShortName(player.name);
            targetEl.textContent = player.target;

            // ✅ NIEUW: HUIDIG alleen tonen voor de actieve speler
            const currentItem = currentEl.parentElement;
            
            if (index === s3.activeIndex && !s3.matchEnded) {
                // Speler is aan de beurt: toon de score en maak het blokje opvallend
                currentEl.textContent = s3.currentRun;
                if (currentItem) currentItem.classList.add('active-run');
            } else {
                // Speler is NIET aan de beurt: toon een streepje en verwijder de opmaak
                currentEl.textContent = '-';
                if (currentItem) currentItem.classList.remove('active-run');
            }

            // Totaal updaten
            totalEl.textContent = player.total;

            // Active player highlight op de kolom
            if (index === s3.activeIndex && !s3.matchEnded) {
                col.classList.add('active-player');
            } else {
                col.classList.remove('active-player');
            }

            // Statistieken berekenen
            const mainPlayer = state.players ? state.players.find(p => p.name === player.name) : null;
            const tsg = mainPlayer ? (mainPlayer.tsg || mainPlayer.fixedTSG || '−') : '−';
            const avg = player.turns.length > 0 ? (player.total / player.turns.length).toFixed(2).replace('.', ',') : "0,00";

            // HTML genereren voor Stats en Beurten (met classes voor grote cijfers)
            const statsHtml = `
                <div class="stats3p-grid">
                    <div class="stats3p-item">
                        <div class="stats3p-label">Gem.</div>
                        <div class="stats3p-value">${avg}</div>
                    </div>
                    <div class="stats3p-item">
                        <div class="stats3p-label">Hoogste</div>
                        <div class="stats3p-value">${player.highest}</div>
                    </div>
                    <div class="stats3p-item">
                        <div class="stats3p-label">TSG</div>
                        <div class="stats3p-value">${tsg}</div>
                    </div>
                </div>
            `;

            const turnsHtml = `
                <div class="turns-scroll-container">
                    <div class="turns-list">${render3PTurnsList(player.turns, player.highest)}</div>
                </div>
            `;

            // Vervang de placeholders door de echte content
            let statsPlaceholder = col.querySelector('.col-stats-placeholder');
            let turnsPlaceholder = col.querySelector('.col-turns-placeholder');
            
            if (statsPlaceholder) {
                statsPlaceholder.style.padding = '0';
                statsPlaceholder.style.background = 'transparent';
                statsPlaceholder.innerHTML = statsHtml;
            }
            if (turnsPlaceholder) {
                turnsPlaceholder.style.padding = '0';
                turnsPlaceholder.style.background = 'transparent';
                turnsPlaceholder.innerHTML = turnsHtml;
            }
        }
    });
};
// 5. MATCH EINDE AFHANDELING → GA NAAR SAMENVATTING
window.end3PlayerMatch = function() {
    const fm = state.friendlyMatch;
    const s3 = fm.state3p;
    
    // Bepaal winnaar voor de log
    let winnerName = "Onbekend";
    if (s3.firstToTarget !== null) {
        winnerName = s3.players[s3.firstToTarget].name;
    }
    
    console.log(`🏁 MATCH VOORBIJ! Winnaar: ${winnerName}`);
    
    // Navigeer naar de samenvatting pagina
    setTimeout(() => {
        window.show3PlayerSummary();
    }, 500);
};


/* =========================================================================
   PAGINA 15 (3 SPELERS): SAMENVATTING RENDEREN
   ========================================================================= */

// 1. Render de samenvatting met alle data
window.render3PlayerSummary = function() {
    const fm = state.friendlyMatch;
    if (!fm || !fm.state3p) return;
    
    const s3 = fm.state3p;
    const colorNames = ['WIT', 'GEEL', 'ROOD'];
    
    // Bepaal winnaar
    let winnerName = "Onbekend";
    let winnerIndex = -1;
    if (s3.firstToTarget !== null) {
        winnerName = s3.players[s3.firstToTarget].name;
        winnerIndex = s3.firstToTarget;
    }
    
    // Update header
    document.getElementById('summary3p-winnerName').textContent = winnerName;
    
    // Update subtitle op basis van hoe de match eindigde
    const subtitle = document.getElementById('summary3p-subtitle');
    if (s3.firstToTarget === 2) {
        subtitle.textContent = '(Rood haalde als eerste het target - directe winst)';
    } else {
        subtitle.textContent = '(Eerste speler die het target haalde)';
    }
    
    // Update de 3 kolommen
    s3.players.forEach((player, index) => {
        const idx = index + 1;
        
        // Naam
        document.getElementById(`summary3p-name${idx}`).textContent = player.name;
        
        // Statistieken
        document.getElementById(`summary3p-score${idx}`).textContent = player.total;
        document.getElementById(`summary3p-turns${idx}`).textContent = player.turns.length;
        document.getElementById(`summary3p-highest${idx}`).textContent = player.highest;
        
        const avg = player.turns.length > 0 ? (player.total / player.turns.length).toFixed(2).replace('.', ',') : "0,00";
        document.getElementById(`summary3p-avg${idx}`).textContent = avg;
        
        document.getElementById(`summary3p-target${idx}`).textContent = player.target;
        
        // TSG ophalen
        const mainPlayer = state.players ? state.players.find(p => p.name === player.name) : null;
        const tsg = mainPlayer ? (mainPlayer.tsg || mainPlayer.fixedTSG || '−') : '−';
        document.getElementById(`summary3p-tsg${idx}`).textContent = tsg;
        
        // Beurtenlijst renderen
        const turnsListEl = document.getElementById(`summary3p-turnsList${idx}`);
        turnsListEl.innerHTML = render3PTurnsListSummary(player.turns, player.highest);
        
        // Winnaar highlight
        const col = turnsListEl.closest('.summary3p-col');
        if (index === winnerIndex) {
            col.classList.add('winner-col');
        } else {
            col.classList.remove('winner-col');
        }
    });
};

// 2. Navigeer naar de samenvatting
window.show3PlayerSummary = function() {
    // ✅ VERBERG ALLE PAGINA'S EN RUIM OP
    document.querySelectorAll('.page').forEach(p => {
        p.classList.remove('active');
        p.classList.remove('hidden'); // ✅ Ruim .hidden op
        p.style.display = ''; // ✅ Wis inline display
    });
    
    // ✅ TOON SAMENVATTING
    const summaryPage = document.getElementById('page15-3player-summary');
    if (summaryPage) {
        summaryPage.classList.add('active');
        summaryPage.classList.remove('hidden'); // ✅ Voor het geval die er is
        summaryPage.style.display = ''; // ✅ Wis inline display
        state.currentPage = 15;
        window.render3PlayerSummary();
    }
};

// 3. Terug naar hoofdmenu
window.backToHomeFrom3PlayerSummary = function() {
    // Reset states
    state.friendlyMatch = null;
    window.last3pState = null;
    
    // ✅ VERBERG ALLE PAGINA'S EN RUIM OP
    document.querySelectorAll('.page').forEach(p => {
        p.classList.remove('active');
        p.classList.remove('hidden'); // ✅ Ruim .hidden op
        p.style.display = ''; // ✅ Wis inline display
    });
    
    // ✅ TOON PAGINA 1
    const page1 = document.getElementById('page1');
    if (page1) {
        page1.classList.add('active');
        page1.classList.remove('hidden'); // ✅ Voor het geval die er is
        page1.style.display = ''; // ✅ Wis inline display
        state.currentPage = 1;
        
        if (typeof window.resetPage1State === 'function') {
            window.resetPage1State();
        }
    }
};

/* =========================================================================
   3-SPELERS: UNDO FUNCTIE
   ========================================================================= */
window.undo3PlayerAction = function() {
    if (window.last3pState && window.last3pState.state3p) {
        console.log("↩️ Undo actie uitgevoerd!");
        
        // Herstel de 3-speler state naar de opgeslagen momentopname
        state.friendlyMatch.state3p = JSON.parse(JSON.stringify(window.last3pState.state3p));
        
        // Wis de opgeslagen state (zodat je niet oneindig ver terug kunt gaan, wat bugs voorkomt)
        window.last3pState = null;
        
        // Update het scherm met de herstelde data
        window.update3PlayerUI();
    } else {
        console.log("⚠️ Niets om ongedaan te maken (geen vorige staat gevonden).");
    }
};

/* =========================================================================
   HELPER: BEURTENLIJST RENDEREN VOOR SAMENVATTING (COMPACTE GRID)
   ========================================================================= */
const render3PTurnsListSummary = (turns, highest) => {
    if (!turns || turns.length === 0) {
        return '<div style="text-align:center;color:#7f8c8d;padding:15px;font-size:0.85em;">Nog geen beurten</div>';
    }
    
    const minBeurten = 12;
    const totalToShow = Math.max(minBeurten, turns.length);
    const highestVal = highest || 0;
    
    // ✅ FIX: Flex-wrap zodat blokjes naast elkaar staan en automatisch naar de volgende regel springen
    let html = '<div style="display: flex; flex-wrap: wrap; gap: 5px; justify-content: center; padding: 5px;">';
    
    for (let i = 1; i <= totalToShow; i++) {
        const isPlayed = i <= turns.length;
        let scoreDisplay = '−';
        let classes = 'turn-row-summary';
        
        if (isPlayed) {
            const score = turns[i - 1];
            if (score === 0) {
                scoreDisplay = '-';
                classes += ' played zero-turn';
            } else {
                scoreDisplay = score;
                classes += ' played';
                if (score === highestVal && highestVal > 0) {
                    classes += ' highest-series';
                }
            }
            if (i === turns.length && score !== highestVal) {
                classes += ' latest-turn';
            }
        } else {
            classes += ' pending';
        }
        
        // ✅ FIX: min-width zodat ze een vaste blokjes-vorm hebben
        html += `<div class="${classes}" style="min-width: 45px; padding: 5px 2px; border-radius: 6px; text-align: center;">
                    <div style="font-size: 0.65rem; opacity: 0.7; text-transform: uppercase; line-height: 1;">B${i}</div>
                    <div style="font-size: 1.1rem; font-weight: 700; line-height: 1.2;">${scoreDisplay}</div>
                 </div>`;
    }
    return html + '</div>';
};

// ==========================================
// 📱 QR CODE VOOR VRIENDSCHAPPELIJKE MATCH
// ==========================================

let qrPollingInterval = null;
let qrSessionId = null;

/**
 * Open de QR code pagina en genereer een QR code
 */
window.openFriendlyQRPage = async function() {
    console.log("📱 Open QR code pagina voor vriendschappelijke match");
    
    // Reset state
    qrSessionId = null;
    if (qrPollingInterval) {
        clearInterval(qrPollingInterval);
        qrPollingInterval = null;
    }
    
    // Toon de pagina
    showPage('pageFriendlyQR');
    
    // Update status
    document.getElementById('qrStatus').innerHTML = '⏳ QR code genereren...';
    document.getElementById('qrCodeDisplay').innerHTML = '<div style="color: #7f8c8d;">⏳ Laden...</div>';
    
    try {
        // 1. Maak nieuwe sessie aan op PythonAnywhere
        const response = await serverFetch('/api/friendly-setup/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        
        if (!response.ok) {
            throw new Error(`Server fout: ${response.status}`);
        }
        
        const data = await response.json();
        qrSessionId = data.session_id;
        
        console.log(`✅ Sessie aangemaakt: ${qrSessionId}`);
        console.log(`⏰ Vervalt op: ${data.expires_at}`);
        
        // 2. Toon session info (debug)
        document.getElementById('qrSessionInfo').innerHTML = `
            Sessie: ${qrSessionId.substring(0, 8)}...<br>
            Geldig tot: ${data.expires_at}
        `;
        
        // 3. Genereer QR code
        console.log('🎯 Stap 3: QR code genereren...');
        const qrUrl = serverUrl(`/friendly-setup/${qrSessionId}`);
        console.log('📱 QR URL:', qrUrl);
        
        const qrDisplay = document.getElementById('qrCodeDisplay');
        console.log('📦 qrDisplay element:', qrDisplay);
        
        if (!qrDisplay) {
            console.error('❌ qrDisplay element niet gevonden!');
            return;
        }
        
        // Maak een div element voor de QR code
        qrDisplay.innerHTML = '<div id="qrcode"></div>';
        console.log('✅ Div element aangemaakt');
        
        const qrElement = document.getElementById('qrcode');
        console.log('📦 qrElement:', qrElement);
        
        // Genereer QR code met qrcodejs library
        console.log('🔍 QRCode type:', typeof QRCode);
        console.log('🔍 QRCode.CorrectLevel:', QRCode.CorrectLevel);
        
        try {
            new QRCode(qrElement, {
                text: qrUrl,
                width: 280,
                height: 280,
                colorDark: '#000000',
                colorLight: '#ffffff',
                correctLevel: QRCode.CorrectLevel.H
            });
            console.log('✅ QR code gegenereerd!');
        } catch (error) {
            console.error('❌ Fout bij genereren QR code:', error);
        }
                
        // 4. Update status
        document.getElementById('qrStatus').innerHTML = '📱 Scan de QR code met je GSM';
        
        // 5. Start polling (check elke 2 seconden)
        startQRPolling();
        
    } catch (error) {
        console.error('❌ Fout bij genereren QR code:', error);
        document.getElementById('qrStatus').innerHTML = '❌ Fout bij genereren QR code';
        document.getElementById('qrCodeDisplay').innerHTML = `
            <div style="color: #e74c3c; padding: 20px;">
                <p style="font-size: 1.1rem; margin-bottom: 10px;">❌ Kan geen verbinding maken met de server</p>
                <p style="font-size: 0.9rem; color: #7f8c8d;">Check je internetverbinding en probeer opnieuw</p>
            </div>
        `;
    }
};

/**
 * Start polling om te checken of de match setup compleet is
 */
function startQRPolling() {
    console.log('🔄 Start polling voor match setup...');
    
    qrPollingInterval = setInterval(async () => {
        if (!qrSessionId) return;
        
        try {
            const response = await serverFetch(`/api/friendly-setup/status/${qrSessionId}`);
            const data = await response.json();
            
            if (data.status === 'completed') {
                console.log('✅ Match setup compleet!', data);
                
                // Stop polling
                clearInterval(qrPollingInterval);
                qrPollingInterval = null;
                
                // Update status
                document.getElementById('qrStatus').innerHTML = '✅ Match data ontvangen! Starten...';
                
                // Start de match met de ontvangen data
                setTimeout(() => {
                    startMatchFromQRData(data);
                }, 1000);
                
            } else if (data.status === 'expired') {
                console.log('⏰ Sessie verlopen');
                clearInterval(qrPollingInterval);
                qrPollingInterval = null;
                document.getElementById('qrStatus').innerHTML = '⏰ Sessie verlopen. Genereer een nieuwe QR code.';
                
            } else if (data.status === 'waiting') {
                // Nog steeds wachten - update status met animatie
                const dots = '.'.repeat((Math.floor(Date.now() / 500) % 3) + 1);
                document.getElementById('qrStatus').innerHTML = `📱 Wachten op invoer${dots}`;
            }
            
        } catch (error) {
            console.error('❌ Polling fout:', error);
        }
        
    }, 2000); // Elke 2 seconden
}

/**
 * Start de match met de data van de QR code setup
 */
function startMatchFromQRData(data) {
    console.log('🚀 Start match met QR data:', data);
    
    // Zet de data om naar het formaat dat de score app verwacht
    state.friendlyMatch = {
        numPlayers: data.num_players,
        gameType: data.game_type,
        players: {},
        teams: data.teams || null,
        orders: data.orders || null,
        colorAssignments: data.color_assignments || null,
        whiteBallOwner: data.white_ball ? parseInt(data.white_ball) : null
    };
    
    // Zet spelers om naar het juiste formaat
    data.players.forEach((player, index) => {
        let echteTsg = 0;
        if (!player.isGuest && player.club_id) {
            const gevonden = state.players.find(p => String(p.id) === String(player.club_id));
            if (gevonden && gevonden.tsg) {
                echteTsg = parseFloat(String(gevonden.tsg).replace(',', '.')) || 0;
            }
        }
        state.friendlyMatch.players[index + 1] = {
            name: player.name,
            target: player.target || 20,
            average: echteTsg,
            isGuest: player.isGuest || false
        };
    });
    
    console.log('✅ Friendly match state gezet:', state.friendlyMatch);
    
    // ✅ GEBRUIK DE BESTAANDE FUNCTIE die de swap logica al bevat!
    window.startFriendlyMatchFromBallSelection();
}


/**
 * Toggle QR code sectie op basis van state
 */
function toggleQRSection() {
    const qrSection = document.getElementById('qrCodeSection');
    if (!qrSection) return;
    
    // Check of er spelers zijn geselecteerd in de state
    const hasPlayers = state.friendlyMatch && state.friendlyMatch.numPlayers;
    
    if (hasPlayers) {
        qrSection.style.display = 'none';
        console.log('📱 QR sectie verborgen (spelers geselecteerd)');
    } else {
        qrSection.style.display = 'block';
        console.log('📱 QR sectie getoond (geen spelers)');
    }
}


// ==========================================
// 🎀 DAMES-AVOND: live wedstrijd starten
// ==========================================
// De code voor de speciale competities (één code voor allemaal) komt van de planner (Clubinstellingen). Zonder code is de knop verborgen.
function speciaalPin() { return String(window.speciaalCode || ''); }

window.startSpecialeCompetitie = function() {
    if (!speciaalPin()) return;
    let pinInput = '';
    let speciaalDigitIndex = 0;
    const overlay = document.createElement('div');
    overlay.id = 'speciaalPinOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(26,26,46,0.97);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;color:#fff;text-align:center;';
    overlay.innerHTML = `
        <div style="font-size:3rem;">👑</div>
        <h2 style="margin:0;">Code speciale competitie</h2>
        <div id="speciaalPinDisplay" style="font-size:2.2rem;letter-spacing:12px;font-weight:900;min-height:1.2em;"></div>
        <div id="speciaalDigits" style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;max-width:400px;"></div>
        <div id="speciaalPinError" style="color:#e74c3c;font-weight:bold;min-height:1.5em;"></div>
<button id="speciaalPinAnnuleerBtn" style="background:#64748b;color:white;border:none;padding:10px 20px;border-radius:8px;cursor:pointer;margin-top:10px;">Annuleren</button>
    `;
    document.body.appendChild(overlay);
    document.getElementById('speciaalPinAnnuleerBtn').onclick = () => { document.removeEventListener('keydown', speciaalKeydownHandler, true); overlay.remove(); };

    let digitIdx = 0;
    function renderSpeciaalDigits() {
        const container = document.getElementById('speciaalDigits');
        container.innerHTML = '';
        for (let d = 0; d <= 9; d++) {
            const btn = document.createElement('button');
            btn.textContent = d;
            btn.style.cssText = 'width:50px;height:50px;font-size:1.3rem;font-weight:900;border-radius:10px;border:3px solid ' +
                (d === digitIdx ? '#ec4899' : '#34495e') + ';background:' +
                (d === digitIdx ? '#ec4899' : '#2c3e50') + ';color:#fff;cursor:pointer;';
            btn.onclick = () => { digitIdx = d; addSpeciaalDigit(); };
            container.appendChild(btn);
        }
        document.getElementById('speciaalPinDisplay').textContent = '●'.repeat(pinInput.length) + '_'.repeat(Math.max(0, speciaalPin().length - pinInput.length));

        // ✅ NIEUW: "Annuleren"-knop visueel markeren als hij de focus heeft
        const annuleerBtn = document.getElementById('speciaalPinAnnuleerBtn');
        if (annuleerBtn) annuleerBtn.style.outline = (digitIdx === 10) ? '3px solid #ec4899' : 'none';
    }

    function speciaalKeydownHandler(e) {
        if (!document.getElementById('speciaalPinOverlay')) return;
        // ✅ NIEUW: 11 posities (0-9 + "Annuleren" op positie 10)
        if (e.key === 'PageUp') {
            e.preventDefault(); e.stopImmediatePropagation();
            speciaalDigitIndex = (speciaalDigitIndex + 1) % 11;
            digitIdx = speciaalDigitIndex;
            renderSpeciaalDigits();
        } else if (e.key === 'PageDown') {
            e.preventDefault(); e.stopImmediatePropagation();
            speciaalDigitIndex = (speciaalDigitIndex - 1 + 11) % 11;
            digitIdx = speciaalDigitIndex;
            renderSpeciaalDigits();
        } else if (e.key === 'Tab') {
            e.preventDefault(); e.stopImmediatePropagation();
            digitIdx = speciaalDigitIndex;
            if (digitIdx === 10) {
                document.getElementById('speciaalPinAnnuleerBtn').click();
            } else {
                addSpeciaalDigit();
            }
        }
    }
    document.addEventListener('keydown', speciaalKeydownHandler, true);

    function addSpeciaalDigit() {
        pinInput += String(digitIdx);
        document.getElementById('speciaalPinError').textContent = '';
        if (pinInput.length >= speciaalPin().length) {
            if (pinInput === speciaalPin()) {
                overlay.remove();
                document.removeEventListener('keydown', speciaalKeydownHandler, true);
                window.kiesSpecialeCompetitie();
                return;   // het invoerscherm bestaat niet meer: niet opnieuw tekenen
            } else {
                pinInput = '';
                document.getElementById('speciaalPinError').textContent = '❌ Foute code';
            }
        }
        renderSpeciaalDigits();
    }

    renderSpeciaalDigits();
};
window.toonSpecialeSpelersKeuze = async function(competitie) {
    const res = await serverFetch('/api/dames/spelers-en-paren?competitie=' + encodeURIComponent(competitie || ''));
    const data = await res.json();
    const spelers = data.spelers;
    const gespeeldeParen = new Set(data.gespeelde_paren);
    const bezigeParen = new Set(data.bezig_paren || []);      // koppels die nu aan een andere tafel bezig zijn

    let gekozen = [];

    const overlay = document.createElement('div');
    overlay.id = 'speciaalKeuzeOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99998;background:#1a1a2e;display:flex;flex-direction:column;align-items:center;padding:20px;color:#fff;overflow-y:auto;';
    overlay.innerHTML = `
        <h2 style="margin:10px 0;">👑 ${competitie} — kies 2 spelers</h2>
        <div id="speciaalSpelersLijst" style="display:flex;flex-direction:column;gap:8px;width:100%;max-width:400px;"></div>
        <button id="speciaalStartBtn" disabled style="margin-top:20px;background:#22c55e;color:white;border:none;padding:14px 24px;border-radius:10px;font-weight:700;font-size:1.1rem;cursor:pointer;opacity:0.5;">▶️ Match starten</button>
            <button id="speciaalAnnuleerBtn" style="margin-top:10px;background:#64748b;color:white;border:none;padding:10px 20px;border-radius:8px;cursor:pointer;">Annuleren</button>
    `;
    document.body.appendChild(overlay);
    document.getElementById('speciaalAnnuleerBtn').onclick = () => { document.removeEventListener('keydown', speciaalKeuzeKeydownHandler, true); overlay.remove(); };

    const lijstEl = document.getElementById('speciaalSpelersLijst');
    const speciaalButtons = [];
    spelers.forEach(s => {
        const btn = document.createElement('button');
        btn.textContent = s.name;
        btn.dataset.clubId = s.club_id;
        btn.style.cssText = 'padding:18px;border-radius:8px;border:2px solid #34495e;background:#2c3e50;color:#fff;font-weight:600;cursor:pointer;text-align:left;font-size:1.3rem;';
        btn.onclick = () => toggleSpeler(s, btn);
        lijstEl.appendChild(btn);
        speciaalButtons.push(btn);
    });

    // ✅ NIEUW: presenter-navigatie door de lijst (PageUp/PageDown), Tab om
    // te (de)selecteren, en op de "Match starten"-knop navigeren om te
    // bevestigen zodra 2 geldige speelsters gekozen zijn.
    let speciaalFocusIndex = 0;
    function updateSpeciaalFocusStyle() {
        speciaalButtons.forEach((b, i) => {
            b.style.outline = (i === speciaalFocusIndex) ? '3px solid #ec4899' : 'none';
        });
        const startBtn = document.getElementById('speciaalStartBtn');
        const annuleerBtn = document.getElementById('speciaalAnnuleerBtn');
        startBtn.style.outline = (speciaalFocusIndex === speciaalButtons.length) ? '3px solid #ec4899' : 'none';
        if (annuleerBtn) annuleerBtn.style.outline = (speciaalFocusIndex === speciaalButtons.length + 1) ? '3px solid #ec4899' : 'none';
    }
    function speciaalKeuzeKeydownHandler(e) {
        if (!document.getElementById('speciaalKeuzeOverlay')) return;
        const maxIndex = speciaalButtons.length + 1;
        if (e.key === 'PageDown') {
            e.preventDefault(); e.stopImmediatePropagation();
            speciaalFocusIndex = Math.min(speciaalFocusIndex + 1, maxIndex);
            updateSpeciaalFocusStyle();
        } else if (e.key === 'PageUp') {
            e.preventDefault(); e.stopImmediatePropagation();
            speciaalFocusIndex = Math.max(speciaalFocusIndex - 1, 0);
            updateSpeciaalFocusStyle();
        } else if (e.key === 'Tab') {
            e.preventDefault(); e.stopImmediatePropagation();
            if (speciaalFocusIndex === speciaalButtons.length) {
                document.getElementById('speciaalStartBtn').click();
            } else if (speciaalFocusIndex === speciaalButtons.length + 1) {
                document.getElementById('speciaalAnnuleerBtn').click();
            } else {
                speciaalButtons[speciaalFocusIndex].click();
            }
        }
    }
    document.addEventListener('keydown', speciaalKeuzeKeydownHandler, true);
    updateSpeciaalFocusStyle();

    function heeftAlGespeeld(cid1, cid2) {
        return gespeeldeParen.has(`${cid1}_${cid2}`);
    }
    function isBezig(cid1, cid2) {
        return bezigeParen.has(`${cid1}_${cid2}`);
    }

    function toggleSpeler(speler, btn) {
        const idx = gekozen.findIndex(g => g.club_id === speler.club_id);
        if (idx >= 0) {
            gekozen.splice(idx, 1);
            btn.style.background = '#2c3e50';
            btn.style.borderColor = '#34495e';
        } else {
            if (gekozen.length >= 2) return;
            gekozen.push(speler);
            btn.style.background = '#ec4899';
            btn.style.borderColor = '#ec4899';
        }
        updateStartKnop();
    }

    function updateStartKnop() {
        const startBtn = document.getElementById('speciaalStartBtn');
        const errorDiv = document.getElementById('speciaalKeuzeError');
        if (errorDiv) errorDiv.remove();

        if (gekozen.length === 2) {
            const alGespeeld = heeftAlGespeeld(gekozen[0].club_id, gekozen[1].club_id);
            const bezig = !alGespeeld && isBezig(gekozen[0].club_id, gekozen[1].club_id);
            if (alGespeeld || bezig) {
                startBtn.disabled = true;
                startBtn.style.opacity = '0.5';
                const err = document.createElement('div');
                err.id = 'speciaalKeuzeError';
                err.textContent = bezig ? '⚠️ Deze twee spelen nu al een match aan een andere tafel!' : '⚠️ Deze twee speelden al tegen elkaar!';
                err.style.cssText = 'color:#f87171;font-weight:700;margin-top:10px;';
                overlay.insertBefore(err, document.getElementById('speciaalStartBtn'));
            } else {
                startBtn.disabled = false;
                startBtn.style.opacity = '1';
            }
        } else {
            startBtn.disabled = true;
            startBtn.style.opacity = '0.5';
        }
    }

    document.getElementById('speciaalStartBtn').onclick = async () => {
        if (gekozen.length !== 2) return;
        const [s1, s2] = gekozen;
        const clubIds = [s1.club_id, s2.club_id].sort((a, b) => a - b);
        const matchId = `${clubIds[0]}-${clubIds[1]}`;
        // Op het moment van starten nog eens bij de planner nagaan of dit koppel niet net aan een andere tafel is begonnen
        const bezigElders = await window.matchClaimen(matchId);
        if (bezigElders) { window.meldBezig(bezigElders); return; }
        document.removeEventListener('keydown', speciaalKeuzeKeydownHandler, true);

        state.currentMatch = {
            id: matchId,
            date: new Date().toISOString().split('T')[0],
            time: '',
            table: 1,
            eerste: s1.name,
            tweede: s2.name,
            referee: null,
            eerste_club_id: parseInt(s1.club_id),
            tweede_club_id: parseInt(s2.club_id),
            eersteDoel: window.speciaalSpel(competitie).doel || window.GEEN_DOEL,       // het doel van deze competitie (planner), standaard 20; zonder doel een doel dat nooit bereikt wordt
            tweedeDoel: window.speciaalSpel(competitie).doel || window.GEEN_DOEL,
            discipline: competitie,
            cat: 0,
            match_type: 'Regular',
            completed: false,
            whitePlayer: null,
            witScore: 0,
            geelScore: 0,
            witTurns: [],
            geelTurns: [],
            witHighest: 0,
            geelHighest: 0,
            synced_at: new Date().toISOString()
        };
        state.selectedWhitePlayer = null;
        overlay.remove();
        window.showPage(4);
    };
};



// Na de code: welke speciale competitie? Heeft de club er maar één, dan meteen de spelers kiezen; anders eerst de competitie kiezen.
window.kiesSpecialeCompetitie = function() {
    const lijst = window.speciaalLijst();
    if (lijst.length === 0) return;
    if (lijst.length === 1) { window.toonSpecialeSpelersKeuze(lijst[0]); return; }
    const overlay = document.createElement('div');
    overlay.id = 'speciaalKeuzeOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99998;background:#1a1a2e;display:flex;flex-direction:column;align-items:center;padding:20px;color:#fff;overflow-y:auto;';
    overlay.innerHTML = '<h2 style="margin:10px 0;">👑 Welke speciale competitie?</h2><div id="speciaalKeuzeLijst" style="display:flex;flex-direction:column;gap:8px;width:100%;max-width:400px;"></div>' +
        '<button id="speciaalKeuzeAnnuleer" style="margin-top:20px;background:#64748b;color:white;border:none;padding:14px 24px;border-radius:10px;font-weight:700;font-size:1rem;cursor:pointer;">Annuleren</button>';
    document.body.appendChild(overlay);
    const knoppen = [];
    const sluit = () => { document.removeEventListener('keydown', toets, true); overlay.remove(); };
    lijst.forEach(naam => {
        const b = document.createElement('button');
        b.textContent = '👑 ' + naam; b.dataset.competitie = naam;
        b.style.cssText = 'padding:18px;border-radius:8px;border:2px solid #34495e;background:#2c3e50;color:#fff;font-weight:600;cursor:pointer;text-align:left;font-size:1.1rem;';
        b.onclick = () => { sluit(); window.toonSpecialeSpelersKeuze(naam); };
        document.getElementById('speciaalKeuzeLijst').appendChild(b); knoppen.push(b);
    });
    const annuleer = document.getElementById('speciaalKeuzeAnnuleer'); annuleer.onclick = sluit;
    knoppen.push(annuleer);
    let idx = 0;
    const toon = () => knoppen.forEach((b, i) => { b.style.outline = i === idx ? '3px solid #ec4899' : 'none'; });
    // presenter: PageDown/PageUp door de lijst, Tab kiest
    function toets(e) {
        if (!document.getElementById('speciaalKeuzeOverlay')) return;
        if (e.key === 'PageDown') { e.preventDefault(); e.stopImmediatePropagation(); idx = Math.min(idx + 1, knoppen.length - 1); toon(); }
        else if (e.key === 'PageUp') { e.preventDefault(); e.stopImmediatePropagation(); idx = Math.max(idx - 1, 0); toon(); }
        else if (e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); knoppen[idx].click(); }
    }
    document.addEventListener('keydown', toets, true);
    toon();
};

// ==========================================
// 🔑 QR-CODE VOOR INLOG (activatie zonder e-mail)
// ==========================================
window.showQRInlogKeuze = function() {
    let zoekTimeout = null;
    const overlay = document.createElement('div');
    overlay.id = 'qrInlogOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99998;background:#1a1a2e;display:flex;flex-direction:column;align-items:center;padding:20px;color:#fff;overflow-y:auto;';
    overlay.innerHTML = `
        <h2 style="margin:10px 0;">🔑 QR code voor inlog</h2>
        <input type="text" id="qrInlogZoek" placeholder="Naam van de speler..." style="padding:12px;border-radius:8px;border:none;width:100%;max-width:400px;font-size:1.1rem;margin-bottom:15px;">
        <div id="qrInlogResultaten" style="display:flex;flex-direction:column;gap:8px;width:100%;max-width:400px;"></div>
        <div id="qrInlogWeergave" style="margin-top:20px;text-align:center;"></div>
        <button onclick="document.getElementById('qrInlogOverlay').remove()" style="margin-top:20px;background:#64748b;color:white;border:none;padding:10px 20px;border-radius:8px;cursor:pointer;">Sluiten</button>
    `;
    document.body.appendChild(overlay);

    document.getElementById('qrInlogZoek').addEventListener('input', function() {
        clearTimeout(zoekTimeout);
        const zoekterm = this.value.trim().toLowerCase();
        const resultatenEl = document.getElementById('qrInlogResultaten');
        if (zoekterm.length < 2) {
            resultatenEl.innerHTML = '';
            return;
        }
        zoekTimeout = setTimeout(() => {
            const gevonden = (state.players || []).filter(p =>
                p.name && p.name.toLowerCase().includes(zoekterm)
            );
            // ✅ Uniek maken op naam (een speler kan meerdere disciplines/rijen hebben)
            const uniekeNamen = {};
            gevonden.forEach(p => { uniekeNamen[p.name] = p; });

            resultatenEl.innerHTML = '';
            Object.values(uniekeNamen).forEach(p => {
                const btn = document.createElement('button');
                btn.textContent = p.name;
                btn.style.cssText = 'padding:12px;border-radius:8px;border:2px solid #34495e;background:#2c3e50;color:#fff;font-weight:600;cursor:pointer;text-align:left;';
                btn.onclick = () => genereerQRVoorSpeler(p);
                resultatenEl.appendChild(btn);
            });
        }, 300);
    });

    async function genereerQRVoorSpeler(speler) {
        const weergaveEl = document.getElementById('qrInlogWeergave');
        weergaveEl.innerHTML = '⏳ Bezig...';
        try {
            const res = await serverFetch('/api/genereer-setup-token', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({user_id: speler.user_id})
            });
            const data = await res.json();
            if (data.error) {
                weergaveEl.innerHTML = `❌ ${data.error}`;
                return;
            }
            weergaveEl.innerHTML = `<p style="font-weight:700;margin-bottom:10px;">${data.naam}</p><div id="qrInlogCode"></div><p style="font-size:0.9rem;color:#94a3b8;margin-top:10px;">Laat de speler deze code scannen met zijn/haar eigen GSM</p>`;
            new QRCode(document.getElementById('qrInlogCode'), {
                text: data.setup_url,
                width: 250,
                height: 250,
                colorDark: '#000000',
                colorLight: '#ffffff',
                correctLevel: QRCode.CorrectLevel.H
            });
        } catch (e) {
            weergaveEl.innerHTML = '❌ Er ging iets mis, probeer opnieuw.';
        }
    }
};


window.updateAltCurrentInputDisplay = function() {
    const altInputEl = document.getElementById('altCurrentInput');
    const altRestEl = document.getElementById('altCurrentInputRest');
    if (!altInputEl || !altRestEl || !state.currentMatch) return;

    const p = state.currentPlayer === 1 ? state.wit : state.geel;
    const nogTeMaken = Math.max(0, p.target - p.score - state.currentInput);

    altInputEl.firstChild.textContent = state.currentInput;
    altRestEl.textContent = `/${nogTeMaken}`;

    // ✅ NIEUW: de totaalscore van de SPELENDE speler live meetellen met het
    // huidige, nog niet bevestigde cijfer — de andere kant blijft ongewijzigd
    // (die toont nog steeds enkel zijn eigen, laatst bevestigde score).
    const liveTotaal = p.score + state.currentInput;
    const scoreElId = state.currentPlayer === 1 ? 'altP1Score' : 'altP2Score';
    const scoreEl = document.getElementById(scoreElId);
    if (scoreEl) {
        scoreEl.innerHTML = `${liveTotaal}<span class="alt-score-target">/${p.target}</span>`;
    }

    window.updateAltProgressBar(state.currentPlayer, liveTotaal, p.target);

    const nogTeMakenVoorKleur = p.target - liveTotaal;
    altInputEl.classList.remove('alt-input-bijna', 'alt-input-gehaald');
    if (nogTeMakenVoorKleur <= 0) {
        altInputEl.classList.add('alt-input-gehaald');
    } else if (nogTeMakenVoorKleur <= 5) {
        altInputEl.classList.add('alt-input-bijna');
    }
};

window.updateAltProgressBar = function(playerNum, score, target) {
    const barId = playerNum === 1 ? 'altP1Progress' : 'altP2Progress';
    const bar = document.getElementById(barId);
    if (!bar || target <= 0) return;

    const nogTeMaken = target - score;
    const pct = Math.min(100, (score / target) * 100);

    bar.style.width = `${pct}%`;
    bar.classList.remove('alt-progress-bijna', 'alt-progress-gehaald');
    if (nogTeMaken <= 0) {
        bar.classList.add('alt-progress-gehaald');
    } else if (nogTeMaken <= 5) {
        bar.classList.add('alt-progress-bijna');
    }

    // ✅ NIEUW: percentage gecentreerd tonen, bovenop de balk.
    const pctElId = playerNum === 1 ? 'altP1ProgressPct' : 'altP2ProgressPct';
    const pctEl = document.getElementById(pctElId);
    if (pctEl) pctEl.textContent = `${Math.round(pct)}%`;
};


window.updateAltScoreboard = function() {
    if (!state.currentMatch) return;

    const getFirstName = (fullName) => (fullName || '').split(' ')[0];
    const getLastName = (fullName) => (fullName || '').split(' ').slice(1).join(' ');

    document.getElementById('altP1First').textContent = getFirstName(state.currentMatch.wit);
    document.getElementById('altP1Last').textContent = getLastName(state.currentMatch.wit);
    document.getElementById('altP2First').textContent = getFirstName(state.currentMatch.geel);
    document.getElementById('altP2Last').textContent = getLastName(state.currentMatch.geel);

    document.getElementById('altDiscipline').textContent = state.currentMatch.discipline || '';
    document.getElementById('altCategory').textContent = state.currentMatch.cat ? `Categorie ${state.currentMatch.cat}` : '';

    // ✅ FIX: beide kanten tonen nu hetzelfde, GEDEELDE state.turnNumber
    // (i.p.v. elk hun eigen, per-speler beurtNummer) — die liepen bewust
    // 1 stap op elkaar voor, wat hier, met beide zichtbaar naast elkaar,
    // verwarrend overkwam. Nu blijven beide kanten altijd exact gelijk.
    // ✅ NIEUW: Nabeurt-melding, gecentreerd in het midden, op dezelfde
    // hoogte als de beurtnummers — exact dezelfde 2 voorwaarden als op
    // pagina 5 (gewone nabeurt, en de Koning(in)sprijskamp-variant).
    const isKoningCatMatchAlt = state.currentMatch && (state.currentMatch.cat === 'heren' || state.currentMatch.cat === 'dames');
    const isWhiteAlt = (state.currentPlayer === 1 && state.wit.isWhite) || (state.currentPlayer === 2 && state.geel.isWhite);
    const currentBeurtAlt = state.currentPlayer === 1 ? state.wit.beurtNummer : state.geel.beurtNummer;
    const altNabeurtEl = document.getElementById('altNabeurt');
    if (altNabeurtEl) {
        if (state.isNabeurt || (isKoningCatMatchAlt && !isWhiteAlt && currentBeurtAlt === 15)) {
            altNabeurtEl.textContent = '⚠️ NABEURT';
        } else {
            altNabeurtEl.textContent = '';
        }
    }

    document.getElementById('altP1Turns').textContent = state.turnNumber;
    // ✅ FIX: beurtNummer van speler 2 toont eigenlijk al de VOLGENDE,
    // aankomende beurt (verhoogd net na het afronden van zijn vorige beurt).
    // Zolang hij niet aan de beurt is (gedimd), tonen we daarom 1 minder —
    // de laatst voltooide beurt, consistent met wat speler 1 op dat moment toont.
    document.getElementById('altP2Turns').textContent = state.currentPlayer === 2
        ? state.geel.beurtNummer
        : state.geel.beurtNummer - 1;

    document.getElementById('altP1Score').innerHTML = `${state.wit.score}<span class="alt-score-target">/${state.wit.target}</span>`;
    document.getElementById('altP2Score').innerHTML = `${state.geel.score}<span class="alt-score-target">/${state.geel.target}</span>`;

    document.getElementById('altP1Highest').textContent = state.wit.highestSeries;
    document.getElementById('altP2Highest').textContent = state.geel.highestSeries;

    document.getElementById('altP1TSG').textContent = state.wit.fixedTSG || '';
    document.getElementById('altP2TSG').textContent = state.geel.fixedTSG || '';

    const gem1 = state.wit.turns.length > 0 ? (state.wit.score / state.wit.turns.length).toFixed(3) : '0.000';
    const gem2 = state.geel.turns.length > 0 ? (state.geel.score / state.geel.turns.length).toFixed(3) : '0.000';
    document.getElementById('altP1Gem').textContent = gem1;
    document.getElementById('altP2Gem').textContent = gem2;

    window.updateAltProgressBar(1, state.wit.score, state.wit.target);
    window.updateAltProgressBar(2, state.geel.score, state.geel.target);

    // ✅ NIEUW: het middelste veld toont altijd "[huidig]/[nog te maken]",
    // voor de speler die momenteel aan de beurt is — "nog te maken" wordt
    // LIVE herberekend (doel min bevestigde score min huidig, nog niet
    // bevestigd cijfer), en daalt dus mee terwijl er binnen de beurt
    // gescoord wordt.
    window.updateAltCurrentInputDisplay();

    // ✅ NIEUW: de kant die NIET aan de beurt is, dimmen — voor extra
    // duidelijkheid wie er momenteel speelt.
    const witKolommen = document.querySelectorAll('.alt-col-white');
    const geelKolommen = document.querySelectorAll('.alt-col-yellow');
    witKolommen.forEach(el => el.classList.toggle('alt-dimmed', state.currentPlayer !== 1));
    geelKolommen.forEach(el => el.classList.toggle('alt-dimmed', state.currentPlayer !== 2));
};

// ✅ NIEUW: niet-blokkerende melding, in plaats van de browser-eigen alert()
// — die vereist een muisklik om weg te klikken, wat onmogelijk is met enkel
// een presenter (geen muis/aanraking beschikbaar). Verdwijnt na een paar
// seconden vanzelf.
function toonTijdelijkeMelding(tekst, kleur = '#1e293b') {
    let el = document.getElementById('tijdelijkeMeldingBox');
    if (!el) {
        el = document.createElement('div');
        el.id = 'tijdelijkeMeldingBox';
        el.style.cssText = `
            position: fixed; top: 20px; left: 50%; transform: translateX(-50%);
            background: white; border: 3px solid ${kleur}; color: ${kleur};
            padding: 16px 24px; border-radius: 10px; font-size: 1.1rem;
            font-weight: 700; z-index: 99999; box-shadow: 0 4px 20px rgba(0,0,0,0.3);
            max-width: 90vw; text-align: center;
        `;
        document.body.appendChild(el);
    }
    el.style.borderColor = kleur;
    el.style.color = kleur;
    el.textContent = tekst;
    el.style.display = 'block';

    clearTimeout(el._verbergTimer);
    el._verbergTimer = setTimeout(() => {
        el.style.display = 'none';
    }, 3000);
}

function toonVerkeerdeModusPopup() {
    let el = document.getElementById('verkeerdeModusPopup');
    if (!el) {
        el = document.createElement('div');
        el.id = 'verkeerdeModusPopup';
        el.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(0,0,0,0.85); z-index: 999999;
            display: flex; align-items: center; justify-content: center;
            padding: 20px; box-sizing: border-box;
        `;
        el.innerHTML = `
            <div style="background:white; border-radius:16px; padding:30px; max-width:500px; text-align:center;">
                <div style="font-size:3rem; margin-bottom:10px;">⚠️</div>
                <div style="font-size:1.3rem; font-weight:700; color:#1e293b; margin-bottom:15px;">
                    De afstandsbediening staat in de verkeerde modus
                </div>
                <div style="font-size:1.1rem; color:#475569;">
                    Houd pijltje-omhoog en pijltje-omlaag <b>samen</b> ingedrukt tot het blauwe lampje knippert.
                </div>
                <div style="font-size:1rem; color:#1e293b; font-weight:600; margin-top:12px;">
                    Klik daarna op pijltje omhoog. Als deze pop-up niet verdwijnt, herhaal tot deze verdwijnt met pijltje omhoog.
                </div>
            </div>
        `;
        document.body.appendChild(el);
    }
    el.style.display = 'flex';
}


// Het kleine label in de koptekst van een match: afkorting of symbool + categorie/niveau (bv. VS-2, 🏆-Iron, 👑).
window.headerBadge = function(match) {
    const disc = ((match && match.discipline) || "").toLowerCase();
    const cat = (match && match.cat) || "?";
    let abbr = "??";
    let klasse = "";
    if (cat === 'heren' || cat === 'dames') {                // Koning(in)sprijskamp: een kroontje, zonder niveau erachter
        abbr = "👑"; klasse = "badge-vs";
    } else if (disc === 'tornooi') {                          // een gewoon tornooi: een bekertje en het niveau (Iron, Bronze, ...), geen "??"
        abbr = "🏆"; klasse = "badge-vs";
    } else if (window.isSpeciaal(disc)) {
        abbr = window.disciplineAfkorting(window.speciaalNaam(disc));
        klasse = window.disciplineBadgeKlasse(window.speciaalNaam(disc));
    } else if (window.isGewoneDiscipline(disc)) {            // elke discipline van de club (de lijst komt van de planner)
        const naam = window.disciplineVanSleutel(disc);
        abbr = window.disciplineAfkorting(naam);
        klasse = window.disciplineBadgeKlasse(naam);
    }
    const tekst = (cat === 'heren' || cat === 'dames') ? abbr : `${abbr}-${cat}`;
    return { abbr: abbr, klasse: klasse, tekst: tekst };
};


// Is deze match al aan een andere tafel bezig? De planner controleert dat én geeft de match meteen aan deze tafel (20 minuten, of tot de eerste beurt).
// Geeft false (vrij), een object {tafel} (bezig aan een andere tafel) of null (planner niet bereikbaar of geen duidelijk antwoord: dan blokkeren we niet, spelen moet kunnen).
window.matchClaimen = async function(matchId) {
    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 4000);
        const r = await serverFetch('/api/match-claim', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ match_id: String(matchId) }), signal: ctrl.signal
        });
        clearTimeout(t);
        if (!r.ok) return null;
        const d = await r.json();
        return (d && d.bezig === true) ? { tafel: d.tafel || '' } : false;
    } catch (e) {
        return null;
    }
};

window.meldBezig = function(d) {
    toonTijdelijkeMelding('⚠️ Deze match wordt al gespeeld aan een andere tafel' + (d && d.tafel ? ' (' + d.tafel + ')' : '') + '.', '#dc2626');
};
