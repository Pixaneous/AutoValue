/* =========================================================================
   AutoValuate V2 — Low-Power Editorial Client Logic
   Zero heavy loops, zero blur effects, instant accent theme switching.
   ========================================================================= */

const CATEGORY_ICONS = {
  "SUV & MUV": `<svg viewBox="0 0 96 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M8 34L11 23L22 21L32 10H64L75 20L86 23L88 34Z"/><path d="M33 13V21M52 13V21M64 13L72 20"/><circle cx="26" cy="35" r="7" fill="currentColor" stroke="none"/><circle cx="26" cy="35" r="3" fill="#fff" stroke="none"/><circle cx="71" cy="35" r="7" fill="currentColor" stroke="none"/><circle cx="71" cy="35" r="3" fill="#fff" stroke="none"/></svg>`,
  "Sedan": `<svg viewBox="0 0 96 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M6 34L9 26L23 23L35 12H60L72 23L88 26L90 34Z"/><path d="M47 14V23"/><circle cx="25" cy="35" r="7" fill="currentColor" stroke="none"/><circle cx="25" cy="35" r="3" fill="#fff" stroke="none"/><circle cx="72" cy="35" r="7" fill="currentColor" stroke="none"/><circle cx="72" cy="35" r="3" fill="#fff" stroke="none"/></svg>`,
  "Hatchback": `<svg viewBox="0 0 96 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M14 34L16 17L26 12H55L69 22L83 25L84 34Z"/><path d="M42 13V23"/><circle cx="29" cy="35" r="7" fill="currentColor" stroke="none"/><circle cx="29" cy="35" r="3" fill="#fff" stroke="none"/><circle cx="69" cy="35" r="7" fill="currentColor" stroke="none"/><circle cx="69" cy="35" r="3" fill="#fff" stroke="none"/></svg>`,
  "Two-Wheeler": `<svg viewBox="0 0 96 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="23" cy="34" r="9"/><circle cx="73" cy="34" r="9"/><path d="M23 34L38 18H56L66 25L73 34"/><path d="M56 18L62 10H70"/><path d="M32 34H53L60 23"/></svg>`,
};

const state = {
  user: null,
  history: [],
  options: null,
  insights: null,
  catalog: [],
  activeTab: "menu",
  predictMode: "guided",
  wizardStep: 1,
  selectedCategory: null,
  selectedBrand: "ALL",
  selectedModel: null,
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

function applyAccent(name) {
  const allowed = ["lime", "teal", "rose", "amber"];
  const accent = allowed.includes(name) ? name : "lime";
  document.documentElement.setAttribute("data-accent", accent);
  document.querySelectorAll("[data-accent-pick]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.accentPick === accent);
  });
  try {
    localStorage.setItem("av_accent", accent);
  } catch (_) {}
}

function showScreen(screenId) {
  ["view-login", "view-welcome", "view-app"].forEach((id) => {
    $(id).classList.toggle("hidden", id !== screenId);
  });
  window.scrollTo(0, 0);
}

function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.nav === tabName);
  });
  ["menu", "predict", "catalog", "insights", "about"].forEach((t) => {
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
  hydrateDatasetStats();
  renderMenuCategoryStrip();
  renderWizardCategories();
  renderTrendingGrid();
  renderQuickForm();
  return state.options;
}

async function loadInsights() {
  if (state.insights) return state.insights;
  state.insights = await fetchJSON("/api/insights");
  hydrateDatasetStats();
  return state.insights;
}

async function loadCatalog() {
  const tbody = $("catalog-tbody");
  tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--text-dim);padding:24px;">Loading catalog...</td></tr>`;
  try {
    const data = await fetchJSON("/api/catalog");
    state.catalog = data.items || [];
    renderCatalog();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--danger);padding:24px;">${escapeHtml(err.message)}</td></tr>`;
  }
}

function hydrateDatasetStats() {
  if (state.options) {
    const o = state.options;
    $("login-stat-records").textContent = o.total_records;
    $("login-stat-models").textContent = o.unique_models;
    $("welcome-stat-records").textContent = o.total_records;
    $("welcome-stat-models").textContent = o.unique_models;
    $("welcome-stat-years").textContent = `${o.Year.min}–${o.Year.max}`;
    $("show-all-models-btn").textContent = `Browse All ${o.unique_models} Models`;
  }
  if (state.insights) {
    const ins = state.insights;
    const r2Pct = `${(ins.metrics["R2 Score"] * 100).toFixed(1)}%`;
    $("login-stat-r2").textContent = `${r2Pct} R²`;
    $("welcome-stat-r2").textContent = r2Pct;
    $("hub-r2").textContent = r2Pct;
    $("hub-mae").textContent = `MAE ±${ins.metrics["MAE"].toFixed(2)}L`;
    $("hub-estimators").textContent = `${ins.n_estimators || 50} Estimators`;
    $("insights-model-badge").textContent = `${ins.model_name} · ${ins.n_estimators} trees`;
  }
}

// -------------------------------------------------------------------------
// Auth: Login / Welcome (every login) / Logout
// -------------------------------------------------------------------------
function setupLogin() {
  const pills = document.querySelectorAll("#purpose-options .purpose-pill");
  pills.forEach((pill) => {
    pill.addEventListener("click", () => {
      pills.forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      $("login-purpose").value = pill.dataset.value;
    });
  });

  $("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = $("login-error");
    errBox.classList.add("hidden");

    const payload = {
      name: $("login-name").value.trim(),
      email: $("login-email").value.trim(),
      phone: $("login-phone").value.trim(),
      city: $("login-city").value.trim(),
      purpose: $("login-purpose").value,
    };

    const btn = $("login-submit-btn");
    btn.disabled = true;
    try {
      const data = await fetchJSON("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      state.user = data.user;
      state.history = data.history || [];
      renderUserUI();
      showWelcomeScreen();
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove("hidden");
    } finally {
      btn.disabled = false;
    }
  });
}

function renderUserUI() {
  if (!state.user) return;
  const firstName = state.user.name.split(" ")[0].toUpperCase();
  $("nav-user-initials").textContent = state.user.initials || "U";
  $("nav-user-name").textContent = state.user.name;
  $("nav-user-city").textContent = state.user.city || "India";
  $("menu-greeting").textContent = `WELCOME, ${firstName} // PICK YOUR WORKFLOW`;
  renderHistory();
}

function showWelcomeScreen() {
  if (!state.user) return;
  const firstName = state.user.name.split(" ")[0];
  $("welcome-avatar").textContent = state.user.initials || "U";
  $("welcome-kicker").textContent = state.user.login_count > 1 ? "WELCOME BACK" : "WELCOME";
  $("welcome-title").textContent = `Hello, ${firstName}!`;
  $("welcome-time").textContent = state.user.login_time || "NOW";

  const cells = [
    ["EMAIL", state.user.email],
    ["PURPOSE", state.user.purpose],
    ["LOCATION", state.user.city || "India"],
    ["PHONE", state.user.phone || "Not shared"],
  ];
  $("welcome-user-chips").innerHTML = cells
    .map(
      ([k, v]) => `
      <div class="spec-cell">
        <span>${escapeHtml(k)}</span>
        <strong style="font-size:0.96rem;word-break:break-word;">${escapeHtml(v)}</strong>
      </div>`
    )
    .join("");

  showScreen("view-welcome");
}

async function enterApp(targetTab = "menu") {
  try {
    await fetchJSON("/api/welcome-dismiss", { method: "POST" });
  } catch (_) {}
  showScreen("view-app");
  switchTab(targetTab);
}

async function handleLogout() {
  try {
    await fetchJSON("/api/logout", { method: "POST" });
  } catch (_) {}
  state.user = null;
  state.history = [];
  $("login-form").reset();
  document.querySelectorAll("#purpose-options .purpose-pill").forEach((p, idx) => {
    p.classList.toggle("active", idx === 0);
  });
  $("login-purpose").value = "Buying a Car";
  $("result-panel").classList.add("hidden");
  showScreen("view-login");
}

// -------------------------------------------------------------------------
// Menu Hub: rRw Categories + Trending Vehicles + History
// -------------------------------------------------------------------------
function renderCategoryCards(containerId, onClick) {
  if (!state.options) return;
  const el = $(containerId);
  el.innerHTML = state.options.categories
    .map(
      (cat) => `
      <button type="button" class="cat-card ${state.selectedCategory === cat.id && containerId === "wizard-categories" ? "selected" : ""}" data-cat="${escapeHtml(cat.id)}">
        <div class="cat-card-top">
          <div>
            <h3>${escapeHtml(cat.label)}</h3>
            <p>${escapeHtml(cat.desc)}</p>
          </div>
        </div>
        <div class="cat-svg-box">${CATEGORY_ICONS[cat.id] || ""}</div>
        <div class="cat-card-bottom">
          <span class="cat-count">${cat.model_count} MODELS</span>
          <span class="round-arrow">↗</span>
        </div>
      </button>`
    )
    .join("");

  el.querySelectorAll("[data-cat]").forEach((card) => {
    card.addEventListener("click", () => onClick(card.dataset.cat, card));
  });
}

function renderMenuCategoryStrip() {
  renderCategoryCards("menu-category-strip", (catId) => {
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
      (m, i) => `
      <div class="trend-card ${i === 0 ? "highlight" : ""}">
        <div class="trend-top">
          <span>${escapeHtml(m.brand)} · ${escapeHtml(m.category)}</span>
          <h4>${escapeHtml(m.display_name)}</h4>
        </div>
        <div class="trend-art">${CATEGORY_ICONS[m.category] || ""}</div>
        <div class="trend-foot">
          <strong>₹ ${m.avg_selling_price.toFixed(2)}L</strong>
          <button type="button" class="trend-btn" data-trend-model="${escapeHtml(m.name)}">Predict</button>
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
  const badge = $("menu-history-badge");
  const list = $("history-list");
  const clearBtn = $("clear-history-btn");
  badge.textContent = `${state.history.length} Saved`;

  if (state.history.length === 0) {
    clearBtn.classList.add("hidden");
    list.innerHTML = `<p class="empty-note">No valuations yet — pick a category or launch the Guided Menu to see saved results here.</p>`;
    return;
  }

  clearBtn.classList.remove("hidden");
  list.innerHTML = state.history
    .map(
      (h, i) => `
      <button type="button" class="history-item" data-history-idx="${i}">
        <div class="history-item-top">
          <div>
            <span class="mono-tag soft" style="padding:2px 6px;font-size:0.62rem;">${escapeHtml(h.brand)}</span>
            <strong style="display:block;margin-top:4px;">${escapeHtml(h.car_name)}</strong>
          </div>
          <span class="history-price">₹ ${Number(h.predicted_price).toFixed(2)}L</span>
        </div>
        <div class="history-meta">${h.inputs.Year} · ${escapeHtml(h.inputs.Fuel_Type)} · ${formatNumber(h.inputs.Kms_Driven)} km</div>
        <div class="history-meta">Retained ${h.retention_pct}% · ${escapeHtml(h.timestamp)}</div>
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
// Predict Tab: Guided Wizard & Quick Form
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
    grid.innerHTML = `<p class="empty-note">No models match "${escapeHtml(query)}".</p>`;
    return;
  }

  grid.innerHTML = list
    .map((m) => {
      const selected = state.selectedModel && state.selectedModel.name === m.name;
      return `
        <button type="button" class="model-card ${selected ? "selected" : ""}" data-model-name="${escapeHtml(m.name)}">
          <div class="model-card-top">
            <span class="model-brand">${escapeHtml(m.brand)}</span>
            <span class="model-count">${m.count}x</span>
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
    <div class="review-tile wide"><span>VEHICLE MODEL</span><strong>${escapeHtml(meta ? `${meta.brand} ${meta.display_name}` : state.spec.Car_Name)}</strong></div>
    <div class="review-tile"><span>CATEGORY</span><strong>${escapeHtml(meta ? meta.category : state.selectedCategory || "Vehicle")}</strong></div>
    <div class="review-tile"><span>YEAR</span><strong>${escapeHtml(state.spec.Year)}</strong></div>
    <div class="review-tile"><span>SHOWROOM PRICE</span><strong>₹ ${Number(state.spec.Present_Price).toFixed(2)}L</strong></div>
    <div class="review-tile"><span>KMS DRIVEN</span><strong>${formatNumber(state.spec.Kms_Driven)} km</strong></div>
    <div class="review-tile"><span>FUEL</span><strong>${escapeHtml(state.spec.Fuel_Type)}</strong></div>
    <div class="review-tile"><span>TRANSMISSION</span><strong>${escapeHtml(state.spec.Transmission)}</strong></div>
    <div class="review-tile"><span>SELLER</span><strong>${escapeHtml(state.spec.Seller_Type)}</strong></div>
    <div class="review-tile"><span>OWNERSHIP</span><strong>${escapeHtml(ownerLabel)}</strong></div>
    <div class="review-edit-row">
      <button type="button" class="btn btn-dark-outline" data-review-edit="1">Change Category</button>
      <button type="button" class="btn btn-dark-outline" data-review-edit="2">Change Model</button>
      <button type="button" class="btn btn-dark-outline" data-review-edit="3">Adjust Specs</button>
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
// Prediction & Result Rendering (Low-Power Smooth Transition)
// -------------------------------------------------------------------------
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
    await runPrediction(inputs);
  }
}

function renderResult(data) {
  const panel = $("result-panel");
  panel.classList.remove("hidden");

  $("res-watermark").textContent = data.car_name.toUpperCase().slice(0, 14);
  $("res-category-brand").textContent = `${data.category} · ${data.brand}`;
  $("res-car-name").textContent = data.car_name;
  $("res-spec-line").textContent = `${data.inputs.Year} · ${data.inputs.Fuel_Type} · ${data.inputs.Transmission} · ${data.inputs.Seller_Type} · ${formatNumber(data.inputs.Kms_Driven)} km`;

  $("price-value").textContent = Number(data.predicted_price).toFixed(2);
  $("price-full-inr").textContent = `${data.predicted_price_full} (approx.)`;

  const arcLen = 282.74;
  const pct = Math.max(8, Math.min(100, data.retention_pct || 50));
  $("gauge-arc").style.strokeDashoffset = arcLen * (1 - pct / 100);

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
        <span class="market-arrow">↗</span>
      </a>`
    )
    .join("");

  panel.scrollIntoView({ behavior: "smooth", block: "start" });
}

// -------------------------------------------------------------------------
// Catalog & Insights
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

  $("catalog-count").textContent = `${rows.length} of ${state.catalog.length} entries`;
  const tbody = $("catalog-tbody");
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--text-dim);padding:24px;">No matching listings.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows
    .slice(0, 120)
    .map(
      (r) => `
      <tr>
        <td><strong>${escapeHtml(r.display_name)}</strong><span class="tbl-brand">${escapeHtml(r.brand)}</span></td>
        <td><span class="cat-tag">${escapeHtml(r.category)}</span></td>
        <td>${r.Year}</td>
        <td>${escapeHtml(r.Fuel_Type)} · ${escapeHtml(r.Transmission)}</td>
        <td>${formatNumber(r.Kms_Driven)} km</td>
        <td>₹${r.Present_Price.toFixed(2)}L</td>
        <td class="tbl-price">₹${r.Selling_Price.toFixed(2)}L</td>
        <td><button type="button" class="btn-outline-xs" data-cat-predict="${r.id}">Predict</button></td>
      </tr>`
    )
    .join("");

  tbody.querySelectorAll("[data-cat-predict]").forEach((btn) => {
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
    <div class="spec-cell"><span>R² SCORE (ACCURACY)</span><strong>${(m["R2 Score"] * 100).toFixed(1)}%</strong><small>Raw: ${m["R2 Score"].toFixed(4)}</small></div>
    <div class="spec-cell"><span>MAE (AVG ERROR)</span><strong>₹${m["MAE"].toFixed(2)}L</strong><small>Mean Absolute Error</small></div>
    <div class="spec-cell"><span>RMSE</span><strong>₹${m["RMSE"].toFixed(2)}L</strong><small>Root Mean Sq. Error</small></div>
    <div class="spec-cell"><span>MSE</span><strong>${m["MSE"].toFixed(3)}</strong><small>Mean Squared Error</small></div>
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
  // Accent swatch buttons everywhere
  document.querySelectorAll("[data-accent-pick]").forEach((btn) => {
    btn.addEventListener("click", () => applyAccent(btn.dataset.accentPick));
  });

  // Welcome & Auth
  $("welcome-enter-btn").addEventListener("click", () => enterApp("menu"));
  $("welcome-logout-btn").addEventListener("click", handleLogout);
  document.querySelectorAll("[data-enter-tab]").forEach((btn) => {
    btn.addEventListener("click", () => enterApp(btn.dataset.enterTab));
  });

  // Nav
  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.nav));
  });
  $("user-chip-btn").addEventListener("click", showWelcomeScreen);
  $("logout-btn").addEventListener("click", handleLogout);

  // Menu actions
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
  document.querySelectorAll('[data-action="scroll-history"]').forEach((btn) => {
    btn.addEventListener("click", () => $("history-section").scrollIntoView({ behavior: "smooth" }));
  });
  $("clear-history-btn").addEventListener("click", async () => {
    try {
      const data = await fetchJSON("/api/history/clear", { method: "POST" });
      state.history = data.history || [];
      renderHistory();
    } catch (_) {}
  });

  // Predict controls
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

  $("wizard-predict-btn").addEventListener("click", () => runPrediction(state.spec));
  $("quick-form").addEventListener("submit", (e) => {
    e.preventDefault();
    runPrediction({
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
    applyAccent(localStorage.getItem("av_accent") || "lime");
  } catch (_) {
    applyAccent("lime");
  }
  setupLogin();
  wireEvents();
  Promise.allSettled([loadOptions(), loadInsights()]);

  try {
    const sess = await fetchJSON("/api/session");
    if (sess.authenticated && sess.user) {
      state.user = sess.user;
      state.history = sess.history || [];
      renderUserUI();
      if (sess.show_welcome) showWelcomeScreen();
      else {
        showScreen("view-app");
        switchTab("menu");
      }
      return;
    }
  } catch (_) {}
  showScreen("view-login");
}

init();
