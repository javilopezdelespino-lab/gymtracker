
// ======================================
// GYM TRACKER - SISTEMA DE ENTRENAMIENTOS
// ======================================

// Recuperar entrenamientos guardados
let workouts = JSON.parse(
    localStorage.getItem("gymWorkouts")
) || [];


// Adaptar los entrenamientos de la versión anterior
workouts = workouts.map(workout => ({
    ...workout,
    exercises: workout.exercises.map(exercise => {

        // Si ya tiene series individuales, conservarlas
        if (Array.isArray(exercise.sets)) {
            return exercise;
        }

        // Convertir el formato antiguo
        return {
            name: exercise.name,
            sets: Array.from(
                { length: exercise.sets || 1 },
                () => ({
                    weight: exercise.weight || 0,
                    reps: exercise.reps || 0
                })
            )
        };
    })
}));


// Guardar los datos
function saveData() {
    localStorage.setItem(
        "gymWorkouts",
        JSON.stringify(workouts)
    );
}

saveData();


// ======================================
// CREAR VENTANA
// ======================================

function createModal() {

    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";

    overlay.innerHTML = `
        <div class="modal">

            <div class="modal-header">
                <h2>Nuevo entrenamiento</h2>
                <button type="button" class="close-modal">
                    &times;
                </button>
            </div>

            <form id="workoutForm">

                <div class="form-group">
                    <label>Nombre del entrenamiento</label>
                    <input
                        type="text"
                        id="workoutName"
                        placeholder="Ej. Pecho y tríceps"
                        required
                    >
                </div>

                <div class="form-group">
                    <label>Fecha</label>
                    <input
                        type="date"
                        id="workoutDate"
                        required
                    >
                </div>

                <div class="rest-timer">
                    <h3>⏱️ Temporizador de descanso</h3>

                    <div id="timerDisplay">01:30</div>

                    <div class="timer-presets">
                        <button type="button" data-time="60">60 s</button>
                        <button type="button" data-time="90">90 s</button>
                        <button type="button" data-time="120">120 s</button>
                        <button type="button" data-time="180">180 s</button>
                    </div>

                    <div class="timer-actions">
                        <button type="button" id="startTimer">Iniciar</button>
                        <button type="button" id="pauseTimer">Pausar</button>
                        <button type="button" id="resetTimer">Reiniciar</button>
                    </div>
                </div>

                <h3 style="margin-bottom: 15px;">
                    Ejercicios
                </h3>

                <div id="exerciseList"></div>

                <button
                    type="button"
                    class="secondary-button"
                    id="addExercise"
                >
                    + Añadir ejercicio
                </button>

                <div class="modal-actions">

                    <button
                        type="button"
                        class="secondary-button close-modal"
                    >
                        Cancelar
                    </button>

                    <button
                        type="submit"
                        class="primary-button"
                    >
                        Guardar entrenamiento
                    </button>

                </div>

            </form>
        </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector("#workoutDate").value =
        new Date().toLocaleDateString("en-CA");

    addExerciseCard(overlay);
    setupRestTimer(overlay);

    // Cerrar ventana
    overlay.querySelectorAll(".close-modal").forEach(button => {
        button.addEventListener("click", () => overlay.remove());
    });

    overlay.addEventListener("click", event => {
        if (event.target === overlay) overlay.remove();
    });

    // Añadir ejercicio
    overlay.querySelector("#addExercise").addEventListener(
        "click",
        () => addExerciseCard(overlay)
    );

    // Añadir o eliminar series y ejercicios
    overlay.addEventListener("click", event => {

        const addSet = event.target.closest(".add-set-button");
        const removeSet = event.target.closest(".remove-set");
        const removeExercise = event.target.closest(".remove-exercise");

        if (addSet) {
            addSetRow(addSet.closest(".exercise-card"));
        }

        if (removeSet) {
            const card = removeSet.closest(".exercise-card");
            const rows = card.querySelectorAll(".set-row");

            if (rows.length > 1) {
                removeSet.closest(".set-row").remove();
                updateSetNumbers(card);
            }
        }

        if (removeExercise) {
            const cards = overlay.querySelectorAll(".exercise-card");

            if (cards.length > 1) {
                removeExercise.closest(".exercise-card").remove();
            }
        }

    });

    // Guardar entrenamiento
    overlay.querySelector("#workoutForm").addEventListener(
        "submit",
        event => saveWorkout(event, overlay)
    );
}


// ======================================
// CREAR EJERCICIO
// ======================================

function addExerciseCard(overlay) {

    const card = document.createElement("div");
    card.className = "exercise-card";

    card.innerHTML = `
        <div class="exercise-card-header">

            <input
                type="text"
                class="exercise-name"
                placeholder="Nombre del ejercicio"
                required
            >

            <button
                type="button"
                class="remove-exercise"
                title="Eliminar ejercicio"
            >
                &times;
            </button>

        </div>

        <div class="exercise-muscle">
            <label>Grupo muscular</label>
            <select class="exercise-muscle-select">
                <option value="">Seleccionar músculo</option>
                <option value="Pecho">Pecho</option>
                <option value="Espalda">Espalda</option>
                <option value="Hombros">Hombros</option>
                <option value="Bíceps">Bíceps</option>
                <option value="Tríceps">Tríceps</option>
                <option value="Antebrazos">Antebrazos</option>
                <option value="Cuádriceps">Cuádriceps</option>
                <option value="Isquiotibiales">Isquiotibiales</option>
                <option value="Glúteos">Glúteos</option>
                <option value="Gemelos">Gemelos</option>
                <option value="Abdominales">Abdominales</option>
                <option value="Otros">Otros</option>
            </select>
        </div>


        <div class="set-header">
            <span>Serie</span>
            <span>Peso (kg)</span>
            <span>Reps.</span>
            <span></span>
        </div>

        <div class="sets-container"></div>

        <button
            type="button"
            class="add-set-button"
        >
            + Añadir serie
        </button>
    `;

    overlay.querySelector("#exerciseList").appendChild(card);

    // Detección automática del grupo muscular
    const nameInput = card.querySelector(".exercise-name");
    const muscleSelect = card.querySelector(".exercise-muscle-select");

    let automaticMuscle = "";

    const muscleSuggestions = [
        {
            muscle: "Pecho",
            words: ["press banca", "press inclinado", "aperturas", "flexiones", "cruce de poleas"]
        },
        {
            muscle: "Espalda",
            words: ["jalon", "dominadas", "remo", "pullover"]
        },
        {
            muscle: "Hombros",
            words: ["press militar", "elevaciones laterales", "elevaciones frontales", "face pull", "pajaros"]
        },
        {
            muscle: "Bíceps",
            words: ["curl biceps", "curl barra", "curl martillo", "curl mancuerna"]
        },
        {
            muscle: "Tríceps",
            words: ["extension triceps", "triceps polea", "press frances", "copa triceps"]
        },
        {
            muscle: "Cuádriceps",
            words: ["sentadilla", "prensa", "extension cuadriceps", "zancadas"]
        },
        {
            muscle: "Isquiotibiales",
            words: ["curl femoral", "peso muerto rumano"]
        },
        {
            muscle: "Glúteos",
            words: ["hip thrust", "patada gluteo", "abduccion"]
        },
        {
            muscle: "Gemelos",
            words: ["elevacion de gemelos", "gemelos"]
        },
        {
            muscle: "Abdominales",
            words: ["crunch", "plancha", "elevacion de piernas", "abdominales"]
        }
    ];

    nameInput.addEventListener("input", () => {

        const exerciseName = nameInput.value
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

        let suggestion = "";

        for (const group of muscleSuggestions) {

            if (group.words.some(word => exerciseName.includes(word))) {
                suggestion = group.muscle;
                break;
            }
        }

        if (
            suggestion &&
            (!muscleSelect.value || muscleSelect.value === automaticMuscle)
        ) {
            muscleSelect.value = suggestion;
            automaticMuscle = suggestion;
        }

        if (!suggestion && muscleSelect.value === automaticMuscle) {
            muscleSelect.value = "";
            automaticMuscle = "";
        }
    });


    // Primera serie por defecto
    addSetRow(card);
}


// ======================================
// AÑADIR SERIE
// ======================================

function addSetRow(card) {

    const container = card.querySelector(".sets-container");

    const row = document.createElement("div");
    row.className = "set-row";

    row.innerHTML = `
        <span class="set-number"></span>

        <input
            type="number"
            class="set-weight"
            placeholder="0"
            min="0"
            max="2000"
            step="0.5"
            required
        >

        <input
            type="number"
            class="set-reps"
            placeholder="10"
            min="1"
            max="1000"
            required
        >

        <button
            type="button"
            class="remove-set"
            title="Eliminar serie"
        >
            &times;
        </button>
    `;

    container.appendChild(row);

    updateSetNumbers(card);
}


// Actualizar números de las series
function updateSetNumbers(card) {

    const rows = card.querySelectorAll(".set-row");

    rows.forEach((row, index) => {
        row.querySelector(".set-number").textContent = index + 1;
    });
}


// ======================================
// GUARDAR ENTRENAMIENTO
// ======================================

function saveWorkout(event, overlay) {

    event.preventDefault();

    const name = overlay.querySelector("#workoutName").value.trim();
    const date = overlay.querySelector("#workoutDate").value;

    const cards = overlay.querySelectorAll(".exercise-card");

    const exercises = [];

    for (const card of cards) {

        const exerciseName = card.querySelector(".exercise-name").value.trim();
        const muscle = card.querySelector(".exercise-muscle-select").value;

        const rows = card.querySelectorAll(".set-row");

        const sets = [];

        for (const row of rows) {

            const weightInput = row.querySelector(".set-weight");
            const repsInput = row.querySelector(".set-reps");

            const weight = Number(weightInput.value);
            const reps = Number(repsInput.value);

            if (
                weightInput.value === "" ||
                repsInput.value === "" ||
                !Number.isFinite(weight) ||
                !Number.isInteger(reps) ||
                weight < 0 ||
                weight > 2000 ||
                reps < 1 ||
                reps > 1000
            ) {
                alert("Revisa los pesos y las repeticiones.");
                return;
            }

            sets.push({
                weight,
                reps
            });
        }

        if (!exerciseName || sets.length === 0) {
            alert("Completa todos los ejercicios.");
            return;
        }

        exercises.push({
            name: exerciseName,
            muscle,
            sets
        });
    }

    const workout = {
        id: Date.now(),
        name,
        date,
        exercises
    };

    const newRecords = [];

    exercises.forEach(exercise => {
        const exerciseName = exercise.name.toLowerCase().trim();

        let previousBest = 0;

        workouts.forEach(oldWorkout => {
            oldWorkout.exercises.forEach(oldExercise => {
                if (oldExercise.name.toLowerCase().trim() === exerciseName) {
                    oldExercise.sets.forEach(set => {
                        previousBest = Math.max(previousBest, Number(set.weight));
                    });
                }
            });
        });

        const currentBest = Math.max(
            ...exercise.sets.map(set => Number(set.weight))
        );

        if (currentBest > previousBest) {
            newRecords.push({
                name: exercise.name,
                weight: currentBest
            });
        }
    });
    workouts.push(workout);

    saveData();

    overlay.remove();

    updateDashboard();

    if (newRecords.length > 0) {
        const message = newRecords.map(record =>
            `🏆 ${record.name}: ${record.weight} kg`
        ).join("\n");

        alert(`¡NUEVO RÉCORD PERSONAL!\n\n${message}`);
    }
}


// ======================================
// ESTADÍSTICAS
// ======================================

function updateDashboard() {

    const totalWorkouts = workouts.length;

    const totalExercises = workouts.reduce(
        (total, workout) =>
            total + workout.exercises.length,
        0
    );

    // Calcular volumen real de cada serie
    const totalVolume = workouts.reduce(
        (total, workout) => {

            const volume = workout.exercises.reduce(
                (sum, exercise) => {

                    const exerciseVolume = exercise.sets.reduce(
                        (setSum, set) =>
                            setSum + set.weight * set.reps,
                        0
                    );

                    return sum + exerciseVolume;
                },
                0
            );

            return total + volume;
        },
        0
    );

    // Mejores pesos por ejercicio
    const records = new Map();

    workouts.forEach(workout => {

        workout.exercises.forEach(exercise => {

            const key = exercise.name.trim().toLowerCase();

            const bestWeight = Math.max(
                ...exercise.sets.map(set => set.weight)
            );

            const previous = records.get(key);

            if (previous === undefined || bestWeight > previous) {
                records.set(key, bestWeight);
            }
        });
    });

    document.getElementById("totalWorkouts").textContent =
        totalWorkouts;

    document.getElementById("totalExercises").textContent =
        totalExercises;

    document.getElementById("totalVolume").innerHTML =
        `${totalVolume.toLocaleString("es-ES")} <small>kg</small>`;

    document.getElementById("totalRecords").textContent =
        records.size;

    renderWorkouts();
}


// ======================================
// MOSTRAR ENTRENAMIENTOS
// ======================================

function renderWorkouts() {

    const list = document.getElementById("workoutList");

    list.innerHTML = "";

    if (workouts.length === 0) {

        list.className = "empty-state";

        list.innerHTML = `
            <div class="empty-icon">🏋️</div>
            <h3>Tu progreso empieza aquí</h3>
            <p>Aún no has registrado ningún entrenamiento.</p>
        `;

        return;
    }

    list.className = "";

    const recentWorkouts = [...workouts]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5);

    recentWorkouts.forEach(workout => {

        const item = document.createElement("div");
        item.className = "workout-item";

        const title = document.createElement("h3");
        title.textContent = workout.name;

        const date = document.createElement("p");

        const totalSets = workout.exercises.reduce(
            (total, exercise) => total + exercise.sets.length,
            0
        );

        date.textContent =
            `${workout.date} · ${workout.exercises.length} ejercicios · ${totalSets} series`;

        item.appendChild(title);
        item.appendChild(date);

        list.appendChild(item);
    });
}


// ======================================
// INICIAR APLICACIÓN
// ======================================

document.getElementById("newWorkout").addEventListener(
    "click",
    createModal
);

updateDashboard();

// ======================================
// SECCIÓN EJERCICIOS
// ======================================

// Crear página de ejercicios
const exercisesPage = document.createElement("section");
exercisesPage.id = "exercisesPage";
exercisesPage.style.display = "none";

exercisesPage.innerHTML = `
    <div class="page-heading">
        <p class="eyebrow">TU BIBLIOTECA</p>
        <h2>Mis ejercicios<span class="highlight">.</span></h2>
        <p class="muted">
            Consulta tus marcas y controla tu evolución.
        </p>
    </div>

    <input
        type="search"
        class="exercise-search"
        id="exerciseSearch"
        placeholder="Buscar ejercicio..."
    >

    <div class="exercise-library" id="exerciseLibrary"></div>
`;

document.querySelector(".main-content").appendChild(exercisesPage);


// Elementos del Dashboard
const dashboardElements = [
    document.querySelector(".topbar"),
    document.querySelector(".welcome-section"),
    document.querySelector(".stats-grid"),
    document.querySelector(".content-grid"),
    document.querySelector("footer")
];



// ======================================
// NAVEGACIÓN PRINCIPAL
// ======================================

// Crear sección de entrenamientos
const trainingsPage = document.createElement("section");
trainingsPage.id = "trainingsPage";
trainingsPage.style.display = "none";

trainingsPage.innerHTML = `
    <div class="training-heading">
        <p class="eyebrow">TU ACTIVIDAD</p>
        <h2>Mis entrenamientos<span class="highlight">.</span></h2>
        <p class="muted">
            Consulta y revisa todas tus sesiones.
        </p>
    </div>

    <div class="training-summary">
        <div class="training-summary-card">
            <span>ENTRENAMIENTOS</span>
            <h3 id="historyTotal">0</h3>
        </div>

        <div class="training-summary-card">
            <span>EJERCICIOS</span>
            <h3 id="historyExercises">0</h3>
        </div>

        <div class="training-summary-card">
            <span>SERIES</span>
            <h3 id="historySets">0</h3>
        </div>

        <div class="training-summary-card">
            <span>🔥 RACHA ACTUAL</span>
            <h3 id="currentStreak">0 días</h3>
        </div>

        <div class="training-summary-card">
            <span>🏆 MEJOR RACHA</span>
            <h3 id="bestStreak">0 días</h3>
        </div>

        <div class="training-summary-card">
            <span>📅 DÍAS ESTE MES</span>
            <h3 id="monthlyTrainingDays">0</h3>
        </div>

    </div>

    <div class="training-calendar">
    <div class="calendar-header">
        <h3>Calendario de actividad</h3>

        <div class="calendar-navigation">
            <button id="prevMonth">‹</button>
            <span id="calendarMonthLabel"></span>
            <button id="nextMonth">›</button>
        </div>
    </div>

    <div class="calendar-weekdays">
        <span>L</span>
        <span>M</span>
        <span>X</span>
        <span>J</span>
        <span>V</span>
        <span>S</span>
        <span>D</span>
    </div>

    <div id="calendarDays" class="calendar-days"></div>
</div>

    <div class="training-filters">
        <input
            type="search"
            id="trainingSearch"
            placeholder="Buscar entrenamiento..."
        >

        <input
            type="date"
            id="trainingDate"
        >
    </div>

    <div class="training-list" id="trainingList"></div>
`;

document.querySelector(".main-content").appendChild(trainingsPage);


// ======================================
// PÁGINA DE ESTADÍSTICAS
// ======================================

const statisticsPage = document.createElement("section");
statisticsPage.id = "statisticsPage";
statisticsPage.style.display = "none";

statisticsPage.innerHTML = `
    <div class="statistics-heading">
        <p class="eyebrow">ANÁLISIS DE RENDIMIENTO</p>
        <h2>Mis estadísticas<span class="highlight">.</span></h2>
        <p class="muted">
            Descubre cómo estás progresando.
        </p>
    </div>

    <div class="statistics-grid">

        <div class="statistics-card">
            <h3>Entrenamientos</h3>
            <p>Total de sesiones registradas</p>
            <div class="statistics-value" id="statsWorkouts">0</div>
        </div>

        <div class="statistics-card">
            <h3>Volumen total</h3>
            <p>Todos los kilos levantados</p>
            <div class="statistics-value" id="statsVolume">0 kg</div>
        </div>

        <div class="statistics-card">
            <h3>Ejercicios realizados</h3>
            <p>Total de ejercicios registrados</p>
            <div class="statistics-value" id="statsExercises">0</div>
        </div>

        <div class="statistics-card">
            <h3>Series completadas</h3>
            <p>Total de series registradas</p>
            <div class="statistics-value" id="statsSets">0</div>
        </div>

       
    </div>

    <div class="statistics-card">
        <h3>Volumen por entrenamiento</h3>
        <p>Compara los kilos levantados en tus sesiones.</p>
        <div class="statistics-chart" id="volumeChart"></div>
    </div>
     <div class="statistics-card" style="margin-top: 18px;">
        <h3>Volumen por grupo muscular</h3>
        <p>Descubre qué grupos musculares estás entrenando más.</p>
        <div id="muscleStats"></div>
    </div>

    <div class="statistics-card" style="margin-top: 18px;">
    <h3>Evolución por ejercicio</h3>
    <p>Comprueba cómo mejora tu peso máximo.</p>

    <select id="exerciseProgressSelect"
        style="
            margin-top: 18px;
            width: 100%;
            padding: 12px;
            background: #10110f;
            color: white;
            border: 1px solid #363a30;
            border-radius: 8px;
        ">
        <option value="">Selecciona un ejercicio</option>
    </select>

    <div class="statistics-value" id="exerciseBestWeight">
        -- kg
    </div>

    <p>Mejor peso registrado</p>

    <div class="statistics-chart" id="exerciseProgressChart"></div>
</div>
<div class="statistics-card" style="margin-top: 18px;">
    <h3>Récords personales 🏆</h3>
    <p>Tu mejor peso registrado en cada ejercicio.</p>
    <div id="personalRecords"></div>
</div>

`;

document.querySelector(".main-content").appendChild(statisticsPage);
document.getElementById("exerciseProgressSelect")
    .addEventListener("change", renderExerciseProgress);


// Mostrar sección correspondiente
function showPage(page) {

    const isDashboard = page === "dashboard";
    const isExercises = page === "exercises";
    const isTrainings = page === "trainings";
    const isStatistics = page === "statistics";
    const isSettings = page === "settings";
    const settingsPage = document.getElementById("settingsView");

    dashboardElements.forEach(element => {
        element.style.display = isDashboard ? "" : "none";
    });

    exercisesPage.style.display =
        isExercises ? "block" : "none";

    trainingsPage.style.display =
        isTrainings ? "block" : "none";
    statisticsPage.style.display =
        isStatistics ? "block" : "none";
    settingsPage.style.display =
        isSettings ? "block" : "none";

    document.querySelectorAll(".nav-link").forEach(link => {

        const label = link.textContent.trim();

        const active =
            (isDashboard && label.includes("Dashboard")) ||
            (isExercises && label.includes("Ejercicios")) ||
            (isTrainings && label.includes("Entrenamientos")) ||
            (isStatistics && label.includes("Estadísticas")) ||
            (isSettings && label.includes("Ajustes"));

        link.classList.toggle("active", active);
    });

    if (isExercises) {
        renderExerciseLibrary();
    }

    if (isTrainings) {
        renderTrainingHistory();
    }

    if (isStatistics) {
        renderStatistics();
    }
}


// Conectar menú lateral
document.querySelectorAll(".nav-link").forEach(link => {

    link.addEventListener("click", event => {

        event.preventDefault();

        const label = link.textContent.trim();

        if (label.includes("Dashboard")) {
            showPage("dashboard");
        }

        if (label.includes("Ejercicios")) {
            showPage("exercises");
        }

        if (label.includes("Entrenamientos")) {
            showPage("trainings");
        }

        if (label.includes("Estadísticas")) {
            showPage("statistics");
        }
        if (label.includes("Ajustes")) {
            showPage("settings");
        }
    });
});


// ======================================
// AGRUPAR EJERCICIOS
// ======================================

function getExerciseHistory() {

    const history = new Map();

    workouts.forEach(workout => {

        workout.exercises.forEach(exercise => {

            const key = exercise.name.trim().toLowerCase();

            if (!history.has(key)) {
                history.set(key, {
                    name: exercise.name.trim(),
                    entries: []
                });
            }

            history.get(key).entries.push({
                date: workout.date,
                workoutName: workout.name,
                sets: exercise.sets
            });

        });

    });

    return history;
}


// ======================================
// MOSTRAR BIBLIOTECA
// ======================================

function renderExerciseLibrary(search = "") {

    const library = document.getElementById("exerciseLibrary");

    library.innerHTML = "";

    const history = getExerciseHistory();

    const exercises = [...history.values()].filter(exercise =>
        exercise.name.toLowerCase().includes(search.toLowerCase())
    );

    if (exercises.length === 0) {

        library.innerHTML = `
            <p class="no-exercises">
                No se han encontrado ejercicios.
            </p>
        `;

        return;
    }

    exercises.forEach(exercise => {

        const bestWeight = Math.max(
            ...exercise.entries.flatMap(entry =>
                entry.sets.map(set => set.weight)
            )
        );

        const totalSessions = exercise.entries.length;

        const card = document.createElement("article");
        card.className = "library-card";

        const title = document.createElement("h3");
        title.textContent = exercise.name;

        const weight = document.createElement("div");
        weight.className = "best-weight";
        weight.textContent = `${bestWeight} kg`;

        const description = document.createElement("p");
        description.textContent =
            `${totalSessions} sesiones registradas`;

        const button = document.createElement("button");
        button.textContent = "Ver historial →";

        button.addEventListener("click", () => {
            showExerciseHistory(exercise.name);
        });

        card.append(title, weight, description, button);
        library.appendChild(card);
    });
}


// Buscador
document.getElementById("exerciseSearch").addEventListener(
    "input",
    event => renderExerciseLibrary(event.target.value)
);


// ======================================
// HISTORIAL INDIVIDUAL
// ======================================

function showExerciseHistory(exerciseName) {

    const history = getExerciseHistory();

    const exercise = history.get(exerciseName.toLowerCase());

    if (!exercise) return;

    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";

    const entries = [...exercise.entries].sort(
        (a, b) => b.date.localeCompare(a.date)
    );

    let tableContent = "";

    entries.forEach(entry => {

        entry.sets.forEach((set, index) => {

            tableContent += `
                <tr>
                    <td>${entry.date}</td>
                    <td>${index + 1}</td>
                    <td>${set.weight} kg</td>
                    <td>${set.reps}</td>
                </tr>
            `;

        });

    });

    const bestWeight = Math.max(
        ...exercise.entries.flatMap(entry =>
            entry.sets.map(set => set.weight)
        )
    );

    overlay.innerHTML = `
        <div class="modal">

            <div class="modal-header">
                <h2>${exercise.name}</h2>

                <button class="close-modal">
                    &times;
                </button>
            </div>

            <p class="eyebrow">MEJOR PESO REGISTRADO</p>

            <h1 class="highlight">${bestWeight} kg</h1>

            <p class="muted" style="margin-top: 8px;">
                Historial de todas tus series.
            </p>

            <div style="overflow-x:auto;">
                <table class="history-table">
                    <thead>
                        <tr>
                            <th>Fecha</th>
                            <th>Serie</th>
                            <th>Peso</th>
                            <th>Reps.</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${tableContent}
                    </tbody>
                </table>
            </div>

        </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector(".close-modal").addEventListener(
        "click",
        () => overlay.remove()
    );

    overlay.addEventListener("click", event => {
        if (event.target === overlay) overlay.remove();
    });
}

// ======================================
// HISTORIAL DE ENTRENAMIENTOS
// ======================================

function renderTrainingHistory() {

    const list = document.getElementById("trainingList");
    renderTrainingCalendar();
    renderTrainingStreaks();

    // Estadísticas
    const totalExercises = workouts.reduce(
        (total, workout) =>
            total + workout.exercises.length,
        0
    );

    const totalSets = workouts.reduce(
        (total, workout) =>
            total + workout.exercises.reduce(
                (sum, exercise) => sum + exercise.sets.length,
                0
            ),
        0
    );

    document.getElementById("historyTotal").textContent =
        workouts.length;

    document.getElementById("historyExercises").textContent =
        totalExercises;

    document.getElementById("historySets").textContent =
        totalSets;

    // Filtros
    const search = document.getElementById("trainingSearch")
        .value.toLowerCase();

    const selectedDate = document.getElementById("trainingDate")
        .value;

    const filtered = [...workouts]
        .filter(workout =>
            workout.name.toLowerCase().includes(search)
        )
        .filter(workout =>
            !selectedDate || workout.date === selectedDate
        )
        .sort((a, b) => b.date.localeCompare(a.date));

    list.innerHTML = "";

    if (filtered.length === 0) {

        list.innerHTML = `
            <div class="training-empty">
                <h3>No hay entrenamientos</h3>
                <p>No se han encontrado sesiones con esos filtros.</p>
            </div>
        `;

        return;
    }

    filtered.forEach(workout => {

        const totalSets = workout.exercises.reduce(
            (total, exercise) => total + exercise.sets.length,
            0
        );

        const volume = workout.exercises.reduce(
            (total, exercise) =>
                total + exercise.sets.reduce(
                    (sum, set) => sum + set.weight * set.reps,
                    0
                ),
            0
        );

        const card = document.createElement("article");
        card.className = "training-card";

        const info = document.createElement("div");

        const title = document.createElement("h3");
        title.textContent = workout.name;

        const details = document.createElement("p");
        details.textContent =
            `${workout.date} · ${workout.exercises.length} ejercicios · ${totalSets} series · ${volume.toLocaleString("es-ES")} kg`;

        info.append(title, details);

        const button = document.createElement("button");
        button.textContent = "Ver entrenamiento →";

        button.addEventListener("click", () => {
            showWorkoutDetail(workout.id);
        });

        card.append(info, button);
        list.appendChild(card);
    });
}


// Actualizar al utilizar los filtros
document.getElementById("trainingSearch").addEventListener(
    "input",
    renderTrainingHistory
);

document.getElementById("trainingDate").addEventListener(
    "change",
    renderTrainingHistory
);

// ======================================
// DETALLE DE ENTRENAMIENTO
// ======================================

function showWorkoutDetail(workoutId) {

    const workout = workouts.find(
        item => item.id === workoutId
    );

    if (!workout) return;

    // Calcular volumen total
    const totalVolume = workout.exercises.reduce(
        (total, exercise) =>
            total + exercise.sets.reduce(
                (sum, set) => sum + set.weight * set.reps,
                0
            ),
        0
    );

    // Crear ventana
    const overlay = document.createElement("div");
    overlay.className = "detail-overlay";

    const modal = document.createElement("div");
    modal.className = "detail-modal";

    // Cabecera
    const header = document.createElement("div");
    header.className = "detail-header";

    const heading = document.createElement("div");

    const title = document.createElement("h2");
    title.textContent = workout.name;

    const date = document.createElement("p");
    date.className = "muted";
    date.textContent = workout.date;

    heading.append(title, date);

    const closeButton = document.createElement("button");
    closeButton.className = "detail-close";
    closeButton.textContent = "×";

    closeButton.addEventListener("click", () => {
        overlay.remove();
    });

    header.append(heading, closeButton);
    modal.appendChild(header);

    // Mostrar ejercicios y series
    workout.exercises.forEach(exercise => {

        const exerciseSection = document.createElement("div");
        exerciseSection.className = "detail-exercise";

        const exerciseTitle = document.createElement("h3");
        exerciseTitle.textContent = exercise.name;

        const muscleLabel = document.createElement("span");
        muscleLabel.className = "detail-muscle";
        muscleLabel.textContent = exercise.muscle || "Sin grupo muscular";

        const table = document.createElement("table");
        table.className = "detail-table";

        const thead = document.createElement("thead");
        thead.innerHTML = `
            <tr>
                <th>Serie</th>
                <th>Peso</th>
                <th>Repeticiones</th>
            </tr>
        `;

        const tbody = document.createElement("tbody");

        exercise.sets.forEach((set, index) => {

            const row = document.createElement("tr");

            row.innerHTML = `
                <td>${index + 1}</td>
                <td>${set.weight} kg</td>
                <td>${set.reps}</td>
            `;

            tbody.appendChild(row);
        });

        table.append(thead, tbody);

        exerciseSection.append(exerciseTitle, muscleLabel, table);
        modal.appendChild(exerciseSection);
    });

    // Volumen total
    const total = document.createElement("p");
    total.className = "detail-total";
    total.textContent =
        `Volumen total: ${totalVolume.toLocaleString("es-ES")} kg`;

    modal.appendChild(total);
    // Editar entrenamiento
    const editButton = document.createElement("button");
    editButton.className = "edit-save";
    editButton.textContent = "Editar entrenamiento";

    editButton.addEventListener("click", () => {
        overlay.remove();
        showWorkoutEditor(workoutId);
    });

    modal.appendChild(editButton);

    // Eliminar entrenamiento
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-workout";
    deleteButton.textContent = "Eliminar entrenamiento";

    deleteButton.addEventListener("click", () => {

        const confirmDelete = confirm(
            "¿Seguro que quieres eliminar este entrenamiento?"
        );

        if (!confirmDelete) return;

        workouts = workouts.filter(
            item => item.id !== workoutId
        );

        saveData();
        updateDashboard();

        overlay.remove();
        renderTrainingHistory();
    });

    modal.appendChild(deleteButton);

    // Cerrar al pulsar fuera de la ventana
    overlay.addEventListener("click", event => {
        if (event.target === overlay) {
            overlay.remove();
        }
    });

    overlay.appendChild(modal);
    document.body.appendChild(overlay);
}


// ======================================
// EDITAR ENTRENAMIENTO
// ======================================

function showWorkoutEditor(workoutId) {

    const workout = workouts.find(
        item => item.id === workoutId
    );

    if (!workout) return;

    const overlay = document.createElement("div");
    overlay.className = "detail-overlay";

    const modal = document.createElement("div");
    modal.className = "detail-modal";

    const title = document.createElement("h2");
    title.textContent = "Editar entrenamiento";
    title.style.marginBottom = "22px";

    modal.appendChild(title);

    const form = document.createElement("div");
    form.className = "edit-workout-form";

    // Nombre del entrenamiento
    const nameField = document.createElement("div");
    nameField.className = "edit-field";

    const nameLabel = document.createElement("label");
    nameLabel.textContent = "Nombre del entrenamiento";

    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = workout.name;
    nameInput.required = true;

    nameField.append(nameLabel, nameInput);
    form.appendChild(nameField);

    // Contenedor de ejercicios
    const exercisesContainer = document.createElement("div");
    exercisesContainer.style.display = "flex";
    exercisesContainer.style.flexDirection = "column";
    exercisesContainer.style.gap = "15px";

    form.appendChild(exercisesContainer);

    // Crear tarjeta de ejercicio
    function createExerciseCard(exercise) {

        const card = document.createElement("div");
        card.className = "edit-exercise-card";

        const header = document.createElement("div");
        header.className = "edit-exercise-header";

        const exerciseName = document.createElement("input");
        exerciseName.type = "text";
        exerciseName.value = exercise.name;
        exerciseName.placeholder = "Nombre del ejercicio";

        const removeExercise = document.createElement("button");
        removeExercise.className = "edit-remove-exercise";
        removeExercise.textContent = "Eliminar";

        removeExercise.addEventListener("click", () => {
            card.remove();
        });

        header.append(exerciseName, removeExercise);
        card.appendChild(header);

        // Selector de grupo muscular
        const muscleSelect = document.createElement("select");
        muscleSelect.className = "edit-muscle-select";

        const muscleGroups = [
            "Pecho",
            "Espalda",
            "Hombros",
            "Bíceps",
            "Tríceps",
            "Antebrazos",
            "Cuádriceps",
            "Isquiotibiales",
            "Glúteos",
            "Gemelos",
            "Abdominales",
            "Otros"
        ];

        const defaultOption = document.createElement("option");
        defaultOption.value = "";
        defaultOption.textContent = "Seleccionar músculo";
        muscleSelect.appendChild(defaultOption);

        muscleGroups.forEach(muscle => {
            const option = document.createElement("option");
            option.value = muscle;
            option.textContent = muscle;
            muscleSelect.appendChild(option);
        });

        muscleSelect.value = exercise.muscle || "";

        card.appendChild(muscleSelect);

        const setsContainer = document.createElement("div");

        // Crear fila de serie
        function createSetRow(set = { weight: 0, reps: 0 }) {

            const row = document.createElement("div");
            row.className = "edit-set-row";

            const number = document.createElement("span");
            number.textContent = setsContainer.children.length + 1;

            const weight = document.createElement("input");
            weight.type = "number";
            weight.min = "0";
            weight.step = "0.5";
            weight.placeholder = "Kg";
            weight.value = set.weight;

            const reps = document.createElement("input");
            reps.type = "number";
            reps.min = "1";
            reps.step = "1";
            reps.placeholder = "Reps";
            reps.value = set.reps;

            const removeSet = document.createElement("button");
            removeSet.className = "edit-remove";
            removeSet.textContent = "×";

            removeSet.addEventListener("click", () => {
                row.remove();
                updateSetNumbers();
            });

            row.append(number, weight, reps, removeSet);
            setsContainer.appendChild(row);
        }

        function updateSetNumbers() {
            [...setsContainer.children].forEach((row, index) => {
                row.querySelector("span").textContent = index + 1;
            });
        }

        exercise.sets.forEach(set => createSetRow(set));

        card.appendChild(setsContainer);

        const addSet = document.createElement("button");
        addSet.className = "edit-add-set";
        addSet.textContent = "+ Añadir serie";

        addSet.addEventListener("click", () => {
            createSetRow();
        });

        card.appendChild(addSet);

        exercisesContainer.appendChild(card);
    }

    // Cargar ejercicios existentes
    workout.exercises.forEach(exercise => {
        createExerciseCard(exercise);
    });

    // Añadir ejercicio
    const addExercise = document.createElement("button");
    addExercise.className = "edit-add-exercise";
    addExercise.textContent = "+ Añadir ejercicio";

    addExercise.addEventListener("click", () => {
        createExerciseCard({
            name: "",
            sets: [{ weight: 0, reps: 0 }]
        });
    });

    form.appendChild(addExercise);

    // Botones finales
    const actions = document.createElement("div");
    actions.className = "edit-actions";

    const cancelButton = document.createElement("button");
    cancelButton.className = "delete-workout";
    cancelButton.textContent = "Cancelar";

    cancelButton.addEventListener("click", () => {
        overlay.remove();
    });

    const saveButton = document.createElement("button");
    saveButton.className = "edit-save";
    saveButton.textContent = "Guardar cambios";

    saveButton.addEventListener("click", () => {

        const newName = nameInput.value.trim();

        if (!newName) {
            alert("Escribe un nombre para el entrenamiento.");
            return;
        }

        const newExercises = [];

        for (const card of exercisesContainer.children) {

            const exerciseName = card.querySelector(
                ".edit-exercise-header input"
            ).value.trim();

            if (!exerciseName) {
                alert("Todos los ejercicios deben tener un nombre.");
                return;
            }

            const rows = card.querySelectorAll(".edit-set-row");

            if (rows.length === 0) {
                alert(`Añade al menos una serie a ${exerciseName}.`);
                return;
            }

            const sets = [];

            for (const row of rows) {

                const weight = Number(
                    row.querySelectorAll("input")[0].value
                );

                const reps = Number(
                    row.querySelectorAll("input")[1].value
                );

                if (
                    row.querySelectorAll("input")[0].value === "" ||
                    row.querySelectorAll("input")[1].value === "" ||
                    !Number.isFinite(weight) ||
                    !Number.isInteger(reps) ||
                    weight < 0 ||
                    reps < 1
                ) {
                    alert(`Revisa el peso y las repeticiones de ${exerciseName}.`);
                    return;
                }

                sets.push({ weight, reps });
            }

            newExercises.push({
                name: exerciseName,
                muscle: card.querySelector(".edit-muscle-select").value,
                sets
            });
        }

        if (newExercises.length === 0) {
            alert("El entrenamiento debe tener al menos un ejercicio.");
            return;
        }

        // Guardar cambios
        workout.name = newName;
        workout.exercises = newExercises;

        saveData();
        updateDashboard();

        overlay.remove();

        renderTrainingHistory();

        alert("Entrenamiento actualizado correctamente.");
    });

    actions.append(cancelButton, saveButton);

    form.appendChild(actions);
    modal.appendChild(form);

    // Cerrar pulsando fuera
    overlay.addEventListener("click", event => {
        if (event.target === overlay) {
            overlay.remove();
        }
    });

    overlay.appendChild(modal);
    document.body.appendChild(overlay);
}

// ======================================
// ESTADÍSTICAS REALES
// ======================================

function renderStatistics() {

    const totalWorkouts = workouts.length;

    let totalExercises = 0;
    let totalSets = 0;
    let totalVolume = 0;

    // Calcular todos los datos
    workouts.forEach(workout => {

        totalExercises += workout.exercises.length;

        workout.exercises.forEach(exercise => {

            totalSets += exercise.sets.length;

            exercise.sets.forEach(set => {
                totalVolume += set.weight * set.reps;
            });

        });
    });

    // Actualizar tarjetas
    document.getElementById("statsWorkouts").textContent =
        totalWorkouts;

    document.getElementById("statsVolume").textContent =
        `${totalVolume.toLocaleString("es-ES")} kg`;

    document.getElementById("statsExercises").textContent =
        totalExercises;

    document.getElementById("statsSets").textContent =
        totalSets;
    renderExerciseProgress();
    renderPersonalRecords();
    renderMuscleStatistics();

    // Preparar gráfico
    const chart = document.getElementById("volumeChart");
    chart.innerHTML = "";

    const sortedWorkouts = [...workouts]
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-7);

    if (sortedWorkouts.length === 0) {

        chart.textContent =
            "Todavía no tienes entrenamientos registrados.";

        return;
    }

    const volumes = sortedWorkouts.map(workout => {

        return workout.exercises.reduce(
            (total, exercise) =>
                total + exercise.sets.reduce(
                    (sum, set) => sum + set.weight * set.reps,
                    0
                ),
            0
        );
    });

    const maxVolume = Math.max(...volumes, 1);

    // Crear gráfico de barras
    const bars = document.createElement("div");

    bars.style.display = "flex";
    bars.style.alignItems = "flex-end";
    bars.style.justifyContent = "space-around";
    bars.style.gap = "12px";
    bars.style.height = "220px";
    bars.style.padding = "15px 5px 0";

    sortedWorkouts.forEach((workout, index) => {

        const column = document.createElement("div");

        column.style.flex = "1";
        column.style.minWidth = "0";
        column.style.height = "100%";
        column.style.display = "flex";
        column.style.flexDirection = "column";
        column.style.justifyContent = "flex-end";
        column.style.alignItems = "center";
        column.style.gap = "8px";

        const value = document.createElement("span");

        value.textContent =
            `${volumes[index].toLocaleString("es-ES")} kg`;

        value.style.fontSize = "10px";
        value.style.color = "#898d82";
        value.style.textAlign = "center";

        const bar = document.createElement("div");

        const height = Math.max(
            4,
            (volumes[index] / maxVolume) * 145
        );

        bar.style.height = `${height}px`;
        bar.style.width = "100%";
        bar.style.maxWidth = "55px";
        bar.style.background = "#c4f05a";
        bar.style.borderRadius = "6px 6px 0 0";
        bar.title = `${workout.name}: ${volumes[index]} kg`;

        const date = document.createElement("span");

        date.textContent = workout.date.slice(5);
        date.style.fontSize = "10px";
        date.style.color = "#898d82";

        column.append(value, bar, date);
        bars.appendChild(column);
    });

    chart.appendChild(bars);
}

// ======================================
// EVOLUCIÓN POR EJERCICIO
// ======================================

function renderExerciseProgress() {

    const select = document.getElementById("exerciseProgressSelect");
    const chart = document.getElementById("exerciseProgressChart");
    const bestWeight = document.getElementById("exerciseBestWeight");

    if (!select || !chart || !bestWeight) return;

    const previousSelection = select.value;

    // Obtener ejercicios únicos
    const exerciseNames = new Map();

    workouts.forEach(workout => {
        workout.exercises.forEach(exercise => {
            const key = exercise.name.trim().toLowerCase();

            if (!exerciseNames.has(key)) {
                exerciseNames.set(key, exercise.name.trim());
            }
        });
    });

    // Actualizar selector
    select.innerHTML = "";

    exerciseNames.forEach((name, key) => {
        const option = document.createElement("option");
        option.value = key;
        option.textContent = name;
        select.appendChild(option);
    });

    if (exerciseNames.size === 0) {
        bestWeight.textContent = "-- kg";
        chart.textContent = "Registra ejercicios para ver tu evolución.";
        return;
    }

    const selectedKey = exerciseNames.has(previousSelection)
        ? previousSelection
        : exerciseNames.keys().next().value;

    select.value = selectedKey;

    // Obtener el peso máximo de cada sesión
    const progress = [];

    workouts
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date))
        .forEach(workout => {

            const matchingExercises = workout.exercises.filter(
                exercise =>
                    exercise.name.trim().toLowerCase() === selectedKey
            );

            if (matchingExercises.length === 0) return;

            const sessionBest = Math.max(
                ...matchingExercises.flatMap(exercise =>
                    exercise.sets.map(set => Number(set.weight))
                )
            );

            progress.push({
                date: workout.date,
                weight: sessionBest
            });
        });

    const maximum = Math.max(
        ...progress.map(item => item.weight)
    );

    bestWeight.textContent = `${maximum} kg`;

    chart.innerHTML = "";

    const bars = document.createElement("div");

    bars.style.display = "flex";
    bars.style.alignItems = "flex-end";
    bars.style.justifyContent = "space-around";
    bars.style.gap = "12px";
    bars.style.height = "220px";
    bars.style.padding = "15px 5px 0";

    progress.forEach(item => {

        const column = document.createElement("div");

        column.style.flex = "1";
        column.style.minWidth = "0";
        column.style.height = "100%";
        column.style.display = "flex";
        column.style.flexDirection = "column";
        column.style.justifyContent = "flex-end";
        column.style.alignItems = "center";
        column.style.gap = "8px";

        const value = document.createElement("span");
        value.textContent = `${item.weight} kg`;
        value.style.fontSize = "11px";
        value.style.color = "#898d82";

        const bar = document.createElement("div");

        const height = maximum > 0
            ? Math.max(4, (item.weight / maximum) * 145)
            : 4;

        bar.style.height = `${height}px`;
        bar.style.width = "100%";
        bar.style.maxWidth = "55px";
        bar.style.background = "#c4f05a";
        bar.style.borderRadius = "6px 6px 0 0";

        const date = document.createElement("span");
        date.textContent = item.date.slice(5);
        date.style.fontSize = "10px";
        date.style.color = "#898d82";

        column.append(value, bar, date);
        bars.appendChild(column);
    });

    chart.appendChild(bars);
}

// ======================================
// RÉCORDS PERSONALES
// ======================================

function renderPersonalRecords() {

    const container = document.getElementById("personalRecords");

    if (!container) return;

    const records = new Map();

    workouts.forEach(workout => {

        workout.exercises.forEach(exercise => {

            const key = exercise.name.trim().toLowerCase();

            exercise.sets.forEach(set => {

                const weight = Number(set.weight);

                if (!Number.isFinite(weight)) return;

                if (
                    !records.has(key) ||
                    weight > records.get(key).weight
                ) {
                    records.set(key, {
                        name: exercise.name.trim(),
                        weight: weight,
                        date: workout.date
                    });
                }
            });
        });
    });

    container.innerHTML = "";

    if (records.size === 0) {
        container.innerHTML = `
            <p class="record-empty">
                Todavía no tienes récords registrados.
            </p>
        `;
        return;
    }

    // Ordenar de mayor a menor peso
    const sortedRecords = [...records.values()]
        .sort((a, b) => b.weight - a.weight);

    sortedRecords.forEach(record => {

        const item = document.createElement("div");
        item.className = "record-item";

        const info = document.createElement("div");

        const name = document.createElement("h4");
        name.textContent = record.name;

        const date = document.createElement("p");
        date.textContent = `Conseguido el ${record.date}`;

        const weight = document.createElement("span");
        weight.className = "record-weight";
        weight.textContent = `${record.weight} kg`;

        info.append(name, date);
        item.append(info, weight);

        container.appendChild(item);
    });
}
function renderPersonalRecords() {
    const container = document.getElementById("personalRecords");

    if (!container) return;

    const records = {};

    workouts.forEach(workout => {
        workout.exercises.forEach(exercise => {
            exercise.sets.forEach(set => {
                const weight = Number(set.weight);

                if (isNaN(weight)) return;

                const name = exercise.name;

                if (!records[name] || weight > records[name].weight) {
                    records[name] = {
                        weight: weight,
                        date: workout.date
                    };
                }
            });
        });
    });

    const sortedRecords = Object.entries(records)
        .sort((a, b) => b[1].weight - a[1].weight);

    if (sortedRecords.length === 0) {
        container.innerHTML = "<p>Aún no hay récords registrados.</p>";
        return;
    }

    container.innerHTML = sortedRecords.map(([name, record]) => `
        <div class="record-item">
            <div>
                <strong>${name}</strong>
                <p>${record.date}</p>
            </div>
            <div class="statistics-value">
                ${record.weight} kg 🏆
            </div>
        </div>
    `).join("");
}

let calendarCurrentDate = new Date();

function renderTrainingCalendar() {
    const calendarDays = document.getElementById("calendarDays");
    const monthLabel = document.getElementById("calendarMonthLabel");

    if (!calendarDays || !monthLabel) return;

    const year = calendarCurrentDate.getFullYear();
    const month = calendarCurrentDate.getMonth();

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // Ajustar para que la semana empiece en lunes
    const startingDay = (firstDay + 6) % 7;

    const trainingDates = new Set(
        workouts.map(workout => workout.date)
    );

    const today = new Date();
    const todayString = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");

    monthLabel.textContent = calendarCurrentDate.toLocaleDateString(
        "es-ES",
        { month: "long", year: "numeric" }
    );

    calendarDays.innerHTML = "";

    // Espacios vacíos antes del primer día
    for (let i = 0; i < startingDay; i++) {
        const empty = document.createElement("div");
        empty.className = "empty-day";
        calendarDays.appendChild(empty);
    }

    // Crear los días del mes
    for (let day = 1; day <= daysInMonth; day++) {
        const dayElement = document.createElement("div");
        const dateString = [
            year,
            String(month + 1).padStart(2, "0"),
            String(day).padStart(2, "0")
        ].join("-");

        dayElement.textContent = day;

        if (trainingDates.has(dateString)) {
            dayElement.classList.add("training-day");
            dayElement.title = "Has entrenado este día";

            dayElement.addEventListener("click", () => {
                document.getElementById("trainingDate").value = dateString;
                renderTrainingHistory();
            });
        }

        if (dateString === todayString) {
            dayElement.classList.add("today");
        }

        calendarDays.appendChild(dayElement);
    }

    // Navegación entre meses
    document.getElementById("prevMonth").onclick = () => {
        calendarCurrentDate.setMonth(calendarCurrentDate.getMonth() - 1);
        renderTrainingCalendar();
    };

    document.getElementById("nextMonth").onclick = () => {
        calendarCurrentDate.setMonth(calendarCurrentDate.getMonth() + 1);
        renderTrainingCalendar();
    };
}


function setupRestTimer(overlay) {
    const display = overlay.querySelector("#timerDisplay");
    const timer = overlay.querySelector(".rest-timer");

    const savedSettings = JSON.parse(
        localStorage.getItem("gymTrackerSettings")
    ) || {};

    const initialSeconds = Number(savedSettings.defaultRest) || 90;

    let remainingSeconds = initialSeconds;
    let interval = null;

    function updateDisplay() {
        const minutes = Math.floor(remainingSeconds / 60);
        const seconds = remainingSeconds % 60;

        display.textContent =
            `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    }

    function stopTimer() {
        clearInterval(interval);
        interval = null;
    }

    function finishTimer() {
        stopTimer();
        timer.classList.add("timer-finished");
        display.textContent = "¡Tiempo!";
        alert("⏱️ ¡Descanso terminado! A por la siguiente serie 💪");
    }


    // Elegir duración
    overlay.querySelectorAll(".timer-presets button").forEach(button => {
        button.addEventListener("click", () => {
            stopTimer();
            remainingSeconds = Number(button.dataset.time);
            timer.classList.remove("timer-finished");
            updateDisplay();
        });
    });

    // Iniciar
    overlay.querySelector("#startTimer").addEventListener("click", () => {
        if (interval !== null) return;

        if (remainingSeconds <= 0) {
            remainingSeconds = 90;
            updateDisplay();
        }

        timer.classList.remove("timer-finished");

        interval = setInterval(() => {
            remainingSeconds--;

            updateDisplay();

            if (remainingSeconds <= 0) {
                finishTimer();
            }
        }, 1000);
    });

    // Pausar
    overlay.querySelector("#pauseTimer").addEventListener("click", () => {
        stopTimer();
    });

    // Reiniciar
    overlay.querySelector("#resetTimer").addEventListener("click", () => {
        stopTimer();
        remainingSeconds = 90;
        timer.classList.remove("timer-finished");
        updateDisplay();
    });

    updateDisplay();
}

function renderTrainingStreaks() {
    const currentElement = document.getElementById("currentStreak");
    const bestElement = document.getElementById("bestStreak");
    const monthlyElement = document.getElementById("monthlyTrainingDays");

    if (!currentElement || !bestElement || !monthlyElement) return;

    // Obtener días únicos de entrenamiento
    const trainingDays = [...new Set(
        workouts.map(workout => workout.date)
    )].sort();

    const dates = trainingDays.map(date => {
        const [year, month, day] = date.split("-").map(Number);
        return new Date(year, month - 1, day);
    });

    // Calcular mejor racha histórica
    let bestStreak = 0;
    let streak = 0;

    dates.forEach((date, index) => {
        if (index === 0) {
            streak = 1;
        } else {
            const difference = Math.round(
                (date - dates[index - 1]) / 86400000
            );

            streak = difference === 1 ? streak + 1 : 1;
        }

        bestStreak = Math.max(bestStreak, streak);
    });

    // Calcular racha actual
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    let currentStreak = 0;

    if (dates.length > 0) {
        const lastDate = dates[dates.length - 1];
        const daysSinceLastTraining = Math.round(
            (today - lastDate) / 86400000
        );

        if (daysSinceLastTraining <= 1) {
            currentStreak = 1;

            for (let i = dates.length - 1; i > 0; i--) {
                const difference = Math.round(
                    (dates[i] - dates[i - 1]) / 86400000
                );

                if (difference === 1) {
                    currentStreak++;
                } else {
                    break;
                }
            }
        }
    }

    // Días entrenados este mes
    const monthlyDays = dates.filter(date =>
        date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth()
    ).length;

    currentElement.textContent = `${currentStreak} días`;
    bestElement.textContent = `${bestStreak} días`;
    monthlyElement.textContent = monthlyDays;
}

function renderMuscleStatistics() {

    const container = document.getElementById("muscleStats");

    if (!container) return;

    container.innerHTML = "";

    const muscleVolumes = {};

    workouts.forEach(workout => {

        workout.exercises.forEach(exercise => {

            const muscle = exercise.muscle;

            if (!muscle) return;

            if (!muscleVolumes[muscle]) {
                muscleVolumes[muscle] = 0;
            }

            exercise.sets.forEach(set => {
                muscleVolumes[muscle] +=
                    Number(set.weight) * Number(set.reps);
            });

        });

    });

    const muscles = Object.entries(muscleVolumes)
        .sort((a, b) => b[1] - a[1]);

    if (muscles.length === 0) {
        container.textContent =
            "Todavía no tienes ejercicios con grupos musculares asignados.";
        return;
    }

    const maxVolume = muscles[0][1] || 1;

    muscles.forEach(([muscle, volume]) => {

        const item = document.createElement("div");
        item.className = "muscle-stat-item";

        const header = document.createElement("div");
        header.className = "muscle-stat-header";

        const name = document.createElement("span");
        name.textContent = muscle;

        const value = document.createElement("span");
        value.textContent =
            `${volume.toLocaleString("es-ES")} kg`;

        header.append(name, value);

        const track = document.createElement("div");
        track.className = "muscle-stat-track";

        const bar = document.createElement("div");
        bar.className = "muscle-stat-bar";

        bar.style.width = `${(volume / maxVolume) * 100}%`;

        track.appendChild(bar);
        item.append(header, track);

        container.appendChild(item);
    });
}

// =============================
// AJUSTES DE GYMTRACKER
// =============================

function loadSettings() {
    const settings = JSON.parse(
        localStorage.getItem("gymTrackerSettings")
    ) || {};

    document.getElementById("userName").value =
        settings.name || "";

    document.getElementById("userWeight").value =
        settings.weight || "";

    document.getElementById("userHeight").value =
        settings.height || "";

    document.getElementById("defaultRest").value =
        settings.defaultRest || "90";

    document.getElementById("themeSelect").value =
        settings.theme || "dark";

    document.body.classList.toggle(
        "light-theme",
        settings.theme === "light"
    );
}

function saveSettings() {
    const settings = {
        name: document.getElementById("userName").value,
        weight: document.getElementById("userWeight").value,
        height: document.getElementById("userHeight").value,
        defaultRest: document.getElementById("defaultRest").value,
        theme: document.getElementById("themeSelect").value
    };

    localStorage.setItem(
        "gymTrackerSettings",
        JSON.stringify(settings)
    );
    updateUserProfile();

    alert("¡Ajustes guardados correctamente! 💪");
}

document.getElementById("saveSettings").addEventListener(
    "click",
    saveSettings
);

loadSettings();
document.getElementById("themeSelect").addEventListener("change", function () {

    document.body.classList.toggle(
        "light-theme",
        this.value === "light"
    );

});
function updateUserProfile() {
    const settings = JSON.parse(
        localStorage.getItem("gymTrackerSettings")
    ) || {};

    const name = settings.name?.trim() || "Usuario";

    document.getElementById("userAvatar").textContent =
        name.charAt(0).toUpperCase();

    document.getElementById("welcomeMessage").textContent =
        `BIENVENIDO DE NUEVO, ${name.toUpperCase()}`;
}

updateUserProfile();
// Registrar la PWA cuando se sirva desde HTTPS o localhost.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("No se pudo registrar el service worker:", error);
    });
  });
}