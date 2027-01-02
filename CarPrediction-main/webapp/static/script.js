/* =========================================================================
   AutoValuate — Open Storefront + Action-Triggered Login & Welcome
   Inspired by Spinny / Cars24 / CarDekho / OLX
   ========================================================================= */

const CATEGORY_ICONS = {
  "SUV & MUV": `<svg viewBox="0 0 96 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M8 34L11 23L22 21L32 10H64L75 20L86 23L88 34Z"/><path d="M33 13V21M52 13V21M64 13L72 20"/><circle cx="26" cy="35" r="7" fill="var(--surface)"/><circle cx="71" cy="35" r="7" fill="var(--surface)"/></svg>`,
  "Sedan": `<svg viewBox="0 0 96 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M6 34L9 26L23 23L35 12H60L72 23L88 26L90 34Z"/><path d="M47 14V23"/><circle cx="25" cy="35" r="7" fill="var(--surface)"/><circle cx="72" cy="35" r="7" fill="var(--surface)"/></svg>`,
  "Hatchback": `<svg viewBox="0 0 96 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M14 34L16 17L26 12H55L69 22L83 25L84 34Z"/><path d="M42 13V23"/><circle cx="29" cy="35" r="7" fill="var(--surface)"/><circle cx="69" cy="35" r="7" fill="var(--surface)"/></svg>`,
  "Two-Wheeler": `<svg viewBox="0 0 96 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="23" cy="34" r="9"/><circle cx="73" cy="34" r="9"/><path d="M23 34L38 18H56L66 25L73 34"/><path d="M56 18L62 10H70"/><path d="M32 34H53L60 23"/></svg>`,
};

const state = {
  user: null,
  history: [],
  options: null,
  insights: null,
  catalog: [],
  activeTab: "home",
  predictMode: "guided",
  wizardStep: 1,
  selectedCategory: null,
  selectedBrand: "ALL",
  selectedModel: null,
  pendingAction: null,
  spec: {
    Car_Name: "",
    Year: 2015,
    Present_Price: 6.5,
    Kms_Driven: 32000,
    Fuel_Type: "Petrol",
    Seller_Type: "Dealer",
    Transmission: "Manual",
    Owner: 0,
  },
};

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString("en-IN");
}

function applyTheme(theme) {
  const mode = theme === "dark" ? "dark" : "light";
  if (mode === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
  document.querySelectorAll("[data-theme-pick]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.themePick === mode);
  });
  try {
    localStorage.setItem("av_theme", mode);
  } catch (_) {}
}

function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.nav === tabName);
  });
  ["home", "predict", "catalog", "insights", "about"].forEach((t) => {
    const el = $(`tab-${t}`);
    if (el) el.classList.toggle("hidden", t !== tabName);
  });
  if (tabName === "catalog" && state.catalog.length === 0) {
    loadCatalog();
  }
  if (tabName === "insights") {
    loadInsights().then(renderInsights);
  }
  window.scrollTo(0, 0);
}

async function fetchJSON(url, opts = {}) {
  const res = await fetch(url, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

async function loadOptions() {
  if (state.options) return state.options;
  state.options = await fetchJSON("/api/options");
  hydrateStats();
  renderHeroSelector();
  renderHomeCategories();
  renderWizardCategories();
  renderTrendingGrid();
  renderQuickForm();
  return state.options;
}

async function loadInsights() {
  if (state.insights) return state.insights;
  state.insights = await fetchJSON("/api/insights");
  hydrateStats();
  return state.insights;
}

async function loadCatalog() {
  const grid = $("catalog-cards-grid");
  grid.innerHTML = `<p style="color:var(--muted);">Loading vehicles...</p>`;
  try {
    const data = await fetchJSON("/api/catalog");
    state.catalog = data.items || [];
    renderCatalog();
  } catch (err) {
    grid.innerHTML = `<p style="color:var(--danger);">${escapeHtml(err.message)}</p>`;
  }
}

function hydrateStats() {
  if (state.options) {
    const o = state.options;
    $("welcome-stat-records").textContent = o.total_records;
    $("welcome-stat-models").textContent = o.unique_models;
    $("welcome-stat-years").textContent = `${o.Year.min}–${o.Year.max}`;
    $("show-all-models-btn").textContent = `Browse All ${o.unique_models} Models`;
  }
  if (state.insights) {
    const ins = state.insights;
    $("welcome-stat-r2").textContent = `${(ins.metrics["R2 Score"] * 100).toFixed(1)}%`;
    $("insights-model-badge").textContent = `${ins.model_name} · ${ins.n_estimators} trees`;
  }
}

// -------------------------------------------------------------------------
// Auth: Open-First, Action-Triggered Login & Welcome Modal
// -------------------------------------------------------------------------
function updateAuthHeader() {
  const loggedIn = Boolean(state.user);
  $("open-login-btn").classList.toggle("hidden", loggedIn);
  $("auth-user-box").classList.toggle("hidden", !loggedIn);
  if (loggedIn) {
    $("nav-user-initials").textContent = state.user.initials || "U";
    $("nav-user-name").textContent = state.user.name;
    $("nav-user-city").textContent = state.user.city || "India";
  }
  renderHistory();
}

function openLoginModal(contextText, onSuccess = null) {
  state.pendingAction = onSuccess;
  $("login-context-msg").textContent =
    contextText || "Sign in with your details to unlock your instant valuation report and save your checks.";
  $("login-error").classList.add("hidden");
  $("modal-login").classList.remove("hidden");
  $("login-name").focus();
}

function closeLoginModal() {
  $("modal-login").classList.add("hidden");
}

function showWelcomeModal() {
  if (!state.user) return;
  const firstName = state.user.name.split(" ")[0];
  $("welcome-avatar").textContent = state.user.initials || "U";
  $("welcome-kicker").textContent =
    state.user.login_count > 1 ? "Welcome back" : "Signed in successfully";
  $("welcome-title").textContent = `Welcome, ${firstName}!`;
  $("welcome-time").textContent = `Signed in on ${state.user.login_time || "just now"}`;

  const chips = [
    ["Mobile", state.user.phone],
    ["Email", state.user.email],
    ["City", state.user.city || "India"],
    ["Purpose", state.user.purpose],
  ];
  $("welcome-user-chips").innerHTML = chips
    .map(([k, v]) => `<span class="welcome-chip"><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</span>`)
    .join("");

  $("welcome-enter-btn").textContent = state.pendingAction
    ? "View Fair Price Report →"
    : "Continue to AutoValuate →";
  $("modal-welcome").classList.remove("hidden");
}

async function dismissWelcomeModal() {
  $("modal-welcome").classList.add("hidden");
  try {
    await fetchJSON("/api/welcome-dismiss", { method: "POST" });
  } catch (_) {}
  if (typeof state.pendingAction === "function") {
    const fn = state.pendingAction;
    state.pendingAction = null;
    await fn();
  }
}

function setupLogin() {
  const pills = document.querySelectorAll("#purpose-options .purpose-pill");
  pills.forEach((pill) => {
    pill.addEventListener("click", () => {
      pills.forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      $("login-purpose").value = pill.dataset.value;
    });
  });

  // Strict 10-digit Indian mobile input mask & live feedback
  const phoneInput = $("login-phone");
  const phoneHint = $("phone-hint");
  phoneInput.addEventListener("input", () => {
    const digits = phoneInput.value.replace(/\D/g, "").slice(0, 10);
    phoneInput.value = digits;
    if (digits.length === 0) {
      phoneHint.textContent = "10 digits starting with 6–9";
      phoneHint.className = "field-hint";
    } else if (/^[6-9]\d{9}$/.test(digits)) {
      phoneHint.textContent = "✓ Valid 10-digit mobile number";
      phoneHint.className = "field-hint ok";
    } else {
      phoneHint.textContent = `Enter 10 digits starting with 6–9 (${digits.length}/10)`;
      phoneHint.className = "field-hint bad";
    }
  });

  $("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = $("login-error");
    errBox.classList.add("hidden");

    const name = $("login-name").value.trim().replace(/\s+/g, " ");
    const email = $("login-email").value.trim();
    const phone = $("login-phone").value.replace(/\D/g, "");
    const city = $("login-city").value.trim();
    const purpose = $("login-purpose").value;

    if (!/^[A-Za-z][A-Za-z\s.'-]{1,49}$/.test(name)) {
      errBox.textContent = "Please enter a valid full name (2–50 letters).";
      errBox.classList.remove("hidden");
      return;
    }
    if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email)) {
      errBox.textContent = "Please enter a valid email address.";
      errBox.classList.remove("hidden");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      errBox.textContent = "Please enter a valid 10-digit Indian mobile number starting with 6–9.";
      errBox.classList.remove("hidden");
      phoneInput.focus();
      return;
    }

    const btn = $("login-submit-btn");
    btn.disabled = true;
    try {
      const data = await fetchJSON("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, city, purpose }),
      });
      state.user = data.user;
      state.history = data.history || [];
      updateAuthHeader();
      closeLoginModal();
      showWelcomeModal();
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove("hidden");
    } finally {
      btn.disabled = false;
    }
  });
}

async function handleLogout() {
  try {
    await fetchJSON("/api/logout", { method: "POST" });
  } catch (_) {}
  state.user = null;
  state.history = [];
  state.pendingAction = null;
  $("modal-welcome").classList.add("hidden");
  $("login-form").reset();
  $("phone-hint").textContent = "10 digits starting with 6–9";
  $("phone-hint").className = "field-hint";
  document.querySelectorAll("#purpose-options .purpose-pill").forEach((p, i) => {
    p.classList.toggle("active", i === 0);
  });
  $("login-purpose").value = "Buying a Car";
  updateAuthHeader();
}

// -------------------------------------------------------------------------
// Home Storefront Widgets
// -------------------------------------------------------------------------
function renderHeroSelector() {
  if (!state.options) return;
  const catSel = $("hero-cat-select");
  const modSel = $("hero-model-select");

  const populateModels = () => {
    const cat = catSel.value;
    const list = (state.options.models_meta || []).filter(
      (m) => cat === "ALL" || m.category === cat
    );
    modSel.innerHTML = list
      .map((m) => `<option value="${escapeHtml(m.name)}">${escapeHtml(m.brand)} ${escapeHtml(m.display_name)}</option>`)
      .join("");
  };

  catSel.addEventListener("change", populateModels);
  populateModels();

  $("hero-quick-go").addEventListener("click", () => {
    const meta = state.options.models_meta.find((m) => m.name === modSel.value);
    if (!meta) return;
    selectModelDefaults(meta);
    switchTab("predict");
    setPredictMode("guided");
    goToStep(3);
  });
}

function renderCategoryCards(containerId, onClick) {
  if (!state.options) return;
  const el = $(containerId);
  el.innerHTML = state.options.categories
    .map(
      (cat) => `
      <button type="button" class="cat-card ${state.selectedCategory === cat.id && containerId === "wizard-categories" ? "selected" : ""}" data-cat="${escapeHtml(cat.id)}">
        <div class="cat-svg-box">${CATEGORY_ICONS[cat.id] || ""}</div>
        <h3>${escapeHtml(cat.label)}</h3>
        <p>${escapeHtml(cat.desc)}</p>
        <span class="cat-count">${cat.model_count} models →</span>
      </button>`
    )
    .join("");

  el.querySelectorAll("[data-cat]").forEach((card) => {
    card.addEventListener("click", () => onClick(card.dataset.cat, card));
  });
}

function renderHomeCategories() {
  renderCategoryCards("home-category-grid", (catId) => {
    openGuidedWithCategory(catId);
  });
}

function renderWizardCategories() {
  renderCategoryCards("wizard-categories", (catId, card) => {
    state.selectedCategory = catId;
    state.selectedBrand = "ALL";
    $("wizard-categories").querySelectorAll(".cat-card").forEach((c) => c.classList.remove("selected"));
    card.classList.add("selected");
    $("step1-next-btn").disabled = false;
    goToStep(2);
  });
}

function renderTrendingGrid() {
  if (!state.options) return;
  const models = state.options.models_meta || [];
  const preferred = ["fortuner", "city", "swift", "Royal Enfield Classic 350"];
  let picked = preferred
    .map((name) => models.find((m) => m.name.toLowerCase() === name.toLowerCase()))
    .filter(Boolean);
  if (picked.length < 4) {
    for (const m of models) {
      if (!picked.includes(m)) picked.push(m);
      if (picked.length === 4) break;
    }
  }

  const grid = $("trending-grid");
  grid.innerHTML = picked
    .map(
      (m) => `
      <div class="trend-card">
        <div class="trend-stage">
          <div class="trend-top">
            <span>${escapeHtml(m.brand)} · ${escapeHtml(m.category)}</span>
            <h4>${escapeHtml(m.display_name)}</h4>
          </div>
          <div class="trend-art">${CATEGORY_ICONS[m.category] || ""}</div>
        </div>
        <div class="trend-foot">
          <strong>₹ ${m.avg_selling_price.toFixed(2)}L avg</strong>
          <button type="button" class="btn btn-primary btn-sm" data-trend-model="${escapeHtml(m.name)}">Check Price <span class="btn-arrow">→</span></button>
        </div>
      </div>`
    )
    .join("");

  grid.querySelectorAll("[data-trend-model]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const meta = state.options.models_meta.find((m) => m.name === btn.dataset.trendModel);
      if (!meta) return;
      selectModelDefaults(meta);
      switchTab("predict");
      setPredictMode("guided");
      goToStep(3);
    });
  });
}

function renderHistory() {
  const sec = $("history-section");
  const list = $("history-list");
  if (!state.user || state.history.length === 0) {
    sec.classList.add("hidden");
    return;
  }
  sec.classList.remove("hidden");
  list.innerHTML = state.history
    .map(
      (h, i) => `
      <button type="button" class="history-item" data-history-idx="${i}">
        <div class="history-item-top">
          <strong>${escapeHtml(h.car_name)}</strong>
          <span class="history-price">₹ ${Number(h.predicted_price).toFixed(2)}L</span>
        </div>
        <div class="history-meta">${h.inputs.Year} · ${escapeHtml(h.inputs.Fuel_Type)} · ${formatNumber(h.inputs.Kms_Driven)} km</div>
      </button>`
    )
    .join("");

  list.querySelectorAll("[data-history-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = state.history[Number(btn.dataset.historyIdx)];
      if (!item) return;
      loadSpecsAndPredict(item.inputs, false);
    });
  });
}

// -------------------------------------------------------------------------
// Price Estimator: Guided Wizard & Quick Form
// -------------------------------------------------------------------------
function setPredictMode(mode) {
  state.predictMode = mode;
  $("mode-guided-btn").classList.toggle("active", mode === "guided");
  $("mode-quick-btn").classList.toggle("active", mode === "quick");
  $("guided-wizard").classList.toggle("hidden", mode !== "guided");
  $("quick-form").classList.toggle("hidden", mode !== "quick");
}

function goToStep(step) {
  state.wizardStep = step;
  for (let i = 1; i <= 4; i++) {
    const el = $(`wizard-step-${i}`);
    if (el) el.classList.toggle("hidden", i !== step);
  }
  document.querySelectorAll(".stepper .step-item").forEach((btn) => {
    const s = Number(btn.dataset.step);
    btn.classList.toggle("active", s === step);
    btn.classList.toggle("done", s < step);
  });
  if (step === 2) {
    renderBrandPills();
    renderWizardModels();
  } else if (step === 3) {
    renderWizardSpecs();
  } else if (step === 4) {
    renderReviewCard();
  }
}

function openGuidedWithCategory(catId) {
  switchTab("predict");
  setPredictMode("guided");
  state.selectedCategory = catId;
  state.selectedBrand = "ALL";
  $("step1-next-btn").disabled = false;
  renderWizardCategories();
  goToStep(2);
}

function getCategoryFilteredModels() {
  if (!state.options) return [];
  const all = state.options.models_meta || [];
  if (!state.selectedCategory || state.selectedCategory === "ALL") return all;
  return all.filter((m) => m.category === state.selectedCategory);
}

function renderBrandPills() {
  const catModels = getCategoryFilteredModels();
  const titleMap = {
    "SUV & MUV": "Choose an SUV or MUV model",
    "Sedan": "Choose a Sedan model",
    "Hatchback": "Choose a Hatchback model",
    "Two-Wheeler": "Choose a Bike or Scooter model",
    "ALL": "Choose from all vehicle models",
  };
  $("step2-title").textContent = titleMap[state.selectedCategory] || "Select your vehicle model";

  const brands = [...new Set(catModels.map((m) => m.brand))].sort();
  const container = $("brand-filter-pills");
  if (brands.length <= 1) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = [
    `<button type="button" class="filter-pill ${state.selectedBrand === "ALL" ? "active" : ""}" data-brand="ALL">All (${catModels.length})</button>`,
    ...brands.map(
      (b) => `<button type="button" class="filter-pill ${state.selectedBrand === b ? "active" : ""}" data-brand="${escapeHtml(b)}">${escapeHtml(b)}</button>`
    ),
  ].join("");

  container.querySelectorAll("[data-brand]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedBrand = btn.dataset.brand;
      renderBrandPills();
      renderWizardModels();
    });
  });
}

function renderWizardModels() {
  const query = ($("model-search").value || "").trim().toLowerCase();
  let list = getCategoryFilteredModels();
  if (state.selectedBrand !== "ALL") list = list.filter((m) => m.brand === state.selectedBrand);
  if (query) {
    list = list.filter(
      (m) =>
        m.display_name.toLowerCase().includes(query) ||
        m.brand.toLowerCase().includes(query) ||
        m.category.toLowerCase().includes(query)
    );
  }

  const grid = $("wizard-models");
  if (list.length === 0) {
    grid.innerHTML = `<p style="color:var(--muted);">No models match "${escapeHtml(query)}".</p>`;
    return;
  }

  grid.innerHTML = list
    .map((m) => {
      const selected = state.selectedModel && state.selectedModel.name === m.name;
      return `
        <button type="button" class="model-card ${selected ? "selected" : ""}" data-model-name="${escapeHtml(m.name)}">
          <div class="model-card-top">
            <span class="model-brand">${escapeHtml(m.brand)}</span>
            <span class="model-count">${m.count} listings</span>
          </div>
          <h4>${escapeHtml(m.display_name)}</h4>
          <span class="model-meta">${m.min_year === m.max_year ? m.min_year : `${m.min_year}–${m.max_year}`} · ${escapeHtml(m.fuel_types.join("/"))}</span>
          <div class="model-price-row">
            <span>Avg Resale</span>
            <strong>₹ ${m.avg_selling_price.toFixed(2)}L</strong>
          </div>
        </button>`;
    })
    .join("");

  grid.querySelectorAll(".model-card").forEach((card) => {
    card.addEventListener("click", () => {
      const meta = state.options.models_meta.find((m) => m.name === card.dataset.modelName);
      if (!meta) return;
      selectModelDefaults(meta);
      $("step2-next-btn").disabled = false;
      goToStep(3);
    });
  });
}

function selectModelDefaults(meta) {
  state.selectedModel = meta;
  state.selectedCategory = meta.category;
  state.spec = {
    Car_Name: meta.name,
    Year: meta.default_year,
    Present_Price: meta.default_price,
    Kms_Driven: meta.default_kms,
    Fuel_Type: meta.default_fuel,
    Seller_Type: meta.default_seller,
    Transmission: meta.default_transmission,
    Owner: meta.default_owner,
  };
}

function renderPillGroup(containerId, values, currentVal, onSelect, labelFn = (v) => v) {
  const el = $(containerId);
  el.innerHTML = values
    .map(
      (v) =>
        `<button type="button" class="opt-pill ${String(v) === String(currentVal) ? "active" : ""}" data-val="${escapeHtml(v)}">${escapeHtml(labelFn(v))}</button>`
    )
    .join("");
  el.querySelectorAll(".opt-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      onSelect(btn.dataset.val);
      renderPillGroup(containerId, values, btn.dataset.val, onSelect, labelFn);
    });
  });
}

function renderWizardSpecs() {
  if (!state.options) return;
  if (!state.selectedModel && state.options.models_meta.length > 0) {
    selectModelDefaults(state.options.models_meta[0]);
  }
  const meta = state.selectedModel;
  $("step3-model-label").textContent = meta ? `${meta.brand} ${meta.display_name}` : "dataset";
  $("step3-cat-badge").textContent = meta ? meta.category : "Vehicle";

  renderPillGroup("spec-fuel-pills", state.options.Fuel_Type, state.spec.Fuel_Type, (v) => (state.spec.Fuel_Type = v));
  renderPillGroup("spec-trans-pills", state.options.Transmission, state.spec.Transmission, (v) => (state.spec.Transmission = v));
  renderPillGroup("spec-seller-pills", state.options.Seller_Type, state.spec.Seller_Type, (v) => (state.spec.Seller_Type = v));
  renderPillGroup(
    "spec-owner-pills",
    state.options.Owner,
    state.spec.Owner,
    (v) => (state.spec.Owner = Number(v)),
    (v) => (Number(v) === 0 ? "1st Owner (0)" : Number(v) === 1 ? "2nd Owner (1)" : `${Number(v) + 1}th Owner (${v})`)
  );

  const yrMin = state.options.Year.min;
  const yrMax = state.options.Year.max;
  $("spec-year").min = $("spec-year-range").min = yrMin;
  $("spec-year").max = $("spec-year-range").max = yrMax;
  $("spec-year").value = $("spec-year-range").value = state.spec.Year;
  $("spec-year-min").textContent = yrMin;
  $("spec-year-max").textContent = yrMax;

  const prMin = state.options.Present_Price.min;
  const prMax = state.options.Present_Price.max;
  $("spec-price").min = $("spec-price-range").min = prMin;
  $("spec-price").max = $("spec-price-range").max = prMax;
  $("spec-price").value = $("spec-price-range").value = state.spec.Present_Price;
  $("spec-price-min").textContent = `₹${prMin}L`;
  $("spec-price-max").textContent = `₹${prMax}L`;
  $("spec-price-hint").textContent = meta ? `Avg ₹${meta.avg_present_price.toFixed(2)}L` : "";

  const kmSliderMax = Math.max(200000, Math.min(state.options.Kms_Driven.max, 250000));
  $("spec-kms").min = $("spec-kms-range").min = state.options.Kms_Driven.min;
  $("spec-kms").max = state.options.Kms_Driven.max;
  $("spec-kms-range").max = kmSliderMax;
  $("spec-kms").value = state.spec.Kms_Driven;
  $("spec-kms-range").value = Math.min(state.spec.Kms_Driven, kmSliderMax);
  $("spec-kms-max").textContent = `${formatNumber(kmSliderMax)}+ km`;

  updateLiveHints();
}

function updateLiveHints() {
  const age = 2026 - Number(state.spec.Year || 2015);
  $("spec-age-hint").textContent = `Age: ${age} yr${age === 1 ? "" : "s"}`;

  const medianKm = (state.options && state.options.median_km) || 32000;
  const kms = Number(state.spec.Kms_Driven || 0);
  const hint = $("spec-kms-hint");
  if (kms <= medianKm * 0.65) hint.textContent = "Low mileage";
  else if (kms <= medianKm * 1.15) hint.textContent = "Average usage";
  else hint.textContent = "High mileage";
}

function renderReviewCard() {
  const meta = state.selectedModel;
  const ownerLabel = Number(state.spec.Owner) === 0 ? "1st Owner (0 prev)" : `${state.spec.Owner} prev owner(s)`;

  $("review-summary-card").innerHTML = `
    <div class="review-tile wide"><span>Vehicle Model</span><strong>${escapeHtml(meta ? `${meta.brand} ${meta.display_name}` : state.spec.Car_Name)}</strong></div>
    <div class="review-tile"><span>Category</span><strong>${escapeHtml(meta ? meta.category : state.selectedCategory || "Vehicle")}</strong></div>
    <div class="review-tile"><span>Year</span><strong>${escapeHtml(state.spec.Year)}</strong></div>
    <div class="review-tile"><span>Showroom Price</span><strong>₹ ${Number(state.spec.Present_Price).toFixed(2)}L</strong></div>
    <div class="review-tile"><span>Kms Driven</span><strong>${formatNumber(state.spec.Kms_Driven)} km</strong></div>
    <div class="review-tile"><span>Fuel</span><strong>${escapeHtml(state.spec.Fuel_Type)}</strong></div>
    <div class="review-tile"><span>Transmission</span><strong>${escapeHtml(state.spec.Transmission)}</strong></div>
    <div class="review-tile"><span>Seller</span><strong>${escapeHtml(state.spec.Seller_Type)}</strong></div>
    <div class="review-tile"><span>Ownership</span><strong>${escapeHtml(ownerLabel)}</strong></div>
    <div class="review-edit-row">
      <button type="button" class="btn btn-outline btn-sm" data-review-edit="1">Change Category</button>
      <button type="button" class="btn btn-outline btn-sm" data-review-edit="2">Change Model</button>
      <button type="button" class="btn btn-outline btn-sm" data-review-edit="3">Adjust Specs</button>
    </div>
  `;

  $("review-summary-card")
    .querySelectorAll("[data-review-edit]")
    .forEach((btn) => btn.addEventListener("click", () => goToStep(Number(btn.dataset.reviewEdit))));
}

function renderQuickForm() {
  if (!state.options) return;
  const o = state.options;
  $("quick-fields").innerHTML = `
    <div class="field">
      <label for="qf-Car_Name">Vehicle Model</label>
      <select id="qf-Car_Name">${o.models_meta.map((m) => `<option value="${escapeHtml(m.name)}">${escapeHtml(m.display_name)} (${escapeHtml(m.category)})</option>`).join("")}</select>
    </div>
    <div class="field"><label for="qf-Year">Manufacture Year</label><input type="number" id="qf-Year" min="${o.Year.min}" max="${o.Year.max}" value="${o.Year.default}"></div>
    <div class="field"><label for="qf-Present_Price">Showroom (₹ Lakhs)</label><input type="number" id="qf-Present_Price" step="0.01" min="${o.Present_Price.min}" max="${o.Present_Price.max}" value="${o.Present_Price.default}"></div>
    <div class="field"><label for="qf-Kms_Driven">Kms Driven</label><input type="number" id="qf-Kms_Driven" step="100" min="${o.Kms_Driven.min}" max="${o.Kms_Driven.max}" value="${o.Kms_Driven.default}"></div>
    <div class="field"><label for="qf-Fuel_Type">Fuel Type</label><select id="qf-Fuel_Type">${o.Fuel_Type.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("")}</select></div>
    <div class="field"><label for="qf-Seller_Type">Seller Type</label><select id="qf-Seller_Type">${o.Seller_Type.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("")}</select></div>
    <div class="field"><label for="qf-Transmission">Transmission</label><select id="qf-Transmission">${o.Transmission.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("")}</select></div>
    <div class="field"><label for="qf-Owner">Previous Owners</label><select id="qf-Owner">${o.Owner.map((v) => `<option value="${v}">${v === 0 ? "0 (First Owner)" : v}</option>`).join("")}</select></div>
  `;

  $("qf-Car_Name").addEventListener("change", (e) => {
    const meta = o.models_meta.find((m) => m.name === e.target.value);
    if (!meta) return;
    $("qf-Year").value = meta.default_year;
    $("qf-Present_Price").value = meta.default_price;
    $("qf-Kms_Driven").value = meta.default_kms;
    $("qf-Fuel_Type").value = meta.default_fuel;
    $("qf-Seller_Type").value = meta.default_seller;
    $("qf-Transmission").value = meta.default_transmission;
    $("qf-Owner").value = meta.default_owner;
  });
}

// -------------------------------------------------------------------------
// Action-Gated Prediction (Prompts Login Only When Unlocking Valuation)
// -------------------------------------------------------------------------
async function requestValuation(payload) {
  if (!state.user) {
    openLoginModal(
      "Sign in with your details to unlock your instant valuation report.",
      () => runPrediction(payload)
    );
    return;
  }
  await runPrediction(payload);
}

async function runPrediction(payload) {
  const errBox = $("error-box");
  errBox.classList.add("hidden");
  try {
    const data = await fetchJSON("/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (Array.isArray(data.history)) {
      state.history = data.history;
      renderHistory();
    }
    renderResult(data);
  } catch (err) {
    errBox.textContent = err.message || "Prediction failed.";
    errBox.classList.remove("hidden");
  }
}

async function loadSpecsAndPredict(inputs, stayOnWizard = false) {
  await loadOptions();
  const meta = state.options.models_meta.find((m) => m.name === inputs.Car_Name);
  if (meta) state.selectedModel = meta;
  state.selectedCategory = meta ? meta.category : "ALL";
  state.spec = { ...inputs };
  switchTab("predict");
  setPredictMode("guided");
  if (stayOnWizard) {
    goToStep(3);
  } else {
    goToStep(4);
    await requestValuation(inputs);
  }
}

function animatePrice(target) {
  const el = $("price-value");
  const t0 = performance.now();
  const dur = 680;
  function tick(now) {
    const p = Math.min(1, (now - t0) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = (target * eased).toFixed(2);
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function renderResult(data) {
  const panel = $("result-panel");
  panel.classList.remove("hidden");

  $("res-category-brand").textContent = `${data.category} · ${data.brand}`;
  $("res-car-name").textContent = data.car_name;
  $("res-spec-line").textContent = `${data.inputs.Year} · ${data.inputs.Fuel_Type} · ${data.inputs.Transmission} · ${data.inputs.Seller_Type} · ${formatNumber(data.inputs.Kms_Driven)} km`;

  animatePrice(Number(data.predicted_price));
  $("price-full-inr").textContent = `${data.predicted_price_full} (approx.)`;

  const arc = $("res-gauge-arc");
  if (arc) {
    const arcLen = 276.46;
    const pct = Math.max(8, Math.min(100, data.retention_pct || 50));
    arc.style.strokeDashoffset = arcLen;
    requestAnimationFrame(() => {
      setTimeout(() => {
        arc.style.strokeDashoffset = arcLen * (1 - pct / 100);
      }, 40);
    });
  }

  $("range-text").textContent = `₹${data.low_price.toFixed(2)}L – ₹${data.high_price.toFixed(2)}L`;
  $("range-low").textContent = `Low ₹${data.low_price.toFixed(2)}L`;
  $("range-mid").textContent = `Est. ₹${data.predicted_price.toFixed(2)}L`;
  $("range-high").textContent = `High ₹${data.high_price.toFixed(2)}L`;

  const span = Math.max(0.1, data.high_price - data.low_price);
  const rel = Math.max(0, Math.min(1, (data.predicted_price - data.low_price) / span));
  $("range-pin").style.left = `${12 + rel * 76}%`;

  $("res-retention").textContent = `${data.retention_pct}%`;
  $("res-depreciation").textContent = `₹ ${data.depreciation_amt.toFixed(2)}L`;
  $("res-age").textContent = `${data.car_age} yrs`;
  $("res-mileage-yr").textContent = `${formatNumber(data.mileage_per_year)} km`;

  const cmp = $("res-dataset-compare");
  if (data.similar_avg_price !== null && data.similar_count > 0) {
    const diff = data.predicted_price - data.similar_avg_price;
    const dir = diff >= 0 ? "above" : "below";
    cmp.textContent = `Benchmark: ${data.similar_count} listing(s) avg ₹${data.similar_avg_price.toFixed(2)}L (₹${Math.abs(diff).toFixed(2)}L ${dir} avg)`;
    cmp.classList.remove("hidden");
  } else {
    cmp.classList.add("hidden");
  }

  $("features-list").innerHTML = (data.features || []).map((f) => `<li>${escapeHtml(f)}</li>`).join("");
  $("marketplace-links").innerHTML = (data.marketplaces || [])
    .map(
      (m) => `
      <a class="market-card" href="${escapeHtml(m.url)}" target="_blank" rel="noopener noreferrer">
        <div><strong>${escapeHtml(m.name)}</strong><small>${escapeHtml(m.desc || "")}</small></div>
        <span>↗</span>
      </a>`
    )
    .join("");

  panel.scrollIntoView({ behavior: "smooth", block: "start" });
}

// -------------------------------------------------------------------------
// Browse Cars Card Grid & Insights
// -------------------------------------------------------------------------
function renderCatalog() {
  const q = ($("catalog-search").value || "").trim().toLowerCase();
  const cat = $("catalog-cat-filter").value;
  const fuel = $("catalog-fuel-filter").value;
  const sortBy = $("catalog-sort").value;

  let rows = [...state.catalog];
  if (cat !== "ALL") rows = rows.filter((r) => r.category === cat);
  if (fuel !== "ALL") rows = rows.filter((r) => r.Fuel_Type === fuel);
  if (q) {
    rows = rows.filter(
      (r) =>
        r.display_name.toLowerCase().includes(q) ||
        r.brand.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }
  if (sortBy === "price-desc") rows.sort((a, b) => b.Selling_Price - a.Selling_Price);
  if (sortBy === "price-asc") rows.sort((a, b) => a.Selling_Price - b.Selling_Price);
  if (sortBy === "year-desc") rows.sort((a, b) => b.Year - a.Year);
  if (sortBy === "kms-asc") rows.sort((a, b) => a.Kms_Driven - b.Kms_Driven);

  $("catalog-count").textContent = `${rows.length} of ${state.catalog.length} vehicles`;
  const grid = $("catalog-cards-grid");
  if (rows.length === 0) {
    grid.innerHTML = `<p style="color:var(--muted);">No matching vehicles found.</p>`;
    return;
  }

  grid.innerHTML = rows
    .slice(0, 60)
    .map(
      (r) => `
      <div class="car-listing-card">
        <div class="car-listing-banner">
          <div>
            <span class="car-listing-brand">${escapeHtml(r.brand)} · ${escapeHtml(r.category)}</span>
            <h3>${escapeHtml(r.display_name)}</h3>
          </div>
          ${CATEGORY_ICONS[r.category] || ""}
        </div>
        <div class="car-listing-body">
          <div class="car-listing-specs">
            <span>${r.Year}</span>
            <span>${escapeHtml(r.Fuel_Type)}</span>
            <span>${escapeHtml(r.Transmission)}</span>
            <span>${formatNumber(r.Kms_Driven)} km</span>
          </div>
          <div class="car-listing-foot">
            <div class="car-listing-price">
              <strong>₹ ${r.Selling_Price.toFixed(2)}L</strong>
              <small>Showroom ₹${r.Present_Price.toFixed(2)}L</small>
            </div>
            <button type="button" class="btn btn-primary btn-sm" data-cat-predict="${r.id}">Check Price <span class="btn-arrow">→</span></button>
          </div>
        </div>
      </div>`
    )
    .join("");

  grid.querySelectorAll("[data-cat-predict]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const row = state.catalog.find((i) => i.id === Number(btn.dataset.catPredict));
      if (!row) return;
      loadSpecsAndPredict(
        {
          Car_Name: row.Car_Name,
          Year: row.Year,
          Present_Price: row.Present_Price,
          Kms_Driven: row.Kms_Driven,
          Fuel_Type: row.Fuel_Type,
          Seller_Type: row.Seller_Type,
          Transmission: row.Transmission,
          Owner: row.Owner,
        },
        false
      );
    });
  });
}

function renderInsights() {
  if (!state.insights) return;
  const ins = state.insights;
  const m = ins.metrics;

  $("insights-metrics-grid").innerHTML = `
    <div class="metric-tile"><span>R² Score (Accuracy)</span><strong>${(m["R2 Score"] * 100).toFixed(1)}%</strong><small>Raw: ${m["R2 Score"].toFixed(4)}</small></div>
    <div class="metric-tile"><span>MAE (Avg Error)</span><strong>₹${m["MAE"].toFixed(2)}L</strong><small>Mean Absolute Error</small></div>
    <div class="metric-tile"><span>RMSE</span><strong>₹${m["RMSE"].toFixed(2)}L</strong><small>Root Mean Sq. Error</small></div>
    <div class="metric-tile"><span>MSE</span><strong>${m["MSE"].toFixed(3)}</strong><small>Mean Squared Error</small></div>
  `;

  const fi = ins.feature_importance || [];
  const maxImp = Math.max(1, ...fi.map((x) => x.importance));
  $("feature-imp-bars").innerHTML = fi
    .slice(0, 10)
    .map(
      (x) => `
      <div>
        <div class="bar-row-top"><span>${escapeHtml(x.feature)}</span><strong>${x.importance.toFixed(2)}%</strong></div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.max(1.5, (x.importance / maxImp) * 100)}%"></div></div>
      </div>`
    )
    .join("");

  const d = ins.distributions;
  const block = (title, obj) => `
    <div class="dist-group">
      <h4>${escapeHtml(title)}</h4>
      <div class="dist-chips">
        ${Object.entries(obj)
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => `<div class="dist-chip"><span>${escapeHtml(k)}</span><strong>${v}</strong></div>`)
          .join("")}
      </div>
    </div>`;

  $("dataset-distributions").innerHTML =
    block("Category", d.category) +
    block("Fuel Type", d.fuel) +
    block("Transmission", d.transmission) +
    block("Seller Type", d.seller);
}

// -------------------------------------------------------------------------
// Events & Bootstrap
// -------------------------------------------------------------------------
function wireEvents() {
  // Theme menu
  document.querySelectorAll("[data-theme-pick]").forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.themePick));
  });

  // Nav & Auth
  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.nav));
  });
  $("open-login-btn").addEventListener("click", () =>
    openLoginModal("Sign in with your details to save valuations and unlock reports.", null)
  );
  $("login-close-btn").addEventListener("click", closeLoginModal);
  $("user-chip-btn").addEventListener("click", showWelcomeModal);
  $("logout-btn").addEventListener("click", handleLogout);
  $("welcome-enter-btn").addEventListener("click", dismissWelcomeModal);
  $("welcome-logout-btn").addEventListener("click", () => {
    handleLogout().then(() => openLoginModal("Sign in with another account.", null));
  });

  // Global navbar search -> Browse Cars
  $("global-search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = $("global-search-input").value.trim();
    $("catalog-search").value = q;
    switchTab("catalog");
    if (state.catalog.length > 0) renderCatalog();
  });

  // Quick home actions
  document.querySelectorAll('[data-action="start-guided"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab("predict");
      setPredictMode("guided");
      goToStep(1);
    });
  });
  document.querySelectorAll('[data-action="start-quick"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab("predict");
      setPredictMode("quick");
    });
  });
  $("clear-history-btn").addEventListener("click", async () => {
    try {
      const data = await fetchJSON("/api/history/clear", { method: "POST" });
      state.history = data.history || [];
      renderHistory();
    } catch (_) {}
  });

  // Estimator controls
  $("mode-guided-btn").addEventListener("click", () => setPredictMode("guided"));
  $("mode-quick-btn").addEventListener("click", () => setPredictMode("quick"));
  $("quick-switch-guided").addEventListener("click", () => setPredictMode("guided"));

  document.querySelectorAll(".stepper .step-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = Number(btn.dataset.step);
      if (target === 1 || state.selectedCategory || state.selectedModel) goToStep(target);
    });
  });
  document.querySelectorAll("[data-goto]").forEach((btn) => {
    btn.addEventListener("click", () => goToStep(Number(btn.dataset.goto)));
  });
  $("show-all-models-btn").addEventListener("click", () => {
    state.selectedCategory = "ALL";
    state.selectedBrand = "ALL";
    $("step1-next-btn").disabled = false;
    goToStep(2);
  });
  $("step1-next-btn").addEventListener("click", () => goToStep(2));
  $("step2-next-btn").addEventListener("click", () => goToStep(3));
  $("model-search").addEventListener("input", renderWizardModels);

  const syncPair = (numId, rangeId, key, isFloat = false) => {
    const parse = isFloat ? parseFloat : parseInt;
    $(numId).addEventListener("input", (e) => {
      const val = parse(e.target.value);
      if (!Number.isNaN(val)) {
        state.spec[key] = val;
        $(rangeId).value = Math.min(Number($(rangeId).max), Math.max(Number($(rangeId).min), val));
        updateLiveHints();
      }
    });
    $(rangeId).addEventListener("input", (e) => {
      const val = parse(e.target.value);
      state.spec[key] = val;
      $(numId).value = val;
      updateLiveHints();
    });
  };
  syncPair("spec-year", "spec-year-range", "Year", false);
  syncPair("spec-price", "spec-price-range", "Present_Price", true);
  syncPair("spec-kms", "spec-kms-range", "Kms_Driven", false);

  $("wizard-predict-btn").addEventListener("click", () => requestValuation(state.spec));
  $("quick-form").addEventListener("submit", (e) => {
    e.preventDefault();
    requestValuation({
      Car_Name: $("qf-Car_Name").value,
      Year: Number($("qf-Year").value),
      Present_Price: Number($("qf-Present_Price").value),
      Kms_Driven: Number($("qf-Kms_Driven").value),
      Fuel_Type: $("qf-Fuel_Type").value,
      Seller_Type: $("qf-Seller_Type").value,
      Transmission: $("qf-Transmission").value,
      Owner: Number($("qf-Owner").value),
    });
  });

  $("res-edit-btn").addEventListener("click", () => {
    setPredictMode("guided");
    goToStep(3);
    $("guided-wizard").scrollIntoView({ behavior: "smooth" });
  });
  $("res-another-btn").addEventListener("click", () => {
    $("result-panel").classList.add("hidden");
    setPredictMode("guided");
    goToStep(1);
    $("guided-wizard").scrollIntoView({ behavior: "smooth" });
  });

  ["catalog-search", "catalog-cat-filter", "catalog-fuel-filter", "catalog-sort"].forEach((id) => {
    $(id).addEventListener(id === "catalog-search" ? "input" : "change", renderCatalog);
  });
}

async function init() {
  try {
    applyTheme(localStorage.getItem("av_theme") || "light");
  } catch (_) {
    applyTheme("light");
  }
  setupLogin();
  wireEvents();
  Promise.allSettled([loadOptions(), loadInsights()]);

  try {
    const sess = await fetchJSON("/api/session");
    if (sess.authenticated && sess.user) {
      state.user = sess.user;
      state.history = sess.history || [];
      updateAuthHeader();
      if (sess.show_welcome) showWelcomeModal();
    } else {
      updateAuthHeader();
    }
  } catch (_) {
    updateAuthHeader();
  }
}

init();
