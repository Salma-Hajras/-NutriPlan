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
}

/* MealsService*/
class MealsService {
  constructor(apiService) {
    this.api = apiService;
  }

  async searchMeals(query = "", area = "") {
    let path = `/meals/search?limit=25`;
    if (query) path += `&q=${encodeURIComponent(query)}`;
    if (area) path += `&area=${encodeURIComponent(area)}`;
    const data = await this.api.get(path);
    return data.results || [];
  }

  async getAreas() {
    const data = await this.api.get(`/meals/areas`);
    return data.results || [];
  }
}

/*
   CATEGORIES — بيانات ثابتة لأقسام "Browse by Meal Type"
   */
const CATEGORIES = [
  { name: "Beef", icon: "fa-drumstick-bite", color: "red" },
  { name: "Chicken", icon: "fa-drumstick-bite", color: "amber" },
  { name: "Dessert", icon: "fa-cake-candles", color: "pink" },
  { name: "Lamb", icon: "fa-drumstick-bite", color: "orange" },
  { name: "Miscellaneous", icon: "fa-bowl-rice", color: "slate" },
  { name: "Pasta", icon: "fa-bowl-food", color: "yellow" },
  { name: "Pork", icon: "fa-bacon", color: "rose" },
  { name: "Seafood", icon: "fa-fish", color: "cyan" },
  { name: "Side", icon: "fa-plate-wheat", color: "green" },
  { name: "Starter", icon: "fa-utensils", color: "teal" },
  { name: "Vegan", icon: "fa-leaf", color: "emerald" },
  { name: "Vegetarian", icon: "fa-seedling", color: "lime" },
];

/* AreaFilterManager  */
class AreaFilterManager {
  constructor(containerId, onAreaSelected) {
    this.container = document.getElementById(containerId);
    this.onAreaSelected = onAreaSelected;
    this.currentArea = "";
  }

  async load(mealsService) {
    const areas = await mealsService.getAreas();
    this.render(areas);
  }

  render(areas) {
    areas.forEach(area => {
      const btn = document.createElement("button");
      btn.className = "area-filter-btn";
      btn.dataset.area = area.name;
      btn.textContent = area.name;
      this.container.appendChild(btn);
    });

    this.container.querySelectorAll(".area-filter-btn").forEach(btn => {
      btn.addEventListener("click", () => this.handleClick(btn));
    });
  }

  handleClick(btn) {
    this.setActiveButton(btn);
    this.currentArea = btn.dataset.area;
    this.onAreaSelected(this.currentArea);
  }

  setActiveButton(activeBtn) {
    this.container.querySelectorAll(".area-filter-btn").forEach(b => b.classList.remove("active"));
    activeBtn.classList.add("active");
  }

  resetToAll() {
    this.currentArea = "";
    const allBtn = this.container.querySelector('.area-filter-btn[data-area=""]');
    if (allBtn) this.setActiveButton(allBtn);
  }
}

/* CategoryFilterManager */
class CategoryFilterManager {
  constructor(containerId, onCategorySelected) {
    this.container = document.getElementById(containerId);
    this.onCategorySelected = onCategorySelected;
  }

  render() {
    CATEGORIES.forEach(cat => {
      const col = document.createElement("div");
      col.className = "col-6 col-md-3 col-lg-2";
      col.innerHTML = `
        <div class="category-card category-${cat.color} d-flex align-items-center gap-2" data-category="${cat.name}">
          <div class="category-icon icon-${cat.color}">
            <i class="fa-solid ${cat.icon}"></i>
          </div>
          <h3 class="fs-6 fw-bold text-dark mb-0">${cat.name}</h3>
        </div>
      `;
      this.container.appendChild(col);
    });

    this.container.querySelectorAll(".category-card").forEach(card => {
      card.addEventListener("click", () => this.handleClick(card));
    });
  }

  handleClick(card) {
    this.container.querySelectorAll(".category-card").forEach(c => c.classList.remove("active"));
    card.classList.add("active");
    this.onCategorySelected(card.dataset.category);
  }

  clearActive() {
    this.container.querySelectorAll(".category-card").forEach(c => c.classList.remove("active"));
  }
}

/* RecipesRenderer  */
class RecipesRenderer {
  constructor(containerId, countId) {
    this.container = document.getElementById(containerId);
    this.countText = document.getElementById(countId);
    this.currentView = "grid";
  }

  setView(view) {
    this.currentView = view;
  }

  showLoading() {
    this.container.innerHTML = `
      <div class="loading-state">
        <div class="spinner"></div>
        <p class="text-secondary small mt-3 mb-0">Loading recipes...</p>
      </div>
    `;
  }

  showError() {
    this.container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">
          <i class="fa-solid fa-triangle-exclamation"></i>
        </div>
        <p class="text-secondary fs-5 mb-0">Something went wrong. Please try again.</p>
      </div>
    `;
  }

  showEmpty() {
    this.container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">
          <i class="fa-solid fa-magnifying-glass"></i>
        </div>
        <p class="text-secondary fs-5 mb-0">No recipes found. Try a different search term.</p>
      </div>
    `;
  }

  updateCount(count) {
    if (this.countText) {
      this.countText.textContent = `Showing ${count} recipe${count !== 1 ? "s" : ""}`;
    }
  }

  getShortDescription(meal) {
    const instructionsText = Array.isArray(meal.instructions)
      ? meal.instructions.join(" ")
      : (typeof meal.instructions === "string" ? meal.instructions : "");
    return instructionsText ? instructionsText.slice(0, 100) + "..." : "No instructions available.";
  }

  render(meals) {
    this.container.innerHTML = "";
    this.container.classList.toggle("list-view", this.currentView === "list");
    this.updateCount(meals.length);

    if (meals.length === 0) {
      this.showEmpty();
      return;
    }

    const colClass = this.currentView === "list" ? "col-12 col-md-6" : "col-6 col-md-4 col-lg-3";

    meals.forEach(meal => {
      const col = document.createElement("div");
      col.className = colClass;
      col.innerHTML = `
        <div class="recipe-card" data-meal-id="${meal.id}">
          <div class="recipe-card-img-wrap">
            <img src="${meal.thumbnail}" alt="${meal.name}" loading="lazy">
            <div class="recipe-badges">
              <span class="recipe-badge"><i class="fa-solid fa-tag"></i>${meal.category}</span>
              ${meal.area ? `<span class="recipe-badge"><i class="fa-solid fa-globe"></i>${meal.area}</span>` : ""}
            </div>
          </div>
          <div class="recipe-card-body">
            <h3>${meal.name}</h3>
            <p class="recipe-desc">${this.getShortDescription(meal)}</p>
            <div class="recipe-footer">
              <span class="footer-cat"><i class="fa-solid fa-utensils"></i> ${meal.category}</span>
              <span class="footer-area"><i class="fa-solid fa-globe"></i> ${meal.area || "International"}</span>
            </div>
          </div>
        </div>
      `;
      col.querySelector(".recipe-card").addEventListener("click", () => {
        window.location.href = `recipe-details.html?id=${meal.id}`;
      });
      this.container.appendChild(col);
    });
  }
}

/* ViewToggle */
class ViewToggle {
  constructor(gridBtnId, listBtnId, onChange) {
    this.gridBtn = document.getElementById(gridBtnId);
    this.listBtn = document.getElementById(listBtnId);
    this.onChange = onChange;

    if (this.gridBtn) this.gridBtn.addEventListener("click", () => this.setView("grid"));
    if (this.listBtn) this.listBtn.addEventListener("click", () => this.setView("list"));
  }

  setView(view) {
    const activeBtn = view === "grid" ? this.gridBtn : this.listBtn;
    const inactiveBtn = view === "grid" ? this.listBtn : this.gridBtn;

    activeBtn.classList.add("bg-white", "shadow-sm");
    activeBtn.querySelector("i").classList.remove("text-secondary");
    activeBtn.querySelector("i").classList.add("text-dark");

    inactiveBtn.classList.remove("bg-white", "shadow-sm");
    inactiveBtn.querySelector("i").classList.remove("text-dark");
    inactiveBtn.querySelector("i").classList.add("text-secondary");

    this.onChange(view);
  }
}

/*RecipesPage */
class RecipesPage {
  constructor() {
    this.api = new ApiService(AppConfig.API_BASE);
    this.mealsService = new MealsService(this.api);

    this.renderer = new RecipesRenderer("recipes-container", "recipes-count");
    this.areaManager = new AreaFilterManager("area-filters-container", (area) => this.handleAreaChange(area));
    this.categoryManager = new CategoryFilterManager("categories-grid", (category) => this.handleCategoryChange(category));
    this.viewToggle = new ViewToggle("grid-view-btn", "list-view-btn", (view) => this.handleViewChange(view));

    this.searchInput = document.getElementById("search-input");
    this.searchTimeout = null;
    this.searchRequestId = 0;
    this.allMeals = [];
  }

  async init() {
    this.bindSearch();
    this.categoryManager.render();
    await this.areaManager.load(this.mealsService);
    this.fetchAndRender("chicken");
  }

  bindSearch() {
    this.searchInput.addEventListener("input", (e) => {
      const query = e.target.value.trim();

      this.areaManager.resetToAll();
      this.categoryManager.clearActive();

      clearTimeout(this.searchTimeout);
      this.searchTimeout = setTimeout(() => {
        if (query.length === 0) {
          this.fetchAndRender("chicken");
        } else if (query.length >= 3) {
          this.fetchAndRender(query);
        }
      }, 400);
    });
  }

  handleAreaChange(area) {
    this.categoryManager.clearActive();
    this.searchInput.value = "";
    if (area) {
      this.fetchAndRender("", area);
    } else {
      this.fetchAndRender("chicken");
    }
  }

  handleCategoryChange(category) {
    this.areaManager.resetToAll();
    this.searchInput.value = category;
    this.fetchAndRender(category);
  }

  handleViewChange(view) {
    this.renderer.setView(view);
    this.renderer.render(this.allMeals);
  }

  async fetchAndRender(query = "", area = "") {
    const thisRequestId = ++this.searchRequestId;
    this.renderer.showLoading();

    try {
      const meals = await this.mealsService.searchMeals(query, area);
      if (thisRequestId !== this.searchRequestId) return;

      this.allMeals = meals;
      this.renderer.render(meals);
    } catch (err) {
      console.error("Error fetching meals:", err);
      if (thisRequestId !== this.searchRequestId) return;
      this.renderer.showError();
    }
  }
}

/*Init*/
const recipesPage = new RecipesPage();
recipesPage.init();