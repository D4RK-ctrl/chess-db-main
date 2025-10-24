async function getRapidRating(username) {
    try {
        const res = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(username)}/stats`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const stats = await res.json();
        return stats.chess_rapid?.last?.rating ?? null;
    } catch (error) {
        console.error('Error fetching rating for', username, error);
        return null;
    }
}

async function getLichessRapidRating(username) {
    try {
        const res = await fetch(`https://lichess.org/api/user/${encodeURIComponent(username)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const stats = await res.json();
        return stats.perfs?.rapid?.rating ?? null;
    } catch (error) {
        console.error('Error fetching Lichess rating for', username, error);
        return null;
    }
}

async function refreshRatings() {
    const { data: players, error } = await client
        .from('players')
        .select('*, ratings_cache (chesscom_rapid, lichess_rapid, last_updated)');

    if (error) {
        console.error('Supabase error:', error);
        return;
    }

    const sixHoursAgo = Date.now() - 6 * 60 * 60 * 1000;
    let anyStale = false;

    for (const player of players) {
        const cache = player.ratings_cache;
        const isStale = !cache || !cache.last_updated || new Date(cache.last_updated).getTime() < sixHoursAgo;

        if (isStale) {
            anyStale = true;

            // Background update (non-blocking)
            (async () => {
                const chesscom_rating = player.chesscom_id ? await getRapidRating(player.chesscom_id) : null;
                const lichess_rating = player.lichess_id ? await getLichessRapidRating(player.lichess_id) : null;

                await client.from('ratings_cache').upsert({
                    user_id: player.id,
                    chesscom_rapid: chesscom_rating,
                    lichess_rapid: lichess_rating,
                    last_updated: new Date().toISOString()
                });
            })();
        }
    }

    if (anyStale) {
        await client.rpc('refresh_full_player_stats_mat');
    }
}

refreshRatings();