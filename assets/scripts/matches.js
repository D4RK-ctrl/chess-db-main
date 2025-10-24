
const rightArrow = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-arrow-right" viewBox="0 0 16 16">
  <path fill-rule="evenodd" d="M1 8a.5.5 0 0 1 .5-.5h11.793l-3.147-3.146a.5.5 0 0 1 .708-.708l4 4a.5.5 0 0 1 0 .708l-4 4a.5.5 0 0 1-.708-.708L13.293 8.5H1.5A.5.5 0 0 1 1 8"/>
</svg>`;

const caretUp = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-caret-up-fill" viewBox="0 0 16 16">
  <path d="m7.247 4.86-4.796 5.481c-.566.647-.106 1.659.753 1.659h9.592a1 1 0 0 0 .753-1.659l-4.796-5.48a1 1 0 0 0-1.506 0z"/>
</svg>`;

const caretDown = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-caret-down-fill" viewBox="0 0 16 16">
  <path d="M7.247 11.14 2.451 5.658C1.885 5.013 2.345 4 3.204 4h9.592a1 1 0 0 1 .753 1.659l-4.796 5.48a1 1 0 0 1-1.506 0z"/>
</svg>`;




async function fetchData() {
    const { data: matches, error } = await client
        .from('matches')
        .select(`*,
            white_player:white_player_id(name),
            black_player:black_player_id(name)`
        );

    if (error) {
        console.error('Supabase error:', error);
        return;
    }


    // Sort as per ranking formula
    matches.sort((a, b) => {
        return b.id - a.id;
    });

    const table = document.getElementById('matches-table');
    const tableBody = table.querySelector('.table-body');

    tableBody.innerHTML = '';

    if (matches.length === 0) {
        tableBody.innerHTML = `<div class="no-data-info"><span>No matches found</span></div>`;
        return;
    }

    matches.forEach((match, index) => {
        const row = document.createElement('div');
        row.classList.add('row');

        const whiteDiff = match.white_rating_after - match.white_rating_before;
        const blackDiff = match.black_rating_after - match.black_rating_before;

        const whiteCaret = whiteDiff > 0 ? caretUp : (whiteDiff < 0 ? caretDown : '');
        const whiteClass = whiteDiff > 0 ? 'green' : (whiteDiff < 0 ? 'red' : 'grey');

        const blackCaret = blackDiff > 0 ? caretUp : (blackDiff < 0 ? caretDown : '');
        const blackClass = blackDiff > 0 ? 'green' : (blackDiff < 0 ? 'red' : 'grey');

        const whiteRatingHTML = match.is_rated
            ? `<div class="cell">${match.white_rating_before} ${rightArrow} ${match.white_rating_after}</div>`
            : `<div class="cell grey">UR</div>`;

        const blackRatingHTML = match.is_rated
            ? `<div class="cell">${match.black_rating_before} ${rightArrow} ${match.black_rating_after}</div>`
            : `<div class="cell grey">UR</div>`;

        const whiteDiffDisplay = match.is_rated ? `${whiteCaret} ${Math.abs(whiteDiff)}` : '-';
        const blackDiffDisplay = match.is_rated ? `${blackCaret} ${Math.abs(blackDiff)}` : '-';
        const whiteDiffClass = match.is_rated ? whiteClass : 'grey';
        const blackDiffClass = match.is_rated ? blackClass : 'grey';

        row.innerHTML = `
            <div class="cell">${match.id}</div>
            <div class="cell">${match.white_player?.name || '-'}</div>
            ${whiteRatingHTML}
            <div class="cell ${whiteDiffClass}">${whiteDiffDisplay}</div>
            <div class="cell">${match.outcome}</div>
            <div class="cell">${match.black_player?.name || '-'}</div>
            ${blackRatingHTML}
            <div class="cell ${blackDiffClass}">${blackDiffDisplay}</div>
            <div class="cell">${new Date(match.created_at).toLocaleDateString()}</div>
        `;

        tableBody.appendChild(row);
    });

}
// <div class="cell">${match.white_rating_after - match.white_rating_before}</div>

fetchData();
