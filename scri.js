document.addEventListener("DOMContentLoaded", () => {
    const fileInput = document.getElementById("fileInput");
    const puntajeDiv = document.getElementById("puntaje");
    const door = document.getElementById("door");
    const scorePanel = document.getElementById("scorePanel");
    const addBtn = document.getElementById("addToLeaderboardBtn");

    let lastScores = null;
    let animationRunning = false;
    let rafId = null;

    // Resetea el panel a un mensaje
    function resetPanelToMessage(msg) {
        puntajeDiv.innerHTML = `<p><em>${msg}</em></p>`;
        lastScores = null;
        animationRunning = false;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        scorePanel.classList.remove("open");
        door.classList.remove("open");
        addBtn.disabled = true;
    }

    // Procesa el archivo de audio
    async function processFile(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const audioCtx = new (window.AudioContext)();
            const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

            const channelData = audioBuffer.getChannelData(0);
            const frameSize = 512;
            const hopSize = 256;
            let rmsValues = [];

            for (let i = 0; i + frameSize < channelData.length; i += hopSize) {
                const frame = channelData.slice(i, i + frameSize);
                const features = Meyda.extract(["rms"], frame);
                if (features && features.rms !== undefined) {
                    // ----------------------------------------------------------------
                    let rmsAdj = Math.pow(features.rms, 0.25);
                    rmsValues.push(rmsAdj);
                }
            }

            if (rmsValues.length === 0) {
                resetPanelToMessage("No se pudo calcular 😢");
                return;
            }

            const rmsMax = Math.max(...rmsValues);
            const fuerzaEscalada = rmsValues.map(v => (v / rmsMax) * 1000);
            const puntajeMax = Math.max(...fuerzaEscalada);
            const puntajeProm = fuerzaEscalada.reduce((a, b) => a + b, 0) / fuerzaEscalada.length;

            lastScores = { puntajeMax, puntajeProm };
            puntajeDiv.innerHTML = `<p><em>Archivo procesado — pasa el cursor por la puerta</em></p>`;
            scorePanel.classList.remove("open");
            door.classList.remove("open");
            animationRunning = false;
            addBtn.disabled = true;
        } catch (err) {
            console.error(err);
            resetPanelToMessage("Error leyendo el archivo");
        }
    }

    // Animación de conteo del puntaje
    function startCountingAnimation(duration = 1800) {
        if (!lastScores) {
            puntajeDiv.innerHTML = `<p><em>No hay archivo procesado aún.</em></p>`;
            return;
        }
        if (animationRunning) return;
        animationRunning = true;

        const startTime = performance.now();
        const fromProm = 0;
        const toProm = lastScores.puntajeProm;

        function step(now) {
            const elapsed = now - startTime;
            const t = Math.min(1, elapsed / duration);
            const ease = 1 - Math.pow(1 - t, 3);

            const displayProm = fromProm + (toProm - fromProm) * ease;

            puntajeDiv.innerHTML = `<p><b>Puntaje total:</b> ${displayProm.toFixed(2)}</p>`;

            if (t < 1) rafId = requestAnimationFrame(step);
            else {
                animationRunning = false;
                addBtn.disabled = false;
            }
        }

        rafId = requestAnimationFrame(step);
    }

    // Maneja la carga del archivo (siempre activable)
    fileInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) {
            resetPanelToMessage("No se seleccionó archivo");
            return;
        }

        // Reinicia animación y puntaje anterior
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        animationRunning = false;
        lastScores = null;
        addBtn.disabled = true;

        puntajeDiv.innerHTML = `<p><em>Procesando archivo...</em></p>`;

        // Procesa el nuevo archivo
        processFile(file);
    });

    // Abrir puerta y mostrar animación
    function openDoorAndStart() {
        door.classList.add("open");
        scorePanel.classList.add("open");
        setTimeout(() => startCountingAnimation(1800), 160);
    }

    function closeDoor() {
        if (!animationRunning) {
            door.classList.remove("open");
            scorePanel.classList.remove("open");
        } else {
            scorePanel.classList.add("open");
            door.classList.add("open");
        }
    }

    // Eventos de puerta
    door.addEventListener("mouseenter", () => {
        if (!lastScores) {
            puntajeDiv.innerHTML = `<p><em>Aún no hay archivo procesado. Sube uno primero.</em></p>`;
            door.classList.add("open");
            scorePanel.classList.add("open");
            return;
        }
        openDoorAndStart();
    });

    door.addEventListener("mouseleave", closeDoor);
    door.addEventListener("focus", () => { if (lastScores) openDoorAndStart(); });
    door.addEventListener("blur", closeDoor);

    // Botón volver al login
    document.getElementById("backToLoginBtn").addEventListener("click", () => {
        window.location.href = "login.html";
    });

    // Botón limpiar leaderboard
    document.getElementById("clearLeaderboardGame").addEventListener("click", () => {
        if(confirm("¿Seguro que quieres eliminar toda la clasificación?")) {
            localStorage.removeItem("game_leaderboard");
            renderLeaderboard();
        }
    });

    // Botón agregar a leaderboard
    addBtn.addEventListener("click", () => {
        if (!lastScores) return;
        const name = localStorage.getItem("currentUser") || "Jugador";
        const score = lastScores.puntajeProm;
        const leaderboard = JSON.parse(localStorage.getItem("game_leaderboard")) || [];
        leaderboard.push({ name, score });
        localStorage.setItem("game_leaderboard", JSON.stringify(leaderboard));
        renderLeaderboard();
        addBtn.disabled = true;
    });

    // Mostrar tabla de clasificación
    function renderLeaderboard() {
        const tbody = document.querySelector("#leaderboardTable tbody");
        tbody.innerHTML = "";
        const leaderboard = JSON.parse(localStorage.getItem("game_leaderboard")) || [];
        leaderboard.sort((a, b) => b.score - a.score);
        leaderboard.forEach(({name, score}) => {
            const tr = document.createElement("tr");
            tr.innerHTML = `<td>${name}</td><td>${score.toFixed(2)}</td>`;
            tbody.appendChild(tr);
        });
    }

    renderLeaderboard();

    // Mostrar nombre del jugador
    const welcomeUser = document.getElementById("welcomeUser");
    const currentUser = localStorage.getItem("currentUser") || "Jugador";
    welcomeUser.textContent = `Bienvenido, ${currentUser}!`;
});
