async function fetchData() {
    const { data: players, error } = await client
        .from('full_player_stats_mat')  // use your view name here
        .select('*');

    if (error) {
        console.error('Supabase error:', error);
        return;
    }

    // Sort as per ranking formula
    players.sort((a, b) => {
        const aEffectiveWins = a.rated_wins + (a.rated_draws / 2);
        const bEffectiveWins = b.rated_wins + (b.rated_draws / 2);

        if (Math.floor(bEffectiveWins / 5) !== Math.floor(aEffectiveWins / 5)) return Math.floor(bEffectiveWins / 5) - Math.floor(aEffectiveWins / 5);
        if (b.scaler_rating !== a.scaler_rating) return b.scaler_rating - a.scaler_rating;
        return b.rated_matches_played - a.rated_matches_played;
    });

    const table = document.getElementById('player-table');
    const tableBody = table.querySelector('.table-body');

    tableBody.innerHTML = ''; // Clear existing

    players.forEach((player, index) => {
        const effectiveWins = player.rated_wins + (player.rated_draws / 2);

        const row = document.createElement('div');
        row.classList.add('row');

        row.innerHTML = `
            <div class="cell">${index + 1}</div> <!-- Rank -->
            <div class="cell">${player.name}</div>
            <div class="cell">${player.scaler_rating}</div>
            <div class="cell">${player.house ?? '-'}</div>
            <div class="cell">${(player.chesscom_rapid) ? ('<a href="https://www.chess.com/member/' + player.chesscom_id + '" target="_blank">' + player.chesscom_rapid + '</a>') : '-'}</div>
            <div class="cell">${(player.lichess_rapid) ? ('<a href="https://lichess.org/@/' + player.lichess_id + '" target="_blank">' + player.lichess_rapid + '</a>') : '-'}</div>
            <div class="cell">${player.rated_matches_played}</div>
            <div class="cell">${player.rated_wins}</div>
            <div class="cell">${effectiveWins}</div>
            `;

        tableBody.appendChild(row);
    });

    util.updateResultInfo();
}

fetchData();