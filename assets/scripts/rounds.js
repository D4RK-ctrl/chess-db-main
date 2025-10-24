const tournamentSelect = document.getElementById("tournamentSelect");
const roundSelect = document.getElementById("roundSelect");
const roundInfoWrapper = document.querySelector(".round-info-wrapper");

let tournamentMap = {}; // name -> id
let roundMap = {}; // round label -> round_id

async function loadTournaments() {
    const { data, error } = await client.from("tournaments").select("id, name");
    if (error) return console.error("Error loading tournaments", error);

    tournamentSelect.innerHTML = "";
    tournamentMap = {};

    data.forEach(t => {
        const opt = document.createElement("option");
        opt.value = t.id;
        opt.textContent = t.name;
        tournamentMap[t.name] = t.id;
        tournamentSelect.appendChild(opt);
    });

    if (data.length) {
        tournamentSelect.value = data[0].id;
        await loadRounds(data[0].id);
    }
}

async function loadRounds(tournamentId) {
    const { data, error } = await client
        .from("tournament_rounds")
        .select("id, round_number")
        .eq("tournament_id", tournamentId)
        .order("round_number");

    if (error) return console.error("Error loading rounds", error);

    roundSelect.innerHTML = "";
    roundMap = {};

    data.forEach(r => {
        const opt = document.createElement("option");
        opt.value = r.id;
        opt.textContent = `Round ${r.round_number}`;
        roundMap[`Round ${r.round_number}`] = r.id;
        roundSelect.appendChild(opt);
    });

    if (data.length) {
        roundSelect.value = data[0].id;
        await loadMatches(data[0].id);
    }
}

async function loadMatches(roundId) {
    const { data, error } = await client
        .from("matches")
        .select(`
            id, white_player_id, black_player_id, outcome,
            players_white:white_player_id(id, name, scaler_rating, house),
            players_black:black_player_id(id, name, scaler_rating, house)
        `)
        .eq("round_id", roundId);

    if (error) return console.error("Error loading matches", error);

    roundInfoWrapper.innerHTML = "";

    data.forEach(match => {
        const row = document.createElement("div");
        row.className = "row";

        const white = createPlayerCard(match.players_white, "white", match.outcome);
        const black = createPlayerCard(match.players_black, "black", match.outcome);
        const vs = document.createElement("div");
        vs.className = "vs-icon";
        vs.innerHTML = `<img src="assets/icons/vs2.svg" alt="vs">`;

        row.append(white, vs, black);
        roundInfoWrapper.appendChild(row);
    });
}

function getOutcomeColor(outcome, piece) {
    const normalized = outcome?.toLowerCase();

    if (normalized?.includes("bye")) {
        return piece === "white" ? "green" : "blue";
    }

    const winOutcomes = ["1:0", "1:F"];
    const lossOutcomes = ["0:1", "F:1"];
    const drawOutcomes = ["1/2:1/2"];
    const noResultOutcomes = ["0:0", "-:-"];

    if (winOutcomes.includes(outcome)) {
        return piece === "white" ? "green" : "red";
    } else if (lossOutcomes.includes(outcome)) {
        return piece === "black" ? "green" : "red";
    } else if (drawOutcomes.includes(outcome) || normalized?.includes("draw")) {
        return "yellow";
    } else if (outcome === "1:-") {
        return piece === "white" ? "green" : "grey";
    } else if (outcome === "-:1") {
        return piece === "white" ? "grey" : "green";
    } else if (noResultOutcomes.includes(outcome)) {
        return "grey";
    }

    return null;
}

function createPlayerCard(player, piece, outcome) {
    const wrapper = document.createElement("div");
    wrapper.className = "player-wrapper";

    const div = document.createElement("div");
    div.className = "player";

    const bgEffect = document.createElement("div");
    bgEffect.className = "player-bg-effect";

    const color = getOutcomeColor(outcome, piece);
    if (color) bgEffect.classList.add(color);

    const info = document.createElement("div");
    info.className = "player-info";

    const name = document.createElement("span");
    name.className = "name";
    name.textContent = player?.name || "No opponent";
    player?.name || name.classList.add("grey");

    const rating = document.createElement("span");
    rating.className = "rating";
    rating.textContent = player?.scaler_rating ?? "-";
    player?.scaler_rating || rating.classList.add("hide");

    const house = document.createElement("div");
    house.className = "house";

    const img = document.createElement("img");
    img.src = player?.house ? `assets/icons/house/${player.house?.toLowerCase()}-mobile.webp` : "assets/icons/house/default.svg";
    img.alt = player?.house ?? "default";

    info.append(name, rating);
    house.appendChild(img);
    div.append(info, house);
    wrapper.append(div, bgEffect);
    return wrapper;
}

// Event Listeners
tournamentSelect.addEventListener("change", async () => {
    await loadRounds(tournamentSelect.value);
});

roundSelect.addEventListener("change", async () => {
    await loadMatches(roundSelect.value);
});

// Initial Load
loadTournaments();
