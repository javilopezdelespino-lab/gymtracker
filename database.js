(() => {
  // Pega aquí la URL del proyecto y la Publishable key de Supabase.
  const SUPABASE_URL = "https://comjbunehmcsnymhnlmc.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_zbnfc_tIBKeePJRRkw5yPQ_MJYfEG93";
  const APP_URL = `${window.location.origin}${window.location.pathname}`;

  const app = document.querySelector(".app-container");
  app.style.display = "none";

  const authScreen = document.createElement("main");
  authScreen.id = "authScreen";
  authScreen.innerHTML = `
    <section class="auth-card">
      <div class="auth-logo">GYM<span>TRACKER</span></div>
      <h1 id="authTitle">Inicia sesión</h1>
      <p class="auth-intro">Guarda y consulta tus entrenamientos desde cualquier dispositivo.</p>
      <form id="authForm">
        <label id="nameLabel" class="auth-field" hidden>
          Nombre
          <input id="authName" type="text" autocomplete="name" maxlength="60" placeholder="Tu nombre">
        </label>
        <label class="auth-field">
          Correo electrónico
          <input id="authEmail" type="email" autocomplete="email" required placeholder="nombre@ejemplo.com">
        </label>
        <label class="auth-field">
          Contraseña
          <input id="authPassword" type="password" autocomplete="current-password" minlength="8" required placeholder="Mínimo 8 caracteres">
        </label>
        <button id="authSubmit" class="auth-submit" type="submit">Entrar</button>
      </form>
      <p id="authMessage" class="auth-message" role="status"></p>
      <button id="authToggle" class="auth-toggle" type="button">¿No tienes cuenta? Regístrate</button>
    </section>
  `;

  const authStyle = document.createElement("style");
  authStyle.textContent = `
    #authScreen { position:fixed; inset:0; z-index:9999; display:grid; place-items:center; overflow:auto; padding:24px; background:#10110f; color:#f2f3ed; font-family:'DM Sans',sans-serif; }
    .auth-card { width:min(100%,430px); padding:32px; border:1px solid #292b26; border-radius:18px; background:#191b17; }
    .auth-logo { margin-bottom:28px; font-size:17px; font-weight:800; letter-spacing:.5px; }
    .auth-logo span { color:#c4f05a; }
    .auth-card h1 { margin:0 0 8px; font-size:28px; }
    .auth-intro { margin:0 0 24px; color:#a0a397; font-size:14px; line-height:1.5; }
    .auth-field { display:flex; flex-direction:column; gap:8px; margin:16px 0; color:#c3c6b9; font-size:13px; }
    .auth-field[hidden] { display:none; }
    .auth-field input { width:100%; padding:13px; border:1px solid #363a30; border-radius:8px; background:#10110f; color:#f2f3ed; font:inherit; }
    .auth-submit { width:100%; margin-top:10px; padding:14px; border:0; border-radius:8px; background:#c4f05a; color:#10110f; font-weight:800; cursor:pointer; }
    .auth-submit:disabled { opacity:.65; cursor:wait; }
    .auth-message { min-height:20px; margin:14px 0 4px; color:#c4f05a; font-size:13px; line-height:1.4; }
    .auth-message.error { color:#ff8585; }
    .auth-toggle { padding:8px 0; border:0; background:none; color:#c4f05a; font:inherit; cursor:pointer; }
    #cloudStatus { position:fixed; right:14px; bottom:14px; z-index:1200; max-width:calc(100vw - 28px); padding:9px 12px; border:1px solid #414a30; border-radius:9px; background:#191b17; color:#c4f05a; font:12px 'DM Sans',sans-serif; }
    #cloudStatus.error { border-color:#633333; color:#ff8585; }
    .auth-logout { margin-top:14px; }
  `;
  document.head.appendChild(authStyle);
  document.body.append(authScreen);

  const message = document.getElementById("authMessage");
  const form = document.getElementById("authForm");
  const submitButton = document.getElementById("authSubmit");
  const nameLabel = document.getElementById("nameLabel");
  const nameInput = document.getElementById("authName");
  let mode = "login";
  let supabaseClient;
  let currentUser;
  let syncQueue = Promise.resolve();
  let syncError = null;
  let localSyncEnabled = false;

  function showMessage(text, isError = false) {
    message.textContent = text;
    message.classList.toggle("error", isError);
  }

 function setCloudStatus(text, isError = false) {
  const status = document.getElementById("cloudStatus");

  // Cuando todo va bien, quitamos el aviso y no mostramos otro.
  if (!isError) {
    status?.remove();
    return;
  }

  // Si hay un error, lo dejamos visible.
  const errorStatus = status || document.createElement("div");
  errorStatus.id = "cloudStatus";
  errorStatus.textContent = text;
  errorStatus.classList.add("error");

  if (!status) {
    document.body.appendChild(errorStatus);
  }
}

  function readLocalJson(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
    } catch {
      return fallback;
    }
  }

  function showMode() {
    const registering = mode === "register";
    document.getElementById("authTitle").textContent = registering ? "Crea tu cuenta" : "Inicia sesión";
    submitButton.textContent = registering ? "Crear cuenta" : "Entrar";
    nameLabel.hidden = !registering;
    nameInput.required = registering;
    document.getElementById("authPassword").autocomplete = registering ? "new-password" : "current-password";
    document.getElementById("authToggle").textContent = registering
      ? "¿Ya tienes cuenta? Inicia sesión"
      : "¿No tienes cuenta? Regístrate";
    showMessage("");
  }

  document.getElementById("authToggle").addEventListener("click", () => {
    mode = mode === "login" ? "register" : "login";
    showMode();
  });

  async function saveProfile(settings) {
    const row = {
      user_id: currentUser.id,
      name: String(settings.name || "").trim(),
      weight: settings.weight === "" || settings.weight == null ? null : Number(settings.weight),
      height: settings.height === "" || settings.height == null ? null : Number(settings.height),
      theme: settings.theme === "light" ? "light" : "dark",
      default_rest: [60, 90, 120, 180].includes(Number(settings.defaultRest))
        ? Number(settings.defaultRest)
        : 90,
      updated_at: new Date().toISOString()
    };
    const { error } = await supabaseClient
      .from("profiles")
      .upsert(row, { onConflict: "user_id" });
    if (error) throw error;
  }

  function workoutRow(workout) {
    return {
      user_id: currentUser.id,
      id: Number(workout.id),
      name: String(workout.name || "Entrenamiento"),
      workout_date: workout.date,
      data: workout,
      updated_at: new Date().toISOString()
    };
  }

  async function saveWorkoutChanges(previous, next) {
    const previousById = new Map(previous.map(item => [String(item.id), item]));
    const nextById = new Map(next.map(item => [String(item.id), item]));
    const changed = next.filter(item => {
      const old = previousById.get(String(item.id));
      return !old || JSON.stringify(old) !== JSON.stringify(item);
    });
    const removed = previous
      .filter(item => !nextById.has(String(item.id)))
      .map(item => Number(item.id));

    if (changed.length) {
      const { error } = await supabaseClient
        .from("gym_workouts")
        .upsert(changed.map(workoutRow), { onConflict: "user_id,id" });
      if (error) throw error;
    }
    if (removed.length) {
      const { error } = await supabaseClient
        .from("gym_workouts")
        .delete()
        .eq("user_id", currentUser.id)
        .in("id", removed);
      if (error) throw error;
    }
  }

  function enqueueSync(task) {
    syncQueue = syncQueue.then(task).then(() => {
      syncError = null;
      setCloudStatus("Sincronizado con la nube");
    }).catch(error => {
      syncError = error;
      console.error("Error al sincronizar GymTracker:", error);
      setCloudStatus("No se pudo sincronizar. Revisa tu conexión.", true);
    });
  }

  function enableLocalStorageSync() {
    if (Storage.prototype.__gymTrackerPatched) return;
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      const isAppStorage = this === window.localStorage;
      const previous = isAppStorage && localSyncEnabled && currentUser
        ? this.getItem(key)
        : null;
      const result = originalSetItem.call(this, key, value);

      if (isAppStorage && localSyncEnabled && currentUser) {
        if (key === "gymWorkouts") {
          let oldWorkouts = [];
          let newWorkouts = [];
          try {
            oldWorkouts = JSON.parse(previous || "[]");
            newWorkouts = JSON.parse(value || "[]");
          } catch (error) {
            console.error("No se pudieron leer los entrenamientos locales:", error);
          }
          enqueueSync(() => saveWorkoutChanges(oldWorkouts, newWorkouts));
        }
        if (key === "gymTrackerSettings") {
          try {
            const settings = JSON.parse(value || "{}");
            enqueueSync(() => saveProfile(settings));
          } catch (error) {
            console.error("No se pudieron leer los ajustes locales:", error);
          }
        }
      }
      return result;
    };
    Storage.prototype.__gymTrackerPatched = true;
  }

  async function prepareUserData() {
    const [workoutResult, profileResult] = await Promise.all([
      supabaseClient
        .from("gym_workouts")
        .select("id,data")
        .eq("user_id", currentUser.id)
        .order("id", { ascending: false }),
      supabaseClient
        .from("profiles")
        .select("user_id,name,weight,height,theme,default_rest,created_at,updated_at")
        .eq("user_id", currentUser.id)
        .maybeSingle()
    ]);
    if (workoutResult.error) throw workoutResult.error;
    if (profileResult.error) throw profileResult.error;

    const remoteWorkouts = (workoutResult.data || [])
      .map(row => row.data)
      .filter(Boolean);
    const localWorkouts = readLocalJson("gymWorkouts", []);
    const remoteIds = new Set(remoteWorkouts.map(item => String(item.id)));
    const localOnly = localWorkouts.filter(item => !remoteIds.has(String(item.id)));
    const mergedWorkouts = [...remoteWorkouts, ...localOnly];

    if (localOnly.length) {
      const { error } = await supabaseClient
        .from("gym_workouts")
        .upsert(localOnly.map(workoutRow), { onConflict: "user_id,id" });
      if (error) throw error;
    }

    const localSettings = readLocalJson("gymTrackerSettings", {});
    const profile = profileResult.data;
    const profileIsNew = !profile || profile.created_at === profile.updated_at;
    const useSavedLocalSettings = profileIsNew && Object.keys(localSettings).length > 0;
    const settings = useSavedLocalSettings
      ? { ...localSettings, name: localSettings.name || profile?.name || "" }
      : {
          name: profile?.name || localSettings.name || "",
          weight: profile?.weight == null ? (localSettings.weight || "") : String(profile.weight),
          height: profile?.height == null ? (localSettings.height || "") : String(profile.height),
          theme: profile?.theme || localSettings.theme || "dark",
          defaultRest: String(profile?.default_rest || localSettings.defaultRest || 90)
        };

    Storage.prototype.setItem.call(localStorage, "gymWorkouts", JSON.stringify(mergedWorkouts));
    Storage.prototype.setItem.call(localStorage, "gymTrackerSettings", JSON.stringify(settings));
    await saveProfile(settings);
    localSyncEnabled = true;
  }

  function addLogoutButton() {
    const settingsHeader = document.querySelector(".settings-header");
    if (!settingsHeader || document.getElementById("authLogout")) return;
    const button = document.createElement("button");
    button.id = "authLogout";
    button.type = "button";
    button.className = "secondary-button auth-logout";
    button.textContent = `Cerrar sesión (${currentUser.email || "cuenta"})`;
    button.addEventListener("click", async () => {
      if (syncError) {
        alert("Hay cambios que no se han sincronizado. Conéctate a internet e inténtalo otra vez antes de cerrar sesión.");
        return;
      }
      await syncQueue;
      const { error } = await supabaseClient.auth.signOut();
      if (error) {
        alert(`No se pudo cerrar sesión: ${error.message}`);
        return;
      }
      localSyncEnabled = false;
      Storage.prototype.removeItem.call(localStorage, "gymWorkouts");
      Storage.prototype.removeItem.call(localStorage, "gymTrackerSettings");
      window.location.reload();
    });
    settingsHeader.appendChild(button);
  }

  function loadExistingApp() {
    if (window.__gymTrackerAppLoaded) return;
    window.__gymTrackerAppLoaded = true;
    const script = document.createElement("script");
    script.src = "./script.js?v=3";
    script.onload = addLogoutButton;
    script.onerror = () => setCloudStatus("No se pudo cargar GymTracker.", true);
    document.body.appendChild(script);
  }

  async function openUserApp(session) {
    currentUser = session.user;
    showMessage("Cargando tus entrenamientos…");
    submitButton.disabled = true;
    try {
      await prepareUserData();
      authScreen.remove();
      app.style.display = "";
      enableLocalStorageSync();
      loadExistingApp();
      setCloudStatus("Conectado a la nube");
    } catch (error) {
      console.error("No se pudieron cargar los datos de GymTracker:", error);
      showMessage(`No se pudieron cargar tus datos: ${error.message}`, true);
      submitButton.disabled = false;
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const email = document.getElementById("authEmail").value.trim();
    const password = document.getElementById("authPassword").value;
    submitButton.disabled = true;
    showMessage(mode === "register" ? "Creando la cuenta…" : "Iniciando sesión…");

    try {
      let result;
      if (mode === "register") {
        result = await supabaseClient.auth.signUp({
          email,
          password,
          options: {
            data: { name: nameInput.value.trim() },
            emailRedirectTo: APP_URL
          }
        });
      } else {
        result = await supabaseClient.auth.signInWithPassword({ email, password });
      }

      if (result.error) throw result.error;
      if (result.data.session) {
        await openUserApp(result.data.session);
      } else {
        showMessage("Cuenta creada. Revisa tu correo y confirma la dirección antes de iniciar sesión.");
        submitButton.disabled = false;
      }
    } catch (error) {
      showMessage(error.message || "No se pudo completar la operación.", true);
      submitButton.disabled = false;
    }
  });

  async function start() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(error => {
        console.error("No se pudo registrar el service worker:", error);
      });
    }

    if (!window.supabase?.createClient) {
      showMessage("No se pudo cargar la conexión con Supabase. Revisa tu conexión a internet.", true);
      return;
    }
    if (SUPABASE_URL.startsWith("PEGA_AQUI") || SUPABASE_PUBLISHABLE_KEY.startsWith("PEGA_AQUI")) {
      showMessage("Falta pegar la Project URL y la Publishable key en database.js.", true);
      return;
    }

    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) {
      showMessage(error.message, true);
      return;
    }
    if (data.session) {
      await openUserApp(data.session);
    }
  }

  start();
})();
