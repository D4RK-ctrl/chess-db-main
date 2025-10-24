const util = {
    updateResultInfo: function () {
        const resultInfo = document.querySelector('.result-info span');
        const tableBody = document.querySelector('.table-body');
        const rows = tableBody.querySelectorAll('.row');
        const visibleRows = [...rows].filter(row => !row.classList.contains('hidden'));
        resultInfo.textContent = `Showing ${visibleRows.length} out of ${rows.length} players`;
    },
    logout: async function () {
        await client.auth.signOut();
        window.location.href = 'login.html';
    },
    checkAuth: async function () {
        const { data: { user } } = await client.auth.getUser();

        if (!user) {
            window.location.href = 'login.html';
        } else if (!["04.daksh.shah@gmail.com", "shah.24bcs10092@sst.scaler.com", "sourabh.24bcs10157@sst.scaler.com"].includes(user.email)) {
            alert('Access denied. Only admins are allowed.');
            window.location.href = 'index.html';
        }
    },
    checkSessionAndProceed: async function () {
        const session = await client.auth.getSession();
        if (!session?.data?.session?.user) {
            alert("Please log in");
            return;
        }
    },
    calculateNewRating: function (playerRating, opponentRating, playerOutcome, matchesPlayed) {
        const initialK = 40;
        const minK = 10;
        const decayRate = 0.008;

        const dynamicK = Math.max(minK, initialK * Math.exp(-decayRate * matchesPlayed));
        const expectedScore = 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));

        let newRating;
        if (dynamicK * (playerOutcome - expectedScore) < 0) {
            newRating = playerRating + 0.85 * (dynamicK * (playerOutcome - expectedScore));
        } else {
            newRating = playerRating + (dynamicK * (playerOutcome - expectedScore));
        }

        return Math.round(newRating);
    }
};


const SUPABASE_URL = "https://nqeqqbekglkzooimaxzu.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5xZXFxYmVrZ2xrem9vaW1heHp1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDkzOTA0NTEsImV4cCI6MjA2NDk2NjQ1MX0.DqdSfpbZ7WAuDojJIf7s7hX3Ssv99bwfe7iIDw5HrNc";

const client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
        persistSession: true,
        autoRefreshToken: true
    }
});
