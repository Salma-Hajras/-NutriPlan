/*API (fetch عام)*/
class ApiService {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
  }

  async get(path) {
    const res = await fetch(`${this.baseUrl}${path}`);
    if (!res.ok) throw new Error(`GET ${path} failed with status ${res.status}`);
    return res.json();
  }

  async post(path, body, extraHeaders = {}) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...extraHeaders },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`POST ${path} failed with status ${res.status}`);
    return res.json();
  }
}

/*MealService */
class MealService {
  constructor(apiService) {
    this.api = apiService;
  }

  async getMealById(id) {
    const data = await this.api.get(`/meals/${encodeURIComponent(id)}`);
    return data.result || null;
  }
}

/* NutritionService  */
class NutritionService {
  constructor(apiService, apiKey) {
    this.api = apiService;
    this.apiKey = apiKey;
  }

  async analyzeRecipe(recipeName, ingredients) {
    if (!this.apiKey) {
      console.warn("USDA_API_KEY is empty — skipping nutrition analysis. Add your key in config.js.");
      return null;
    }

    try {
      const ingredientLines = ingredients
        .map(i => `${i.measure || ""} ${i.ingredient || ""}`.trim())
        .filter(Boolean);

      const payload = {
        recipeName: recipeName || "Recipe",
        ingredients: ingredientLines,
      };

      const response = await this.api.post("/nutrition/analyze", payload, {
        "x-api-key": this.apiKey,
      });

      return response.data || null;
    } catch (err) {
      console.warn("Nutrition analysis unavailable:", err.message);
      return null;
    }
  }
}

/*FoodLogStorage*/
class FoodLogStorage {
  constructor(storageKey) {
    this.storageKey = storageKey;
  }

  todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  load() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? JSON.parse(raw) : {};
    } catch (err) {
      console.error("Error reading food log:", err);
      return {};
    }
  }

  save(log) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(log));
    } catch (err) {
      console.error("Error saving food log:", err);
    }
  }

  addEntry(entry) {
    const log = this.load();
    const key = this.todayKey();
    if (!log[key]) log[key] = [];
    log[key].push({
      id: Date.now(),
      name: entry.name,
      calories: entry.calories || 0,
      protein: entry.protein || 0,
      carbs: entry.carbs || 0,
      fat: entry.fat || 0,
      time: new Date().toISOString(),
    });
    this.save(log);
  }
}

/*RecipeDetailPage */
class RecipeDetailPage {
  constructor() {
    this.api = new ApiService(AppConfig.API_BASE);
    this.mealService = new MealService(this.api);
    this.nutritionService = new NutritionService(this.api, AppConfig.USDA_API_KEY);
    this.foodLog = new FoodLogStorage("nutriplan_foodlog");

    this.meal = null;
    this.nutrition = null;

    this.el = {
      loading: document.getElementById("meal-detail-loading"),
      error: document.getElementById("meal-detail-error"),
      errorTitle: document.getElementById("meal-detail-error-title"),
      errorSubtitle: document.getElementById("meal-detail-error-subtitle"),
      content: document.getElementById("meal-detail-content"),
      heroImage: document.getElementById("meal-hero-image"),
      heroBadges: document.getElementById("meal-hero-badges"),
      heroTitle: document.getElementById("meal-hero-title"),
      heroServings: document.getElementById("hero-servings"),
      heroCalories: document.getElementById("hero-calories"),
      ingredientsList: document.getElementById("ingredients-list"),
      ingredientsCount: document.getElementById("ingredients-count"),
      instructionsList: document.getElementById("instructions-list"),
      videoSection: document.getElementById("video-section"),
      videoIframe: document.getElementById("meal-video-iframe"),
      nutritionContainer: document.getElementById("nutrition-facts-container"),
      logMealBtn: document.getElementById("log-meal-btn"),
      backBtn: document.getElementById("back-to-meals-btn"),
    };
  }

  getMealIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get("id");
  }

  async init() {
    this.bindStaticActions();

    const id = this.getMealIdFromUrl();
    if (!id) {
      this.showError("No recipe selected", "Go back and choose a recipe to view its details.");
      return;
    }

    try {
      this.meal = await this.mealService.getMealById(id);
      if (!this.meal) {
        this.showError("Recipe not found", "This recipe may have been removed or the link is invalid.");
        return;
      }

      this.showContent();
      this.renderHero();
      this.renderIngredients();
      this.renderInstructions();
      this.renderVideo();
      this.bindLogButton();

      this.loadNutrition();
    } catch (err) {
      console.error("Error loading recipe:", err);
      this.showError("Something went wrong", "Please try again in a moment.");
    }
  }

  /*  State Switching  */
  showContent() {
    this.el.loading.classList.add("d-none");
    this.el.error.classList.add("d-none");
    this.el.content.classList.remove("d-none");
  }

  showError(title, subtitle) {
    this.el.loading.classList.add("d-none");
    this.el.content.classList.add("d-none");
    this.el.errorTitle.textContent = title;
    this.el.errorSubtitle.textContent = subtitle;
    this.el.error.classList.remove("d-none");
  }

  /*  Rendering  */
  renderHero() {
    const m = this.meal;
    this.el.heroImage.src = m.thumbnail || "";
    this.el.heroImage.alt = m.name || "Recipe";
    this.el.heroTitle.textContent = m.name || "Untitled recipe";

    this.el.heroBadges.innerHTML = "";
    if (m.category) {
      this.el.heroBadges.insertAdjacentHTML(
        "beforeend",
        `<span class="meal-hero-badge badge-category">${m.category}</span>`
      );
    }
    if (m.area) {
      this.el.heroBadges.insertAdjacentHTML(
        "beforeend",
        `<span class="meal-hero-badge badge-area">${m.area}</span>`
      );
    }

    const servingsCount = Array.isArray(m.ingredients) ? m.ingredients.length : null;
    this.el.heroServings.textContent = servingsCount ? `${servingsCount} ingredients` : "—";

    this.el.heroCalories.textContent = "—";
  }

  renderIngredients() {
    const ingredients = Array.isArray(this.meal.ingredients) ? this.meal.ingredients : [];
    this.el.ingredientsCount.textContent = `${ingredients.length} item${ingredients.length !== 1 ? "s" : ""}`;

    this.el.ingredientsList.innerHTML = "";

    ingredients.forEach((ing, index) => {
      const col = document.createElement("div");
      col.className = "col-12 col-md-6";
      const inputId = `ingredient-${index}`;
      col.innerHTML = `
        <div class="ingredient-item" data-index="${index}">
          <input type="checkbox" id="${inputId}">
          <label for="${inputId}">
            <span class="measure">${ing.measure || ""}</span> ${ing.ingredient || ""}
          </label>
        </div>
      `;

      const wrapper = col.querySelector(".ingredient-item");
      const checkbox = col.querySelector("input[type='checkbox']");
      checkbox.addEventListener("change", () => {
        wrapper.classList.toggle("checked", checkbox.checked);
      });

      this.el.ingredientsList.appendChild(col);
    });
  }

  renderInstructions() {
    const steps = Array.isArray(this.meal.instructions) ? this.meal.instructions : [];
    this.el.instructionsList.innerHTML = "";

    steps.forEach((stepText, index) => {
      const step = document.createElement("div");
      step.className = "instruction-step";
      step.innerHTML = `
        <div class="step-number">${index + 1}</div>
        <p>${stepText}</p>
      `;
      this.el.instructionsList.appendChild(step);
    });
  }

  renderVideo() {
    const youtubeUrl = this.meal.youtube;
    if (!youtubeUrl) return;

    const videoId = this.extractYoutubeId(youtubeUrl);
    if (!videoId) return;

    this.el.videoIframe.src = `https://www.youtube.com/embed/${videoId}`;
    this.el.videoSection.classList.remove("d-none");
  }

  extractYoutubeId(url) {
    try {
      const parsed = new URL(url);
      if (parsed.hostname.includes("youtu.be")) {
        return parsed.pathname.replace("/", "");
      }
      return parsed.searchParams.get("v");
    } catch (err) {
      return null;
    }
  }

  /*  Nutrition (Async, Graceful)  */
  async loadNutrition() {
    this.renderNutritionLoading();

    const ingredients = Array.isArray(this.meal.ingredients) ? this.meal.ingredients : [];
    if (ingredients.length === 0) {
      this.renderNutritionUnavailable();
      return;
    }

    this.nutrition = await this.nutritionService.analyzeRecipe(this.meal.name, ingredients);

    if (!this.nutrition) {
      this.renderNutritionUnavailable();
      return;
    }

    this.renderNutritionData(this.nutrition);
  }

  renderNutritionLoading() {
    this.el.nutritionContainer.innerHTML = `
      <div class="loading-state py-3">
        <div class="spinner"></div>
      </div>
    `;
  }

  renderNutritionUnavailable() {
    const missingKey = !AppConfig.USDA_API_KEY;
    const message = missingKey
      ? "Add your USDA API key in <code>js/config.js</code> to see nutrition facts."
      : "Nutrition facts aren't available for this recipe right now.";

    this.el.nutritionContainer.innerHTML = `
      <div class="nutrition-unavailable">
        <i class="fa-solid fa-chart-pie"></i>
        <p class="small mb-0">${message}</p>
      </div>
    `;
  }

  renderNutritionData(data) {
    const totals = data.totals || data;

    const calories = Math.round(totals.calories || 0);
    const protein = Math.round(totals.protein || 0);
    const carbs = Math.round(totals.carbs || 0);
    const fat = Math.round(totals.fat || 0);
    const fiber = Math.round(totals.fiber || 0);
    const sugar = Math.round(totals.sugar || 0);
    const saturatedFat = Math.round(totals.saturatedFat || 0);
    const cholesterol = totals.cholesterol != null ? Math.round(totals.cholesterol) : null;
    const sodium = totals.sodium != null ? Math.round(totals.sodium) : null;

    const maxBar = Math.max(protein, carbs, fat, fiber, sugar, saturatedFat, 1);
    const barPercent = (val) => Math.min(100, Math.round((val / maxBar) * 100));

    this.el.heroCalories.textContent = `${calories} cal`;

    this.el.nutritionContainer.innerHTML = `
      <div class="nutrition-calories-box">
        <p class="cal-label mb-0">Calories</p>
        <p class="cal-value mb-0">${calories}</p>
      </div>

      ${this.nutrientRowHtml("Protein", protein, "g", "protein", barPercent(protein))}
      ${this.nutrientRowHtml("Carbs", carbs, "g", "carbs", barPercent(carbs))}
      ${this.nutrientRowHtml("Fat", fat, "g", "fat", barPercent(fat))}
      ${this.nutrientRowHtml("Fiber", fiber, "g", "fiber", barPercent(fiber))}
      ${this.nutrientRowHtml("Sugar", sugar, "g", "sugar", barPercent(sugar))}
      ${this.nutrientRowHtml("Saturated Fat", saturatedFat, "g", "satfat", barPercent(saturatedFat))}

      ${(cholesterol != null || sodium != null) ? `
        <div class="nutrition-other-grid">
          ${cholesterol != null ? `<span class="other-label">Cholesterol</span><span class="other-value">${cholesterol}mg</span>` : ""}
          ${sodium != null ? `<span class="other-label">Sodium</span><span class="other-value">${sodium}mg</span>` : ""}
        </div>
      ` : ""}
    `;
  }

  nutrientRowHtml(label, value, unit, key, percent) {
    return `
      <div class="nutrient-row">
        <div class="nutrient-row-top">
          <span class="small text-dark"><span class="nutrient-dot dot-${key}"></span>${label}</span>
          <span class="small fw-bold text-dark">${value}${unit}</span>
        </div>
        <div class="nutrient-mini-bar">
          <div class="nutrient-mini-bar-fill fill-${key}" style="width: ${percent}%"></div>
        </div>
      </div>
    `;
  }

  /*  Actions  */
  bindStaticActions() {
    this.el.backBtn.addEventListener("click", () => {
      window.location.href = "index.html";
    });
  }

  bindLogButton() {
    this.el.logMealBtn.addEventListener("click", () => this.logMeal());
  }

  logMeal() {
    const totals = this.nutrition ? (this.nutrition.totals || this.nutrition) : {};
    const calories = Math.round(totals.calories || 0);
    const protein = Math.round(totals.protein || 0);
    const carbs = Math.round(totals.carbs || 0);
    const fat = Math.round(totals.fat || 0);

    this.foodLog.addEntry({
      name: this.meal.name,
      calories,
      protein,
      carbs,
      fat,
    });

    this.showLoggedFeedback();
  }

  showLoggedFeedback() {
    const btn = this.el.logMealBtn;
    const originalHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-check me-2"></i>Logged!`;

    setTimeout(() => {
      btn.disabled = false;
      btn.innerHTML = originalHtml;
    }, 2000);
  }
}

/*
   Init
   */
const recipeDetailPage = new RecipeDetailPage();
recipeDetailPage.init();