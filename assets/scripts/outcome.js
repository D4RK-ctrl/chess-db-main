util.checkAuth();
util.checkSessionAndProceed();

let playerData = [];
let tournamentData = [];

async function loadPlayersAndTournaments() {
    // Players
    const { data: players, error: playerErr } = await client
        .from('players')
        .select('id, name, scaler_rating');

    if (playerErr) return console.error('Player fetch error:', playerErr);

    playerData = players;
    playerNames = players.map(p => p.name);

    const datalist = document.getElementById('player-list');
    datalist.innerHTML = '';
    players.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.name;
        datalist.appendChild(opt);
    });

    // Tournaments
    const { data: tournaments, error: tourErr } = await client
        .from('tournaments')
        .select('id, name');

    if (tourErr) return console.error('Tournament fetch error:', tourErr);
    tournamentData = tournaments;

    const tlist = document.getElementById('tournament-list');
    tlist.innerHTML = '';
    tournaments.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.name;
        tlist.appendChild(opt);
    });
}

loadPlayersAndTournaments();



async function saveResults() {
    const time_format = document.getElementById('timeFormat').value.trim();
    const format = document.getElementById('matchFormat').value;
    const match_type = document.getElementById('matchType').value;

    const isNewTournament = document.getElementById('isNewTournament').checked;
    const tournamentName = document.getElementById('tournamentInput').value.trim();
    let tournament_id = null;

    if (!tournamentName) {
        alert('Please enter/select a tournament name');
        return;
    }

    if (isNewTournament) {
        const { data: newTour, error } = await client
            .from('tournaments')
            .insert({ name: tournamentName })
            .select()
            .single();
        if (error) {
            console.error('Error creating tournament:', error);
            alert('Failed to create tournament');
            return;
        }
        tournament_id = newTour.id;
    } else {
        const existing = tournamentData.find(t => t.name === tournamentName);
        if (!existing) {
            alert('Tournament not found. Check the name or select "New Tournament".');
            return;
        }
        tournament_id = existing.id;
    }


    const round_id = parseInt(document.getElementById('roundId').value) || null;

    const { data: existingRound } = await client
        .from('tournament_rounds')
        .select('id')
        .eq('round_number', round_id)
        .eq('tournament_id', tournament_id)
        .maybeSingle();

    let round_id_value;
    if (!existingRound) {
        const { data: newRound, error: roundInsertError } = await client
            .from('tournament_rounds')
            .insert({
                round_number: round_id,
                tournament_id: tournament_id
            })
            .select()
            .single();

        if (roundInsertError) {
            alert("Failed to create round.");
            console.error(roundInsertError);
            return;
        }

        round_id_value = newRound.id;
    } else {
        round_id_value = existingRound.id;
    }


    // if (existingRound) {
    //     alert(`Round ${round_id} already exists for tournament ${tournamentName}.`);
    //     return;
    // }


    const rows = Array.from(document.querySelectorAll('#tableBody .row'));
    const matchesToInsert = [];
    const updatedPlayers = [];

    for (const row of rows) {
        const inputs = row.querySelectorAll('.player-input');
        const selects = row.querySelectorAll('select');
        const checkbox = row.querySelector('input[type="checkbox"]');

        const whiteName = inputs[0].value.trim();
        const blackName = inputs[1]?.value.trim() || null;

        const whiteId = parseInt(inputs[0].dataset.id);
        const blackId = blackName ? parseInt(inputs[1].dataset.id) : null;

        const outcome = selects[0].value;
        const isRated = checkbox.checked;

        if (!whiteId || (!blackId && outcome.indexOf('bye') === -1)) continue;

        const whitePlayer = playerData.find(p => p.id === whiteId);
        const blackPlayer = playerData.find(p => p.id === blackId);

        let whiteRatingBefore = whitePlayer?.scaler_rating ?? 1000;
        let blackRatingBefore = blackPlayer?.scaler_rating ?? 1000;

        let whiteRatingAfter = whiteRatingBefore;
        let blackRatingAfter = blackRatingBefore;


        const ratedOutcomes = ['1:0', '0:1', '1/2:1/2', '1/2:0', '0:1/2', '1:F', 'F:1'];

        if (isRated && blackId !== null && ratedOutcomes.includes(outcome)) {
            // Determine playerOutcome values
            let whiteScore = 0, blackScore = 0;
            switch (outcome) {
                case '1:0': whiteScore = 1; blackScore = 0; break;
                case '0:1': whiteScore = 0; blackScore = 1; break;
                case '1/2:1/2': whiteScore = 0.5; blackScore = 0.5; break;
                case '1/2:0': whiteScore = 0.5; blackScore = 0; break;
                case '0:1/2': whiteScore = 0; blackScore = 0.5; break;
                case '1:F': whiteScore = 1; blackScore = 0; break;
                case 'F:1': whiteScore = 0; blackScore = 1; break;
            }

            whiteRatingAfter = util.calculateNewRating(
                whiteRatingBefore,
                blackRatingBefore,
                whiteScore,
                (whitePlayer?.rated_matches_played ?? 0) + 1
            );

            blackRatingAfter = util.calculateNewRating(
                blackRatingBefore,
                whiteRatingBefore,
                blackScore,
                (blackPlayer?.rated_matches_played ?? 0) + 1
            );

            updatedPlayers.push({ id: whiteId, newRating: whiteRatingAfter });
            updatedPlayers.push({ id: blackId, newRating: blackRatingAfter });
        }
        

        matchesToInsert.push({
            round_id: round_id_value,
            white_player_id: whiteId,
            black_player_id: blackId,
            outcome: outcome,
            is_rated: isRated,
            format,
            match_type,
            time_format,
            white_rating_before: whiteRatingBefore,
            white_rating_after: whiteRatingAfter,
            black_rating_before: blackRatingBefore,
            black_rating_after: blackRatingAfter
        });
    }

    try {
        // Insert matches
        await client.from('matches').insert(matchesToInsert);

        // Update players' scaler_rating
        const uniquePlayerRatings = new Map();

        for (const player of updatedPlayers) {
            uniquePlayerRatings.set(player.id, player.newRating);  // latest wins
        }

        for (const [id, newRating] of uniquePlayerRatings.entries()) {
            await client.from('players').update({ scaler_rating: newRating }).eq('id', id);
        }

        // Refresh materialized view
        await client.rpc('refresh_full_player_stats_mat');
        alert("Matches and leaderboard updated successfully!");
    } catch (err) {
        console.error("Error during submission:", err);
        alert("An error occurred while submitting. Check console for details.");
    }



}





function createOutcomeOptions() {
    return `
        <option value="">Select Outcome</option>
        <option value="1:0">1 : 0</option>
        <option value="1/2:1/2">1/2 : 1/2</option>
        <option value="0:1">0 : 1</option>
        <option value="1/2:0">1/2 : 0</option>
        <option value="0:1/2">0 : 1/2</option>
        <option value="1:F">1 : F</option>
        <option value="F:1">F : 1</option>
        <option value="-:1">- : 1</option>
        <option value="1:-">1 : -</option>
        <option value="-:-">- : -</option>
      `;
}

function createByeOutcomeOptions() {
    return `
        <option value="">Select Outcome</option>
        <option value="no-point-bye">No Point Bye</option>
        <option value="half-point-bye">Half Point Bye</option>
        <option value="full-point-bye">Full Point Bye</option>
      `;
}

function generateCustomTable() {
    const n = parseInt(document.getElementById("totalPlayers").value);
    const tableBody = document.getElementById("tableBody");
    const datalist = document.getElementById("player-list");
    tableBody.innerHTML = "";
    datalist.innerHTML = "";

    if (isNaN(n) || n < 1) {
        alert("Please enter a valid number.");
        return;
    }

    // Fill datalist with player names

    const matchCount = Math.floor(n / 2);
    let rowNumber = 1;

    for (let i = 0; i < matchCount; i++) {
        const row = document.createElement("div");
        row.className = "row";

        const cell1 = createCell(rowNumber++);

        const whiteCell = createPlayerCell();
        const outcomeCell = createOutcomeCell(createOutcomeOptions());
        const blackCell = createPlayerCell();
        const toggleCell = createToggleCell();

        row.append(cell1, whiteCell, outcomeCell, blackCell, toggleCell);
        tableBody.appendChild(row);
    }

    if (n % 2 !== 0) {
        const byeRow = document.createElement("div");
        byeRow.className = "row";

        const cell1 = createCell(rowNumber++);
        const whiteCell = createPlayerCell();
        const outcomeCell = createOutcomeCell(createByeOutcomeOptions());
        const byeCell = document.createElement("div");
        const toggleCell = createToggleCell();

        byeCell.className = "cell";
        byeCell.innerText = "No opponent";

        byeRow.append(cell1, whiteCell, outcomeCell, byeCell, toggleCell);
        tableBody.appendChild(byeRow);
    }

    updateHighlights();
}

function createCell(text) {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.innerText = text;
    return cell;
}

function createPlayerCell() {
    const cell = document.createElement("div");
    cell.className = "cell";
    const input = document.createElement("input");
    input.type = "text";
    input.setAttribute("list", "player-list");
    input.classList.add("player-input");
    input.addEventListener("input", () => {
        updateHighlights();
        const matched = playerData.find(p => p.name.toLowerCase() === input.value.toLowerCase());
        if (matched) {
            input.dataset.id = matched.id;
        } else {
            delete input.dataset.id;
        }
    });
    cell.appendChild(input);
    return cell;
}

function createOutcomeCell(optionsHTML) {
    const cell = document.createElement("div");
    cell.className = "cell";
    const select = document.createElement("select");
    select.innerHTML = optionsHTML;
    select.addEventListener("change", () => {
        select.classList.toggle("highlighted", select.value !== "");
    });
    cell.appendChild(select);
    return cell;
}

function createToggleCell() {
    const cell = document.createElement("div");
    cell.className = "cell";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = true;

    cell.appendChild(checkbox);

    return cell;
}


function updateHighlights() {
    const usedNames = new Set();

    document.querySelectorAll(".player-input").forEach(input => {
        const trimmedValue = input.value.trim().toLowerCase();
        const isValid = playerNames.some(name => name.toLowerCase() === trimmedValue);

        // Only highlight if valid (case-insensitive)
        input.classList.toggle("highlighted", isValid);

        // Track used names using original name
        if (isValid) {
            const matchedName = playerNames.find(name => name.toLowerCase() === trimmedValue);
            usedNames.add(matchedName);
        }
    });

    // Update datalist to exclude used names
    const datalist = document.getElementById("player-list");
    datalist.innerHTML = "";
    playerNames.forEach(name => {
        if (!usedNames.has(name)) {
            const option = document.createElement("option");
            option.value = name;
            datalist.appendChild(option);
        }
    });
}
