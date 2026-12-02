// js/matches.js
async function fetchMatchesFromAPI() {
    const apiUrl = "/api/export/matches";
    
    try {
        console.log("🎯 START SYNC. Geselecteerde datum in app:", state.selectedDate);
        
        const matchList = document.getElementById('matchList');
        if (matchList) {
            matchList.innerHTML = `<div class="no-matches"><p>🔄 Eerst spelers synchroniseren...</p></div>`;
        }
        
        await fetchPlayersFromAPI(); 
        
        if (matchList) {
            matchList.innerHTML = `<div class="no-matches"><p>🔄 Nu matchen ophalen van planning app...</p></div>`;
        }

        const response = await serverFetch(apiUrl);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        
        const apiMatches = await response.json();
        console.log(`📥 ${apiMatches.length} matchen ontvangen van API`);
        
        // 🧹 STAP 1: HARDE CLEANUP VOOR DE GESELECTEERDE DATUM
        console.log(`🧹 Start cleanup voor datum: '${state.selectedDate}'`);
        const beforeCount = state.matches.filter(m => m.date === state.selectedDate && !m.completed).length;
        console.log(`   - Matchen voor deze datum vóór cleanup: ${beforeCount}`);
        
        // Verwijder ALLE niet-voltooide matchen die exact overeenkomen met de geselecteerde datum
        state.matches = state.matches.filter(m => {
            return m.date !== state.selectedDate || m.completed === true;
        });
        
        const afterCount = state.matches.filter(m => m.date === state.selectedDate && !m.completed).length;
        console.log(`   - Matchen voor deze datum ná cleanup: ${afterCount}`);
        
        if (beforeCount > 0 && afterCount === 0) {
            console.log("✅ Cleanup succesvol: oude matchen voor deze datum zijn verwijderd!");
        } else if (beforeCount > 0 && afterCount > 0) {
            console.warn("⚠️ LET OP: Sommige matchen zijn NIET verwijderd. Controleer datum-formaat!");
        }

        // 🏗️ STAP 2: Bouw de lijst opnieuw op met de verse data uit de API
        const newMatches = [];
        
        apiMatches.forEach(apiMatch => {
            // Alleen verwerken als de match overeenkomt met de geselecteerde datum
            // (De API stuurt soms alle toekomstige matchen, we filteren lokaal op de gekozen dag)
            if (apiMatch.match_date !== state.selectedDate) {
                return; 
            }

            const [p1Data, p2Data] = apiMatch.players;
            const refData = apiMatch.referee;
            
            const player1 = state.players.find(p => String(p.id) === String(p1Data.club_id));
            const player2 = state.players.find(p => String(p.id) === String(p2Data.club_id));
            
            const p1Name = player1 ? player1.name : `ONBEKEND (ID: ${p1Data.club_id})`;
            const p2Name = player2 ? player2.name : `ONBEKEND (ID: ${p2Data.club_id})`;
            const target1 = player1 ? player1.target : 0;
            const target2 = player2 ? player2.target : 0;
            
            let refName = null;
            if (refData && refData.club_id) {
                const referee = state.players.find(p => String(p.id) === String(refData.club_id));
                refName = referee ? referee.name : `Scheids (ID: ${refData.club_id})`;
            }
            
            const clubIds = [parseInt(p1Data.club_id), parseInt(p2Data.club_id)].sort((a, b) => a - b);
            const matchId = `${clubIds[0]}-${clubIds[1]}`;
            
            newMatches.push({
                id: matchId,
                date: apiMatch.match_date,
                time: apiMatch.match_time || '',
                table: apiMatch.table_nr || 1,
                eerste: p1Name,
                tweede: p2Name,
                referee: refName,
                eerste_club_id: parseInt(p1Data.club_id),
                tweede_club_id: parseInt(p2Data.club_id),
                eersteDoel: target1,
                tweedeDoel: target2,
                discipline: apiMatch.discipline,
                cat: window.leesCategorie(apiMatch.category),
                match_type: apiMatch.match_type || 'Regular',
                completed: false,
                whitePlayer: null,
                witScore: 0,
                geelScore: 0,
                witTurns: [],
                geelTurns: [],
                witHighest: 0,
                geelHighest: 0,
                synced_at: new Date().toISOString()
            });
        });
        
        if (newMatches.length > 0) {
            state.matches.push(...newMatches);
            console.log(`✅ ${newMatches.length} verse matchen toegevoegd voor ${state.selectedDate}`);
        } else {
            console.log(`ℹ️ Geen nieuwe matchen gevonden voor ${state.selectedDate} in de API.`);
        }
        
        // 💾 STAP 3: Altijd opslaan na een sync-actie
        saveStateToStorage();

        // ✅ NIEUW: haal ook tornooi-spelers en -matchen op voor dezelfde datum
        if (typeof window.fetchTournamentPlayersFromAPI === 'function') {
            await window.fetchTournamentPlayersFromAPI();
        }
        if (typeof window.fetchTournamentMatchesFromAPI === 'function') {
            await window.fetchTournamentMatchesFromAPI();
        }

        if (state.currentPage === 4) {
            loadFilteredMatches();
        } else if (state.currentPage === 7) {
            loadMatchesTabContent();
        }
        
        return true;
        
    } catch (error) {
        console.error('❌ Fout bij ophalen matchen:', error);
        return false;
    }
}

window.loadFilteredMatches = function() {
    const matchList = document.getElementById('matchList');
    const title = document.getElementById('matchListTitle');
    
    if (!matchList) return;

    const d = new Date(state.selectedDate);
    const days = ['Zondag', 'Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag'];
    const dayName = days[d.getDay()];
    const dateStr = `${d.getDate()}/${d.getMonth()+1}/${d.getFullYear()}`;
    
    if (title) title.textContent = `Matchen - ${dayName} ${dateStr}`;
    
    const filtered = state.matches.filter(m => m.date === state.selectedDate && !m.completed);
    
    if (filtered.length === 0) {
        matchList.innerHTML = `<div class="no-matches" style="font-size: 1.35rem; padding: 40px;"><p>Geen matchen gevonden voor ${dayName} ${dateStr}</p></div>`;
        window.matchListFocusIndex = 0;
        return;
    }
    
    // Groepeer op Tijd en Tafel
    const grouped = {};
    filtered.forEach(m => {
        const timeStr = m.time || "00:00";
        const tableNum = m.table || 1;
        const sortKey = `${timeStr}-${String(tableNum).padStart(2, '0')}`;
        
        if (!grouped[sortKey]) {
            grouped[sortKey] = {
                displayTitle: `Tafel ${tableNum} • ⏰ ${timeStr}`,
                matches: []
            };
        }
        grouped[sortKey].matches.push(m);
    });
    
    const sortedKeys = Object.keys(grouped).sort();
    
    let html = `<div class="matches-list-title" style="font-size: 2.0rem; margin-bottom: 30px; font-weight: bold; color: #ffffff; text-align: center;">${filtered.length} matchen voor ${dayName} ${dateStr}</div>`;
    
    sortedKeys.forEach(key => {
        const group = grouped[key];
        
        html += `<div style="margin-bottom: 40px; background: rgba(255,255,255,0.05); padding: 25px; border-radius: 15px; border-left: 6px solid #3498db;">`;
        html += `<h3 style="color: #f1c40f; margin: 0 0 25px 0; font-size: 2.0rem; border-bottom: 2px solid rgba(255,255,255,0.1); padding-bottom: 12px; text-align: center;">
                    ⚪🟡🔴 ${group.displayTitle} <span style="color: #95a5a6; font-size: 0.7em;">(${group.matches.length} matchen)</span>
                 </h3>`;
        
        html += `<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 35px;">`;
        
        group.matches.forEach(m => {
            const refLine = m.referee ? `<br>👔 Scheids: <strong>${m.referee}</strong>` : '';
            const discCatLine = `<br>⚪🟡🔴 <strong>${m.discipline} - Cat. ${m.cat}</strong>`;
            
            // ✅ CRUCIAAL: Aanhalingstekens rond '${m.id}' zodat de presenter dit correct kan lezen
            html += `<div class="match-card" onclick="window.selectMatch('${m.id}')" style="margin: 0; cursor: pointer; transition: all 0.3s ease; padding: 25px; border-radius: 15px; background: #34495e; border: 3px solid #2c3e50; box-shadow: 0 5px 15px rgba(0,0,0,0.3); text-align: left;" 
                onmouseover="this.style.transform='scale(1.02) translateY(-6px)'; this.style.borderColor='#00a8ff'; this.style.borderWidth='6px'; this.style.boxShadow='0 0 25px rgba(0, 168, 255, 0.5)'; this.style.background='#3d566e';" 
                onmouseout="this.style.transform='scale(1) translateY(0)'; this.style.borderColor='#2c3e50'; this.style.borderWidth='3px'; this.style.boxShadow='0 5px 15px rgba(0,0,0,0.3)'; this.style.background='#34495e';">
                
                <h3 style="font-size: 2.15rem; margin-bottom: 15px; line-height: 1.3; color: #ffffff; font-weight: 800;">
                    ${m.eerste} <span style="color:#f1c40f; font-size: 1.6rem; vertical-align: middle; margin: 0 8px;">⚔️</span><br>${m.tweede}
                </h3>
                <p class="match-info" style="font-size: 1.6rem; line-height: 1.5; margin: 0; color: #ecf0f1;">
                    🎯 <strong>${m.discipline} - Cat. ${m.cat}</strong> - <strong style="color: #ffffff; font-size: 1.8rem;">${m.eersteDoel} - ${m.tweedeDoel}</strong>
                    ${refLine}
                </p>
            </div>`;
        });
        
        html += `</div></div>`;
    });
    
    matchList.innerHTML = html;
    
    // ✅ Reset de focus index en highlight de eerste match voor de presenter
    window.matchListFocusIndex = 0;
    if (typeof window.highlightMatch === 'function') {
        window.highlightMatch(document.querySelectorAll('#matchList .match-card'));
    }
};


// ============================================
// MATCH SELECTIE
// ============================================
window.selectMatch = async function(id) {
    console.log("🎯 selectMatch aangeroepen met ID:", id);
    
    const idStr = String(id).trim();
    const match = state.matches.find(m => String(m.id).trim() === idStr);
    
    if (!match) {
        console.error("❌ Match NIET gevonden!");
        alert("Fout: Match niet gevonden.");
        return;
    }
    
    if (match.completed) {
        alert("Deze match is al voltooid.");
        return;
    }

    // Eerst bij de planner nagaan of deze match niet al aan een andere tafel bezig is (en ze meteen voor deze tafel vastleggen)
    const bezigElders = await window.matchClaimen(match.id);
    if (bezigElders) { window.meldBezig(bezigElders); return; }

    // ✅ NIEUW: tornooi-dubbeltje — start de bestaande 4-speler dubbeltje-motor
    // (bal-selectie pagina 13) i.p.v. de gewone 1-tegen-1-flow via pagina 4.
    if (match.isDubbelTournament) {
        window.startTournamentDubbelMatch(match);
        return;
    }
    
    if (typeof clearMatchBackup === 'function') clearMatchBackup();

    // Stel de match in
    state.currentMatch = match;
    state.selectedWhitePlayer = null;
    
    console.log("✅ Match ingesteld:", match);
    
    // Update titel op Pagina 4
    const titleEl = document.getElementById('matchTitleSelect');
    if (titleEl) {
        titleEl.textContent = `${match.eerste} ⚔️ ${match.tweede}`;
    }
    
    console.log("🚀 Doorsturen naar Pagina 4 (Kies Witte Bal)...");
    window.showPage(4); // <-- Dit stuurt naar de bal-selectie
};

function showMatchesTab(tab) {
    state.currentMatchesTab = tab;
    document.querySelectorAll('#matchesTabs .tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('#matchesTabContent .tab-content').forEach(c => c.classList.remove('active'));
    document.getElementById(`tab${tab.charAt(0).toUpperCase() + tab.slice(1)}`).classList.add('active');
    document.getElementById(`tabContent${tab.charAt(0).toUpperCase() + tab.slice(1)}`).classList.add('active');
    loadMatchesTabContent();
}

function loadMatchesTabContent() {
    updateTabBadges();
    if (state.currentMatchesTab === 'active') loadActiveMatches();
    else if (state.currentMatchesTab === 'completed') loadCompletedMatches();
}

function updateTabBadges() {
    document.getElementById('badgeActive').textContent = state.matches.filter(m => !m.completed).length;
    document.getElementById('badgeCompleted').textContent = state.matches.filter(m => m.completed).length;
}

function loadActiveMatches() {
    const container = document.getElementById('tabContentActive');
    const active = state.matches.filter(m => !m.completed);
    if (active.length === 0) { container.innerHTML = `<div class="no-matches"><p>Geen actieve matchen</p></div>`; return; }
    
    const byDate = {}; active.forEach(m => { if(!byDate[m.date]) byDate[m.date]=[]; byDate[m.date].push(m); });
    const sortedDates = Object.keys(byDate).sort((a,b) => new Date(b) - new Date(a));
    
    let html = `<div class="matches-list-title">Actieve Matchen (${active.length})</div><button class="clear-all-btn" onclick="clearAllActiveMatches()">🗑️ Alle Actieve Matchen Verwijderen</button><div style="margin-bottom: 20px;"></div>`;
    sortedDates.forEach(date => {
        html += `<div style="margin-bottom: 20px;"><h3 style="color: #3498db; border-bottom: 1px solid #34495e; padding-bottom: 5px;">📅 ${formatDateDisplay(date)} (${byDate[date].length} matchen)</h3>`;
        byDate[date].forEach(m => {
            html += `<div class="match-card" style="cursor: default;"><button class="delete-match-btn" onclick="deleteMatch(${m.id})" title="Verwijderen">×</button><h3>${m.discipline} - Cat. ${m.cat} <span class="status-badge status-pending">In afwachting</span></h3><p class="match-info"><strong>${m.eerste}</strong> vs <strong>${m.tweede}</strong><br>🎯 Te maken punten: ${m.eersteDoel} - ${m.tweedeDoel}<br>📅 Datum: ${formatDateDisplay(m.date)}</p><div class="match-actions"><button onclick="selectMatch(${m.id})" class="action-btn-small" style="background: #2ecc71;">▶️ Speel Match</button><button onclick="editMatch(${m.id})" class="action-btn-small" style="background: #3498db;">✏️ Bewerk</button></div></div>`;
        });
        html += `</div>`;
    });
    container.innerHTML = html;
}

function loadCompletedMatches() {
    const container = document.getElementById('tabContentCompleted');
    const completed = state.matches.filter(m => m.completed);
    if (completed.length === 0) { container.innerHTML = `<div class="no-matches"><p>Geen voltooide matchen</p></div>`; return; }
    
    const byDate = {}; completed.forEach(m => { if(!byDate[m.date]) byDate[m.date]=[]; byDate[m.date].push(m); });
    const sortedDates = Object.keys(byDate).sort((a,b) => new Date(b) - new Date(a));
    
    let html = `<div class="matches-list-title">Voltooide Matchen (${completed.length})</div><div style="margin-bottom: 20px; display: flex; gap: 10px; flex-wrap: wrap;"><button class="clear-all-btn" onclick="clearAllCompletedMatches()">🗑️ Alle Voltooide Matchen Verwijderen</button></div>`;
    sortedDates.forEach(date => {
        html += `<div style="margin-bottom: 20px;"><h3 style="color: #27ae60; border-bottom: 1px solid #34495e; padding-bottom: 5px;">📅 ${formatDateDisplay(date)} (${byDate[date].length} matchen)</h3>`;
        byDate[date].forEach(m => {
            // ✅ FIX: gebruik het opgeslagen winner-veld (correct gezet door endMatch,
            // óók voor Dames waar de winnaar op hoogste score wordt bepaald i.p.v. target).
            // Fallback voor oude matchen zonder winner-veld: Dames → hoogste score,
            // andere disciplines → wie zijn target haalde (de oude logica).
            let winner = m.winner;
            if (!winner) {
                if (window.isSpeciaal(m.discipline)) {
                    winner = m.witScore > m.geelScore ? m.wit : (m.geelScore > m.witScore ? m.geel : "Gelijk");
                } else {
                    winner = m.witScore >= m.witDoel ? m.wit : m.geel;
                }
            }
            html += `<div class="match-card completed" style="cursor: default;"><button class="delete-match-btn" onclick="deleteMatch(${m.id})" title="Verwijderen">×</button><h3>${m.discipline} - Cat. ${m.cat} <span class="status-badge status-completed">Voltooid</span></h3><p class="match-info"><strong>${m.wit}</strong> vs <strong>${m.geel}</strong><br>🎯 Te maken punten: ${m.witDoel} - ${m.geelDoel}<br>📊 Eindscore: ${m.witScore || 0} - ${m.geelScore || 0}<br>🏆 Winnaar: ${winner}<br>📅 Datum: ${formatDateDisplay(m.date)}</p></div>`;
        });
        html += `</div>`;
    });
    container.innerHTML = html;
}

function deleteMatch(matchId) {
    const idx = state.matches.findIndex(m => m.id === matchId);
    if (idx !== -1) {
        const m = state.matches[idx];
        if (confirm(`Match verwijderen?\n${m.wit} vs ${m.geel}`)) {
            state.matches.splice(idx, 1);
            saveStateToStorage(); 
            loadMatchesTabContent();
            if (state.currentPage === 4) loadFilteredMatches();
        }
    }
}

function clearAllActiveMatches() {
    const active = state.matches.filter(m => !m.completed);
    if (active.length === 0) return alert("Geen actieve matchen.");
    if (confirm(`ALLE ${active.length} actieve matchen verwijderen?`)) {
        state.matches = state.matches.filter(m => m.completed);
        saveStateToStorage(); loadMatchesTabContent();
    }
}

function clearAllCompletedMatches() {
    const completed = state.matches.filter(m => m.completed);
    if (completed.length === 0) return alert("Geen voltooide matchen.");
    if (confirm(`ALLE ${completed.length} voltooide matchen verwijderen?`)) {
        state.matches = state.matches.filter(m => !m.completed);
        saveStateToStorage(); loadMatchesTabContent();
    }
}

function editMatch(matchId) { selectMatch(matchId); }

// --- NIEUWE MATCH AANMAKEN ---
function createNewMatch() { showPage(9); }

function setupNewMatchPage() {
    document.getElementById('newMatchTitle').textContent = `Nieuwe Match - ${state.selectedGameType} - Cat. ${state.selectedCategory}`;
    document.getElementById('newMatchInfo').innerHTML = `Maak een nieuwe match aan voor:<br><strong>${formatDateDisplay(state.selectedDate)} - ${state.selectedGameType} - Categorie ${state.selectedCategory}</strong>`;
    state.newMatch = { player1: null, player2: null, target1: 0, target2: 0 };
    document.getElementById('player1Name').textContent = 'Niet geselecteerd';
    document.getElementById('player1Details').textContent = 'Klik om speler te selecteren';
    document.getElementById('player1Target').value = '';
    document.getElementById('player1Box').classList.remove('selected');
    document.getElementById('player2Name').textContent = 'Niet geselecteerd';
    document.getElementById('player2Details').textContent = 'Klik om speler te selecteren';
    document.getElementById('player2Target').value = '';
    document.getElementById('player2Box').classList.remove('selected');
    displayAvailablePlayers();
}

function displayAvailablePlayers() {
    const container = document.getElementById('availablePlayers');
    const available = state.players.filter(p => p.discipline.toLowerCase() === state.selectedGameType.toLowerCase() && p.category === state.selectedCategory);
    if (available.length === 0) {
        container.innerHTML = `<div style="text-align: center; padding: 20px; color: #95a5a6;"><p>Geen spelers gevonden voor ${state.selectedGameType} - Categorie ${state.selectedCategory}</p></div>`;
        return;
    }
    available.sort((a, b) => a.name.localeCompare(b.name));
    window.tempAvailablePlayers = available;
    let html = '<h3 style="margin-bottom: 15px; color: #ecf0f1;">Beschikbare spelers:</h3><div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px;">';
    available.forEach((p, idx) => {
        const isSelected = (state.newMatch.player1 && state.newMatch.player1.name === p.name) || (state.newMatch.player2 && state.newMatch.player2.name === p.name);
        html += `<div class="player-select-box ${isSelected ? 'selected' : ''}" onclick="selectAvailablePlayerByIndex(${idx})" style="${isSelected ? 'opacity: 0.6; cursor: not-allowed;' : ''}"><h3>${p.name}</h3><p>Categorie: ${p.category}</p><p>Standaard target: ${p.target}</p>${isSelected ? '<p style="color: #e74c3c; margin-top: 5px;">✓ Al geselecteerd</p>' : ''}</div>`;
    });
    html += '</div>';
    container.innerHTML = html;
}

function selectAvailablePlayerByIndex(playerIndex) {
    const available = window.tempAvailablePlayers || state.players.filter(p => p.discipline.toLowerCase() === state.selectedGameType.toLowerCase() && p.category === state.selectedCategory);
    if (playerIndex < 0 || playerIndex >= available.length) return;
    const p = available[playerIndex];
    let selectedPlayerNum = null;
    if (!state.newMatch.player1) selectedPlayerNum = 1;
    else if (!state.newMatch.player2 && state.newMatch.player1.name !== p.name) selectedPlayerNum = 2;
    else { alert("Speler is al geselecteerd of beide spelers zijn al geselecteerd."); return; }
    
    if (selectedPlayerNum === 1) {
        state.newMatch.player1 = p; state.newMatch.target1 = p.target;
        document.getElementById('player1Name').textContent = p.name;
        document.getElementById('player1Details').innerHTML = `Categorie: ${p.category}<br>Discipline: ${p.discipline}`;
        document.getElementById('player1Target').value = p.target;
        document.getElementById('player1Box').classList.add('selected');
    } else {
        state.newMatch.player2 = p; state.newMatch.target2 = p.target;
        document.getElementById('player2Name').textContent = p.name;
        document.getElementById('player2Details').innerHTML = `Categorie: ${p.category}<br>Discipline: ${p.discipline}`;
        document.getElementById('player2Target').value = p.target;
        document.getElementById('player2Box').classList.add('selected');
    }
    displayAvailablePlayers();
    validateTargets();
}

function selectPlayerForNewMatch(playerNum) {
    if (playerNum === 1 && state.newMatch.player1) { document.getElementById('player1Target').focus(); document.getElementById('player1Target').select(); }
    else if (playerNum === 2 && state.newMatch.player2) { document.getElementById('player2Target').focus(); document.getElementById('player2Target').select(); }
    else { document.getElementById('availablePlayers').scrollIntoView({ behavior: 'smooth' }); }
}

function validateTargets() {
    const t1 = document.getElementById('player1Target'), t2 = document.getElementById('player2Target');
    state.newMatch.target1 = parseInt(t1.value) || 0;
    state.newMatch.target2 = parseInt(t2.value) || 0;
    if (t1.value) { const v = parseInt(t1.value); if(v<1) t1.value=1; if(v>200) t1.value=200; state.newMatch.target1 = parseInt(t1.value); }
    if (t2.value) { const v = parseInt(t2.value); if(v<1) t2.value=1; if(v>200) t2.value=200; state.newMatch.target2 = parseInt(t2.value); }
    const canCreate = state.newMatch.player1 && state.newMatch.player2 && state.newMatch.target1 > 0 && state.newMatch.target2 > 0 && state.newMatch.player1.name !== state.newMatch.player2.name;
    const btn = document.getElementById('createMatchBtn');
    btn.disabled = !canCreate;
    btn.style.backgroundColor = canCreate ? '#2ecc71' : '#7f8c8d';
}

function createManualMatch() {
    if (!state.newMatch.player1 || !state.newMatch.player2) return alert("Selecteer eerst beide spelers!");
    if (state.newMatch.player1.name === state.newMatch.player2.name) return alert("Kies twee verschillende spelers!");
    if (state.newMatch.target1 <= 0 || state.newMatch.target2 <= 0) return alert("Vul geldige target punten in!");
    
    const newId = state.matches.length > 0 ? Math.max(...state.matches.map(m => m.id)) + 1 : 1;
    state.matches.push({
        id: newId, date: state.selectedDate, eerste: state.newMatch.player1.name, tweede: state.newMatch.player2.name,
        eersteDoel: state.newMatch.target1, tweedeDoel: state.newMatch.target2, discipline: state.selectedGameType, cat: state.selectedCategory,
        completed: false, whitePlayer: null, witScore: 0, geelScore: 0, witTurns: [], geelTurns: [], witHighest: 0, geelHighest: 0
    });
    saveStateToStorage();
    alert(`✅ Nieuwe match aangemaakt:\n${state.newMatch.player1.name} vs ${state.newMatch.player2.name}`);
    showPage(4);
}


/**
 * ✅ NIEUW: Haalt tornooi-matchen op voor de geselecteerde datum en voegt ze toe
 * aan state.matches, naast de gewone competitiematchen. Gebruikt de expliciete,
 * unieke match_id die de server meegeeft (bv. "T3M9") in plaats van er zelf een
 * te berekenen uit club_id's.
 */
window.fetchTournamentMatchesFromAPI = async function() {
    try {
        const response = await serverFetch("/api/tournament/export/matches");
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const apiMatches = await response.json();

        // Verwijder oude, nog niet voltooide tornooi-matchen voor deze datum (voorkomt duplicaten)
        state.matches = state.matches.filter(m => {
            const isTournament = m.discipline === 'Tornooi';
            return !(isTournament && m.date === state.selectedDate && !m.completed);
        });

        let added = 0;
        apiMatches.forEach(apiMatch => {
            if (apiMatch.match_date !== state.selectedDate) return;

            // ✅ NIEUW: tornooi-dubbeltje — 4 spelers in 2 teams i.p.v. 2 losse spelers.
            // Wordt apart gemarkeerd (isDubbelTournament) zodat selectMatch() straks
            // naar de bestaande 4-speler-motor kan sturen i.p.v. de gewone 1-tegen-1-flow.
            if (apiMatch.format === 'dubbel') {
                const team1Players = apiMatch.players.filter(p => p.team === 1);
                const team2Players = apiMatch.players.filter(p => p.team === 2);
                const lookupName = (cid) => {
                    const pl = state.players.find(p => String(p.id) === String(cid));
                    return pl ? pl.name : `ONBEKEND (ID: ${cid})`;
                };
                const team1Names = team1Players.map(p => lookupName(p.club_id)).join(' & ');
                const team2Names = team2Players.map(p => lookupName(p.club_id)).join(' & ');

                state.matches.push({
                    id: apiMatch.match_id,
                    date: apiMatch.match_date,
                    time: apiMatch.match_time || '',
                    table: apiMatch.table_nr || 1,
                    eerste: team1Names,
                    tweede: team2Names,
                    referee: null,
                    discipline: apiMatch.discipline,
                    cat: apiMatch.category,
                    match_type: apiMatch.match_type || 'Speler',
                    isDubbelTournament: true,
                    dubbelTeams: {
                        team1: team1Players.map(p => ({ club_id: parseInt(p.club_id), name: lookupName(p.club_id) })),
                        team2: team2Players.map(p => ({ club_id: parseInt(p.club_id), name: lookupName(p.club_id) }))
                    },
                    completed: false,
                    eersteDoel: window.spelDoel('dubbeltje'), tweedeDoel: window.spelDoel('dubbeltje'),
                    witScore: 0, geelScore: 0,
                    witTurns: [], geelTurns: [],
                    witHighest: 0, geelHighest: 0,
                    synced_at: new Date().toISOString()
                });
                added++;
                return;
            }

            const [p1Data, p2Data] = apiMatch.players;
            const player1 = state.players.find(p => String(p.id) === String(p1Data.club_id));
            const player2 = state.players.find(p => String(p.id) === String(p2Data.club_id));

            state.matches.push({
                id: apiMatch.match_id,
                date: apiMatch.match_date,
                time: apiMatch.match_time || '',
                table: apiMatch.table_nr || 1,
                eerste: player1 ? player1.name : `ONBEKEND (ID: ${p1Data.club_id})`,
                tweede: player2 ? player2.name : `ONBEKEND (ID: ${p2Data.club_id})`,
                referee: null,
                eerste_club_id: parseInt(p1Data.club_id),
                tweede_club_id: parseInt(p2Data.club_id),
                eersteDoel: player1 ? player1.target : 0,
                tweedeDoel: player2 ? player2.target : 0,
                discipline: apiMatch.discipline,
                cat: apiMatch.category,
                match_type: apiMatch.match_type || 'Speler',
                completed: false,
                whitePlayer: null,
                witScore: 0, geelScore: 0,
                witTurns: [], geelTurns: [],
                witHighest: 0, geelHighest: 0,
                synced_at: new Date().toISOString()
            });
            added++;
        });

        if (added > 0) {
            saveStateToStorage();
            console.log(`✅ ${added} tornooi-match(en) toegevoegd voor ${state.selectedDate}`);
        }

        if (state.currentPage === 4) loadFilteredMatches();
        else if (state.currentPage === 7) loadMatchesTabContent();
    } catch (error) {
        console.warn("⚠️ Kon tornooi-matchen niet ophalen:", error);
    }
};

/**
 * ✅ NIEUW: Start een tornooi-dubbeltje-match. Bouwt state.friendlyMatch op
 * (exact zoals bij een vriendschappelijke 4-speler dubbeltje-partij) en
 * bewaart een koppeling terug naar de tornooi-match (tournamentMatchId +
 * de echte club_id's), zodat de uitslag straks kan teruggestuurd worden
 * naar /api/tournament/match-result (dat bouwen we in de volgende stap).
 */
window.startTournamentDubbelMatch = function(match) {
    const t1 = match.dubbelTeams.team1;
    const t2 = match.dubbelTeams.team2;

    state.friendlyMatch = {
        numPlayers: 4,
        gameType: 'dubbeltje',
        players: {
            1: { name: t1[0].name, target: window.spelDoel('dubbeltje'), average: 0 },
            2: { name: t1[1].name, target: window.spelDoel('dubbeltje'), average: 0 },
            3: { name: t2[0].name, target: window.spelDoel('dubbeltje'), average: 0 },
            4: { name: t2[1].name, target: window.spelDoel('dubbeltje'), average: 0 }
        },
        teams: { 1: 1, 2: 1, 3: 2, 4: 2 },
        orders: { 1: 1, 2: 2, 3: 1, 4: 2 },
        tournamentMatchId: match.id,
        tournamentClubIds: { 1: t1[0].club_id, 2: t1[1].club_id, 3: t2[0].club_id, 4: t2[1].club_id }
    };

    if (typeof window.prepareFriendlyBallSelection === 'function') {
        window.prepareFriendlyBallSelection();
    }
    window.showPage(13);
    // Eerst per team de volgorde laten bepalen (presenter), dan pas de bal kiezen
    window.toonTeamVolgordeOverlay();
};

/**
 * Tornooi-dubbeltje: de spelers bepalen per team wie eerst speelt, vóór de
 * witte-bal-keuze. Volledig scherm, bediend met de presenter.
 * Pijltjes = wisselen, vierkantje = klaar/volgende, lang omhoog = een stap terug.
 */
window.toonTeamVolgordeOverlay = function() {
    const fm = state.friendlyMatch;
    if (!fm || fm.numPlayers !== 4) return;

    let team = 1;
    let laatsteTab = 0;

    const overlay = document.createElement('div');
    overlay.id = 'teamVolgordeOverlay';
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:#1e293b;z-index:99998;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;';
    document.body.appendChild(overlay);

    function namen() {
        return Object.keys(fm.players)
            .filter(p => fm.teams[p] === team)
            .sort((a, b) => fm.orders[a] - fm.orders[b])
            .map(p => fm.players[p].name);
    }

    function teken() {
        const [eerste, tweede] = namen();
        overlay.innerHTML = `
            <div style="background:white;border-radius:20px;padding:40px 50px;max-width:1100px;width:100%;text-align:center;">
                <div style="font-size:2rem;color:#64748b;font-weight:700;">Team ${team} van 2: wie speelt eerst?</div>
                <div style="font-size:3.4rem;font-weight:900;color:#1e293b;margin:25px 0 10px;">1️⃣ ${eerste}</div>
                <div style="font-size:3.4rem;font-weight:900;color:#1e293b;margin-bottom:30px;">2️⃣ ${tweede}</div>
                <div style="background:#f1f5f9;border:3px solid #00d2d3;border-radius:12px;padding:18px 24px;font-size:1.6rem;font-weight:700;color:#1e293b;line-height:1.6;">
                    Pijltjes = wissel de volgorde<br>
                    ⚠️ Vierkantje = klaar, volgende ❗❗❗<br>
                    Pijl omhoog lang inhouden = één stap terug
                </div>
            </div>`;
    }

    function sluit() {
        document.removeEventListener('keydown', handler, true);
        overlay.remove();
    }

    function handler(e) {
        if (e.key === 'PageUp' || e.key === 'PageDown') {
            e.preventDefault(); e.stopImmediatePropagation();
            if (typeof window.toggleTeamOrder === 'function') window.toggleTeamOrder(team);
            teken();
        } else if (e.key === 'Tab') {
            e.preventDefault(); e.stopImmediatePropagation();
            const nu = Date.now();
            if (nu - laatsteTab < 500) return;
            laatsteTab = nu;
            if (team === 1) {
                team = 2;
                teken();
            } else {
                sluit();
                // Teamnamen op de ballen opnieuw opbouwen met de gekozen volgorde
                if (typeof window.prepareFriendlyBallSelection === 'function') window.prepareFriendlyBallSelection();
            }
        } else if (e.key === 'F5' || e.key === 'Escape') {
            // Lang omhoog op de presenter: een stap terug, in team 1 naar het hoofdmenu
            e.preventDefault(); e.stopImmediatePropagation();
            if (team === 2) {
                team = 1;
                teken();
            } else {
                sluit();
                window.showPage(1);
            }
        }
    }

    document.addEventListener('keydown', handler, true);
    teken();
};
