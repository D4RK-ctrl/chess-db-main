const searchInput = document.getElementById('search-input');
const resultInfo = document.querySelector('.result-info span');
const tableBody = document.querySelector('.table-body');

const columnMap = {
    id: 0,
    name: 1,
    scaler_rating: 2,
    house: 3,
    chess_com_rating: 4,
    lichess_rating: 5,
    matches_played: 6,
    wins: 7,
    effective_wins: 8,
};

// Detect if a column should be treated as numeric
const numericColumns = ['#', 'scaler_rating', 'chess_com_rating', 'lichess_rating', 'matches_played', 'wins', 'effective_wins'];

function parseValue(val) {
    val = val.trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        return val.slice(1, -1);
    }
    return val;
}

function getCellValue(row, colName) {
    const index = columnMap[colName];
    if (index === undefined) return null;
    const cell = row.querySelectorAll('.cell')[index];
    return cell ? cell.textContent.trim() : null;
}

function evaluateExpression(expr, row) {
    expr = expr.trim();
    const operatorMatch = expr.match(/(==|!=|>=|<=|>|<|=)/);
    let colName, value, operator;

    if (operatorMatch) {
        const op = operatorMatch[0];
        const parts = expr.split(op);
        let left = parts[0].trim();
        let right = parseValue(parts[1].trim());
        operator = op;

        if (left.startsWith('$')) {
            colName = left.slice(1).replace(/\s+/g, '_').toLowerCase();
        } else {
            colName = left.replace(/\s+/g, '_').toLowerCase();
            if (!Object.keys(columnMap).includes(colName)) {
                colName = 'name'; // fallback to name if no column found
            }
        }

        // Special case: allow # to be used directly
        if (left === '#') colName = 'id';
    } else {
        colName = 'name';
        operator = 'contains';
        value = expr;
    }

    const cellValue = getCellValue(row, colName);
    if (cellValue === null) return false;

    const lowerCell = cellValue.toLowerCase();
    const lowerQuery = parseValue(expr.split(operator)[1] || expr).toLowerCase();
    const isNumeric = numericColumns.includes(colName);

    switch (operator) {
        case '=':
        case '==':
            return isNumeric
                ? parseFloat(lowerCell) == parseFloat(lowerQuery)
                : lowerCell.includes(lowerQuery); // <<< changed for partial text match
        case '!=':
            return isNumeric
                ? parseFloat(lowerCell) != parseFloat(lowerQuery)
                : !lowerCell.includes(lowerQuery); // <<< changed for partial text mismatch
        case '>': return parseFloat(lowerCell) > parseFloat(lowerQuery);
        case '<': return parseFloat(lowerCell) < parseFloat(lowerQuery);
        case '>=': return parseFloat(lowerCell) >= parseFloat(lowerQuery);
        case '<=': return parseFloat(lowerCell) <= parseFloat(lowerQuery);
        case 'contains': return lowerCell.includes(lowerQuery);
        default: return false;
    }
}

searchInput.addEventListener('input', () => {
    const query = searchInput.value.trim();
    const rows = tableBody.querySelectorAll('.row');

    let visibleCount = 0;

    rows.forEach(row => {
        if (query === '') {
            row.classList.remove('hidden');
            visibleCount = rows.length;
            return;
        }

        const orParts = query.split('|');
        let rowVisible = false;

        for (const orPart of orParts) {
            const andParts = orPart.split('&');
            const allTrue = andParts.every(part => evaluateExpression(part, row));

            if (allTrue) {
                rowVisible = true;
                visibleCount++;
                break;
            }
        }

        row.classList.toggle('hidden', !rowVisible);
    });

    util.updateResultInfo();
});


// function updateResultInfo() {
//     const rows = document.querySelector('.table-body').querySelectorAll('.row');
//     const visibleRows = [...rows].filter(row => !row.classList.contains('hidden'));
//     resultInfo.textContent = `Showing ${visibleRows.length} out of ${rows.length} players`;
// }