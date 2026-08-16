const STORAGE_KEY = "nutriplan_foodlog";
const GOALS = { calories: 2000, protein: 50, carbs: 250, fat: 65 };

/*  Storage Helpers  */
function loadLog() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (err) {
    console.error("Error reading food log from storage:", err);
    return {};
  }
}

function saveLog(log) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(log));
  } catch (err) {
    console.error("Error saving food log to storage:", err);
  }
}

/*  Date Helpers  */
function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function todayKey() {
  return dateKey(new Date());
}

// بداية الأسبوع (الاثنين) للتاريخ المُمرر
function getWeekStart(date) {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sunday, 1 = Monday, ...
  const diff = day === 0 ? -6 : 1 - day; // نرجع لأول اثنين في الأسبوع
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function getWeekDates() {
  const start = getWeekStart(new Date());
  const dates = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    dates.push(d);
  }
  return dates;
}

/*  Data Access  */
function getDayItems(key) {
  const log = loadLog();
  return log[key] || [];
}

function addFoodEntry(entry) {
  const log = loadLog();
  const key = todayKey();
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
  saveLog(log);
  renderAll();
}

function deleteFoodEntry(id) {
  const log = loadLog();
  const key = todayKey();
  if (!log[key]) return;
  log[key] = log[key].filter(item => item.id !== id);
  saveLog(log);
  renderAll();
}

function sumNutrients(items) {
  return items.reduce(
    (acc, item) => {
      acc.calories += Number(item.calories) || 0;
      acc.protein += Number(item.protein) || 0;
      acc.carbs += Number(item.carbs) || 0;
      acc.fat += Number(item.fat) || 0;
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

/*  Rendering: Today's Nutrition  */
function renderProgressBar(key, value, goal) {
  const percent = goal > 0 ? Math.round((value / goal) * 100) : 0;
  const barWidth = Math.min(percent, 100);

  document.getElementById(`${key}-bar`).style.width = `${barWidth}%`;
  document.getElementById(`${key}-percent`).textContent = `${percent}%`;

  const unit = key === "calories" ? " kcal" : " g";
  const displayValue = key === "calories" ? Math.round(value) : Math.round(value * 10) / 10;
  document.getElementById(`${key}-value`).textContent = `${displayValue}${unit}`;
}

function renderTodaySummary() {
  const items = getDayItems(todayKey());
  const totals = sumNutrients(items);

  renderProgressBar("calories", totals.calories, GOALS.calories);
  renderProgressBar("protein", totals.protein, GOALS.protein);
  renderProgressBar("carbs", totals.carbs, GOALS.carbs);
  renderProgressBar("fat", totals.fat, GOALS.fat);

  document.getElementById("logged-items-count").textContent = items.length;
  renderLoggedItems(items);
}

function renderLoggedItems(items) {
  const container = document.getElementById("logged-items-list");
  container.innerHTML = "";

  if (items.length === 0) {
    container.innerHTML = `
      <div class="empty-state py-4">
        <div class="empty-state-icon">
          <i class="fa-solid fa-utensils"></i>
        </div>
        <p class="text-secondary fw-medium mb-1">No food logged today</p>
        <p class="text-secondary small mb-3">Start tracking your nutrition by logging meals or scanning products</p>
        <div class="d-flex justify-content-center gap-2 flex-wrap">
          <a href="index.html" class="btn btn-sm foodlog-add-btn-solid">
            <i class="fa-solid fa-plus me-1"></i>Browse Recipes
          </a>
          <a href="scanner.html" class="btn btn-sm btn-primary">
            <i class="fa-solid fa-barcode me-1"></i>Scan Product
          </a>
        </div>
      </div>
    `;
    return;
  }

  // أحدث عنصر يظهر فوق
  [...items].reverse().forEach(item => {
    const row = document.createElement("div");
    row.className = "logged-item-row";
    row.innerHTML = `
      <div class="logged-item-info">
        <h5>${item.name}</h5>
        <span class="logged-item-macros">P: ${item.protein}g &middot; C: ${item.carbs}g &middot; F: ${item.fat}g</span>
      </div>
      <div class="d-flex align-items-center gap-2">
        <span class="logged-item-calories">${Math.round(item.calories)} kcal</span>
        <button class="logged-item-delete" type="button" title="Remove">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
    `;
    row.querySelector(".logged-item-delete").addEventListener("click", () => deleteFoodEntry(item.id));
    container.appendChild(row);
  });
}

/*  Rendering: Weekly Overview  */
function renderWeeklyOverview() {
  const grid = document.getElementById("weekly-overview-grid");
  grid.innerHTML = "";

  const weekDates = getWeekDates();
  const todayStr = todayKey();
  const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  weekDates.forEach((date, i) => {
    const key = dateKey(date);
    const items = getDayItems(key);
    const totals = sumNutrients(items);
    const isToday = key === todayStr;

    const col = document.createElement("div");
    col.className = "col";
    col.innerHTML = `
      <div class="weekday-cell ${isToday ? "is-today" : ""} ${totals.calories > 0 ? "has-data" : ""}">
        <p class="weekday-label mb-0">${dayLabels[i]}</p>
        <p class="weekday-date mb-0">${date.getDate()}</p>
        <p class="weekday-kcal mb-0">${Math.round(totals.calories)}</p>
        <p class="weekday-kcal-label mb-0">kcal</p>
      </div>
    `;
    grid.appendChild(col);
  });
}

/*  Rendering: Quick Stats  */
function renderQuickStats() {
  const weekDates = getWeekDates();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = todayKey();

  let totalCalories = 0;
  let totalItems = 0;
  let daysOnGoal = 0;
  let pastOrTodayCount = 0;

  weekDates.forEach(date => {
    const key = dateKey(date);
    const items = getDayItems(key);
    const totals = sumNutrients(items);

    totalCalories += totals.calories;
    totalItems += items.length;

    // نحسب "on goal" بس للأيام اللي عدّت فعلاً (بما فيها النهارده)
    if (date <= today) {
      pastOrTodayCount++;
      if (totals.calories > 0 && totals.calories >= GOALS.calories * 0.9 && totals.calories <= GOALS.calories * 1.1) {
        daysOnGoal++;
      }
    }
  });

  const weeklyAvg = Math.round(totalCalories / 7);

  document.getElementById("stat-weekly-avg").textContent = `${weeklyAvg} kcal`;
  document.getElementById("stat-total-items").textContent = `${totalItems} item${totalItems !== 1 ? "s" : ""}`;
  document.getElementById("stat-days-on-goal").textContent = `${daysOnGoal} / 7`;
}

/*  Hero Date  */
function renderHeroDate() {
  const el = document.getElementById("foodlog-today-date");
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

/*  Render All  */
function renderAll() {
  renderHeroDate();
  renderTodaySummary();
  renderWeeklyOverview();
  renderQuickStats();
}

/*  Add Food Form  */
const addFoodForm = document.getElementById("add-food-form");
if (addFoodForm) {
  addFoodForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const name = document.getElementById("food-name-input").value.trim();
    const calories = parseFloat(document.getElementById("food-calories-input").value) || 0;
    const protein = parseFloat(document.getElementById("food-protein-input").value) || 0;
    const carbs = parseFloat(document.getElementById("food-carbs-input").value) || 0;
    const fat = parseFloat(document.getElementById("food-fat-input").value) || 0;

    if (!name || calories <= 0) return;

    addFoodEntry({ name, calories, protein, carbs, fat });

    addFoodForm.reset();
    const modalEl = document.getElementById("add-food-modal");
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.hide();
  });
}

/*  Init  */
renderAll();