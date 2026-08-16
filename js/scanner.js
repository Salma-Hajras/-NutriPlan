let currentCategory = "";
let currentGradeFilter = "";
let allProducts = [];
let searchTimeout;
let searchRequestId = 0;

const CATEGORY_ICONS = {
  "snacks": { icon: "fa-cookie", cls: "prod-cat-snacks" },
  "beverages": { icon: "fa-bottle-water", cls: "prod-cat-beverage" },
  "dairies": { icon: "fa-cheese", cls: "prod-cat-dairy" },
  "cheeses": { icon: "fa-cheese", cls: "prod-cat-cheese" },
  "yogurts": { icon: "fa-ice-cream", cls: "prod-cat-yogurt" },
  "chocolates": { icon: "fa-cookie-bite", cls: "prod-cat-chocolate" },
  "biscuits": { icon: "fa-cookie", cls: "prod-cat-biscuits" },
  "ice-creams": { icon: "fa-ice-cream", cls: "prod-cat-icecream" },
  "breakfast-cereals": { icon: "fa-wheat-awn", cls: "prod-cat-cereal" },
  "breads": { icon: "fa-bread-slice", cls: "prod-cat-breads" },
  "waters": { icon: "fa-glass-water", cls: "prod-cat-water" },
  "sodas": { icon: "fa-bottle-water", cls: "prod-cat-soda" },
  "coffees": { icon: "fa-mug-hot", cls: "prod-cat-coffee" },
  "teas": { icon: "fa-mug-saucer", cls: "prod-cat-tea" },
  "fruits": { icon: "fa-apple-whole", cls: "prod-cat-fruits" },
  "vegetables": { icon: "fa-carrot", cls: "prod-cat-vegetables" },
  "meats": { icon: "fa-drumstick-bite", cls: "prod-cat-meats" },
  "fishes": { icon: "fa-fish", cls: "prod-cat-fish" },
  "plant-based-foods": { icon: "fa-seedling", cls: "prod-cat-plant" },
  "chips-and-fries": { icon: "fa-bowl-food", cls: "prod-cat-chips" },
  "sauces": { icon: "fa-jar", cls: "prod-cat-sauces" },
  "spreads": { icon: "fa-jar", cls: "prod-cat-spreads" },
  "pastas": { icon: "fa-bowl-food", cls: "prod-cat-pastas" },
  "desserts": { icon: "fa-cake-candles", cls: "prod-cat-desserts" },
};
const DEFAULT_CATEGORY_ICON = { icon: "fa-box", cls: "prod-cat-default" };
const PLACEHOLDER_IMG = "https://placehold.co/300x300?text=No+Image";

/*  Categories  */
async function fetchProductCategories() {
  try {
    const res = await fetch(`${API_BASE}/products/categories`);
    const data = await res.json();
    renderCategoryButtons(data.results || []);
  } catch (err) {
    console.error("Error fetching product categories:", err);
  }
}

function renderCategoryButtons(categories) {
  const container = document.getElementById("product-categories-scroll");
  container.innerHTML = "";

  categories.forEach(cat => {
    const meta = CATEGORY_ICONS[cat.id] || DEFAULT_CATEGORY_ICON;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `product-category-btn ${meta.cls}`;
    btn.dataset.category = cat.id;
    btn.innerHTML = `<i class="fa-solid ${meta.icon} me-2"></i>${cat.name}`;
    container.appendChild(btn);
  });

  document.querySelectorAll(".product-category-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".product-category-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");

      currentCategory = btn.dataset.category;
      document.getElementById("product-search-input").value = "";
      document.getElementById("barcode-input").value = "";

      fetchByCategory(currentCategory);
    });
  });
}

/*  Loading / Empty / Error states  */
function showProductsLoading() {
  document.getElementById("products-loading").classList.remove("d-none");
  document.getElementById("products-empty").classList.add("d-none");
  document.getElementById("products-grid").innerHTML = "";
}

function hideProductsLoading() {
  document.getElementById("products-loading").classList.add("d-none");
}

function showEmptyState(title, subtitle) {
  const empty = document.getElementById("products-empty");
  empty.querySelector("p.fs-5").textContent = title;
  empty.querySelector("p.small").textContent = subtitle;
  empty.classList.remove("d-none");
  document.getElementById("products-grid").innerHTML = "";
}

/*  Fetch: Category / Search / Barcode  */
async function fetchByCategory(categoryId) {
  const thisRequestId = ++searchRequestId;
  showProductsLoading();

  try {
    const res = await fetch(`${API_BASE}/products/category/${encodeURIComponent(categoryId)}`);
    const data = await res.json();
    if (thisRequestId !== searchRequestId) return;

    allProducts = data.results || [];
    updateCountText(data.pagination);
    renderProducts(filteredProducts());
  } catch (err) {
    console.error("Error fetching products by category:", err);
    if (thisRequestId !== searchRequestId) return;
    updateCountText(null, "");
    showEmptyState("Something went wrong", "Please try again in a moment");
  } finally {
    if (thisRequestId === searchRequestId) hideProductsLoading();
  }
}

async function searchProducts(query) {
  const thisRequestId = ++searchRequestId;
  showProductsLoading();

  try {
    const res = await fetch(`${API_BASE}/products/search?q=${encodeURIComponent(query)}&page=1&limit=24`);
    const data = await res.json();
    if (thisRequestId !== searchRequestId) return;

    allProducts = data.results || [];
    updateCountText(data.pagination);
    renderProducts(filteredProducts());
  } catch (err) {
    console.error("Error searching products:", err);
    if (thisRequestId !== searchRequestId) return;
    updateCountText(null, "");
    showEmptyState("Something went wrong", "Please try again in a moment");
  } finally {
    if (thisRequestId === searchRequestId) hideProductsLoading();
  }
}

async function lookupBarcode(code) {
  const thisRequestId = ++searchRequestId;
  showProductsLoading();

  try {
    const res = await fetch(`${API_BASE}/products/barcode/${encodeURIComponent(code)}`);
    if (!res.ok) throw new Error("Product not found");

    const data = await res.json();
    if (thisRequestId !== searchRequestId) return;

    const product = data.result;
    if (!product) {
      allProducts = [];
      updateCountText(null, "");
      showEmptyState("No product found", "Check the barcode number and try again");
      return;
    }

    allProducts = [product];
    updateCountText(null, "Found 1 product");
    renderProducts(allProducts);
  } catch (err) {
    console.error("Error looking up barcode:", err);
    if (thisRequestId !== searchRequestId) return;
    allProducts = [];
    updateCountText(null, "");
    showEmptyState("No product found", "Check the barcode number and try again");
  } finally {
    if (thisRequestId === searchRequestId) hideProductsLoading();
  }
}

/*  Rendering  */
function updateCountText(pagination, customText) {
  const countText = document.getElementById("products-count");
  if (!countText) return;

  if (customText !== undefined) {
    countText.textContent = customText;
  } else if (pagination) {
    countText.textContent = `Showing ${allProducts.length} of ${pagination.total} product${pagination.total !== 1 ? "s" : ""}`;
  } else {
    countText.textContent = "";
  }
}

function filteredProducts() {
  if (!currentGradeFilter) return allProducts;
  return allProducts.filter(p => (p.nutritionGrade || "unknown").toLowerCase() === currentGradeFilter);
}

function renderProducts(products) {
  const grid = document.getElementById("products-grid");
  const empty = document.getElementById("products-empty");
  grid.innerHTML = "";

  if (!products || products.length === 0) {
    showEmptyState("No products to display", "Search for a product or browse by category");
    return;
  }

  empty.classList.add("d-none");

  products.forEach(p => {
    const grade = (p.nutritionGrade || "unknown").toLowerCase();
    const gradeLabel = grade === "unknown" ? "?" : grade.toUpperCase();

    const col = document.createElement("div");
    col.className = "col-6 col-md-4 col-lg-3";
    col.innerHTML = `
      <div class="product-card">
        <div class="product-card-img-wrap">
          <img src="${p.image || PLACEHOLDER_IMG}" alt="${p.name || "Product"}" loading="lazy"
               onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}';">
          <span class="product-nutri-badge grade-${grade}">${gradeLabel}</span>
        </div>
        <div class="product-card-body">
          <h3>${p.name || "Unnamed product"}</h3>
          <p class="product-card-brand">${p.brand || "Unknown brand"}</p>
        </div>
      </div>
    `;
    col.querySelector(".product-card").addEventListener("click", () => openProductModal(p));
    grid.appendChild(col);
  });
}

/*  Product Detail Modal  */
function openProductModal(product) {
  const grade = (product.nutritionGrade || "unknown").toLowerCase();
  const n = product.nutrients || {};

  document.getElementById("modal-product-image").src = product.image || PLACEHOLDER_IMG;
  document.getElementById("modal-product-image").onerror = function () {
    this.onerror = null;
    this.src = PLACEHOLDER_IMG;
  };
  document.getElementById("modal-product-name").textContent = product.name || "Unnamed product";
  document.getElementById("modal-product-brand").textContent = product.brand || "Unknown brand";

  const badge = document.getElementById("modal-product-grade");
  badge.textContent = grade === "unknown" ? "?" : grade.toUpperCase();
  badge.className = `product-nutri-badge grade-${grade} position-static d-inline-flex`;

  const fmt = (val, unit) => (val === undefined || val === null ? "-" : `${val}${unit}`);

  document.getElementById("modal-nutrient-calories").textContent = fmt(n.calories, " kcal");
  document.getElementById("modal-nutrient-protein").textContent = fmt(n.protein, " g");
  document.getElementById("modal-nutrient-carbs").textContent = fmt(n.carbs, " g");
  document.getElementById("modal-nutrient-fat").textContent = fmt(n.fat, " g");
  document.getElementById("modal-nutrient-sugar").textContent = fmt(n.sugar, " g");
  document.getElementById("modal-nutrient-fiber").textContent = fmt(n.fiber, " g");
  document.getElementById("modal-nutrient-sodium").textContent = fmt(n.sodium, " g");

  const modalEl = document.getElementById("product-detail-modal");
  const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
  modal.show();
}

/*  Events: Search / Barcode  */
const productSearchInput = document.getElementById("product-search-input");
const searchProductBtn = document.getElementById("search-product-btn");
const barcodeInput = document.getElementById("barcode-input");
const lookupBarcodeBtn = document.getElementById("lookup-barcode-btn");

function runProductSearch() {
  const query = productSearchInput.value.trim();
  if (query.length < 2) return;

  currentCategory = "";
  document.querySelectorAll(".product-category-btn").forEach(b => b.classList.remove("active"));
  barcodeInput.value = "";

  searchProducts(query);
}

function runBarcodeLookup() {
  const code = barcodeInput.value.trim();
  if (code.length === 0) return;

  currentCategory = "";
  document.querySelectorAll(".product-category-btn").forEach(b => b.classList.remove("active"));
  productSearchInput.value = "";

  lookupBarcode(code);
}

searchProductBtn.addEventListener("click", runProductSearch);
productSearchInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") runProductSearch();
});

productSearchInput.addEventListener("input", () => {
  clearTimeout(searchTimeout);
  const query = productSearchInput.value.trim();
  if (query.length < 2) return;
  searchTimeout = setTimeout(runProductSearch, 500);
});

lookupBarcodeBtn.addEventListener("click", runBarcodeLookup);
barcodeInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") runBarcodeLookup();
});

/*  Events: Nutri-Score Filter  */
document.querySelectorAll(".nutri-score-filter").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nutri-score-filter").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentGradeFilter = btn.dataset.grade;
    renderProducts(filteredProducts());
  });
});

/*  Init  */
fetchProductCategories();