// index.js — Full frontend logic for Expense Tracker Premium
// Requires Chart.js (loaded in HTML) and backend endpoints:
// GET /expenses, POST /add, PUT /edit/:id, DELETE /delete/:id, DELETE /clear

const API = "http://localhost:5000";

/* ------------------------------
   DOM REFERENCES
-------------------------------*/
const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".tab-panel");

const root = document.getElementById("root");
const prevPageBtn = document.getElementById("prevPage");
const nextPageBtn = document.getElementById("nextPage");
const pageInfo = document.getElementById("pageInfo");

const searchOnlyInput = document.getElementById("searchOnlyInput");
const searchSortSelect = document.getElementById("searchSortSelect");
const searchResults = document.getElementById("searchResults");

const filterCategory = document.getElementById("filterCategory");
const filterFrom = document.getElementById("filterFrom");
const filterTo = document.getElementById("filterTo");
const filterType = document.getElementById("filterType");
const applyFiltersBtn = document.getElementById("applyFilters");
const clearFiltersBtn = document.getElementById("clearFilters");

const mainPieCtx = document.getElementById("mainPieChart")?.getContext("2d");
const mainBarCtx = document.getElementById("barChart")?.getContext("2d");
const searchPieCtx = document.getElementById("searchPieChart")?.getContext("2d");

const calendarGrid = document.getElementById("calendarGrid");
const calendarMonth = document.getElementById("calendarMonth");
const prevMonthBtn = document.getElementById("prevMonth");
const nextMonthBtn = document.getElementById("nextMonth");
const dayList = document.getElementById("dayList");

const addModal = document.getElementById("addModal");
const addForm = document.getElementById("addForm");
const cancelAdd = document.getElementById("cancelAdd");
const addReceiptInput = document.getElementById("addReceipt");

const editModal = document.getElementById("editModal");
const editForm = document.getElementById("editForm");
const cancelEdit = document.getElementById("cancelEdit");
const editReceiptInput = document.getElementById("editReceipt");
const existingReceipt = document.getElementById("existingReceipt");

const fab = document.getElementById("fab");
const fabMenu = document.getElementById("fabMenu");
const fabAdd = document.getElementById("fabAdd");
const fabUpload = document.getElementById("fabUpload");

const budgetInput = document.getElementById("budgetInput");
const setBudgetBtn = document.getElementById("setBudgetBtn");
const budgetFill = document.getElementById("budgetFill");
const budgetValue = document.getElementById("budgetValue");
const budgetSummary = document.getElementById("budgetSummary");

const darkToggle = document.getElementById("darkToggle");

const sumIncomeEl = document.getElementById("sumIncome");
const sumExpenseEl = document.getElementById("sumExpense");
const sumHighestEl = document.getElementById("sumHighest");

/* ------------------------------
   App State
-------------------------------*/
let allExpenses = [];        // full data from backend
let filtered = [];           // data after filters
let page = 1;
const PAGE_SIZE = 10;

let currentEditId = null;
let budget = Number(localStorage.getItem("budget") || 0);

let mainPieChart = null;
let mainBarChart = null;
let searchPieChart = null;

let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();

/* ------------------------------
   Initialization
-------------------------------*/
document.addEventListener("DOMContentLoaded", () => {
  attachTabHandlers();
  attachUIHandlers();

  // Dark mode from localStorage
  if (localStorage.getItem("darkMode") === "true") {
    document.body.classList.add("dark");
    if (darkToggle) darkToggle.checked = true;
  }

  if (budget) {
    if (budgetInput) budgetInput.value = budget;
    if (budgetValue) budgetValue.textContent = `₹${budget}`;
  }

  loadExpenses();
});

/* ------------------------------
   Tabs
-------------------------------*/
function attachTabHandlers() {
  tabs.forEach(t => {
    t.addEventListener("click", () => {
      tabs.forEach(x => x.classList.remove("active"));
      t.classList.add("active");

      const name = t.dataset.tab;
      panels.forEach(p => p.classList.remove("active"));
      const panel = document.getElementById("tab-" + name);
      if (panel) panel.classList.add("active");

      // When switching to certain tabs, refresh their content
      if (name === "search") updateSearchTab();
      if (name === "chart") updateMainCharts();
      if (name === "calendar") buildCalendar();
      if (name === "expenses") renderPage();
    });
  });
}

/* ------------------------------
   Fetch / Load data
-------------------------------*/
async function loadExpenses() {
  try {
    const res = await fetch(`${API}/expenses`);
    if (!res.ok) throw new Error("Failed to fetch");
    allExpenses = await res.json();
  } catch (err) {
    console.error("Could not load expenses:", err);
    allExpenses = [];
  }
  // default filtered list is all
  applyFilters(); // will update dashboard & list
}

/* ------------------------------
   Filters & Search
-------------------------------*/
function applyFilters() {
  filtered = [...allExpenses];

  // apply filter tab selections
  const cat = filterCategory?.value || "";
  const from = filterFrom?.value || "";
  const to = filterTo?.value || "";
  const type = filterType?.value || "";

  if (cat) filtered = filtered.filter(e => (e.category || "") === cat);
  if (from) filtered = filtered.filter(e => new Date(e.date) >= new Date(from));
  if (to) filtered = filtered.filter(e => new Date(e.date) <= new Date(to));
  if (type === "income") filtered = filtered.filter(e => Number(e.amount) >= 0);
  if (type === "expense") filtered = filtered.filter(e => Number(e.amount) < 0);

  // sorting default newest first
  filtered.sort((a, b) => new Date(b.date) - new Date(a.date));

  page = 1;
  updateDashboardAndList();
}

function resetFilters() {
  if (filterCategory) filterCategory.value = "";
  if (filterFrom) filterFrom.value = "";
  if (filterTo) filterTo.value = "";
  if (filterType) filterType.value = "";
  applyFilters();
}

/* ------------------------------
   Dashboard + List
-------------------------------*/
function updateDashboardAndList() {
  // compute totals on filtered
  let income = 0, expense = 0;
  filtered.forEach(e => {
    const amt = Number(e.amount) || 0;
    if (amt >= 0) income += amt;
    else expense += Math.abs(amt);
  });

  document.getElementById("totalIncome").textContent = `₹${income}`;
  document.getElementById("totalExpense").textContent = `₹${expense}`;
  document.getElementById("netBalance").textContent = `₹${income - expense}`;

  // budget UI
  updateBudgetUI();

  // render paginated list
  renderPage();
}

/* Render paginated expenses in Expenses tab */
function renderPage() {
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  page = Math.max(1, Math.min(page, totalPages));

  if (pageInfo) pageInfo.textContent = `${page} / ${totalPages}`;
  if (prevPageBtn) prevPageBtn.disabled = page <= 1;
  if (nextPageBtn) nextPageBtn.disabled = page >= totalPages;

  const start = (page - 1) * PAGE_SIZE;
  const items = filtered.slice(start, start + PAGE_SIZE);

  root.innerHTML = "";
  items.forEach(exp => {
    const wrap = document.createElement("div");
    wrap.className = "expense";

    const left = document.createElement("div");
    left.innerHTML = `
      <p><b>${escapeHtml(exp.description)}</b></p>
      <p class="mini">${new Date(exp.date).toLocaleDateString()}</p>
      <p class="mini">${escapeHtml(exp.category || "Other")}</p>
    `;

    const meta = document.createElement("div");
    meta.className = "meta";

    const amountP = document.createElement("p");
    amountP.className = Number(exp.amount) >= 0 ? "amount-positive" : "amount-negative";
    amountP.textContent = `₹${exp.amount}`;

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "edit";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => openEdit(exp));

    const delBtn = document.createElement("button");
    delBtn.className = "del";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => deleteExpense(exp._id));

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    // receipt view if exists
    const recKey = `receipt_${exp._id}`;
    const rec = localStorage.getItem(recKey);
    if (rec) {
      const rbtn = document.createElement("button");
      rbtn.textContent = "Receipt";
      rbtn.addEventListener("click", () => viewReceipt(exp._id));
      actions.appendChild(rbtn);
    }

    meta.appendChild(amountP);
    meta.appendChild(actions);

    wrap.appendChild(left);
    wrap.appendChild(meta);

    root.appendChild(wrap);
  });
}

/* ------------------------------
   Search Tab
-------------------------------*/
function updateSearchTab() {
  let list = [...allExpenses];
  const q = (searchOnlyInput?.value || "").trim().toLowerCase();
  if (q) {
    list = list.filter(e =>
      (e.description || "").toLowerCase().includes(q) ||
      (e.category || "").toLowerCase().includes(q)
    );
  }

  // sort
  const sort = searchSortSelect?.value || "newest";
  if (sort === "newest") list.sort((a, b) => new Date(b.date) - new Date(a.date));
  else if (sort === "oldest") list.sort((a, b) => new Date(a.date) - new Date(b.date));
  else if (sort === "amount_desc") list.sort((a, b) => b.amount - a.amount);
  else if (sort === "amount_asc") list.sort((a, b) => a.amount - b.amount);

  // render list
  searchResults.innerHTML = "";
  list.forEach(exp => {
    const div = document.createElement("div");
    div.className = "expense";
    div.innerHTML = `
      <div>
        <p><b>${escapeHtml(exp.description)}</b></p>
        <p class="mini">${new Date(exp.date).toLocaleDateString()}</p>
        <p class="mini">${escapeHtml(exp.category || "Other")}</p>
      </div>
      <div class="meta">
        <p class="${Number(exp.amount) >= 0 ? "amount-positive" : "amount-negative"}">₹${exp.amount}</p>
      </div>
    `;
    searchResults.appendChild(div);
  });

  updateSearchPie(list);
}

/* ------------------------------
   Charts (Chart Tab + Search Pie)
-------------------------------*/
function updateMainCharts() {
  // PIE: category distribution across allExpenses
  const catMap = {};
  allExpenses.forEach(e => {
    const c = e.category || "Other";
    catMap[c] = (catMap[c] || 0) + Math.abs(Number(e.amount) || 0);
  });

  const pieLabels = Object.keys(catMap);
  const pieData = pieLabels.map(k => catMap[k]);

  if (mainPieChart) mainPieChart.destroy();
  if (mainPieCtx) {
    mainPieChart = new Chart(mainPieCtx, {
      type: "pie",
      data: { labels: pieLabels.length ? pieLabels : ["No Data"], datasets: [{ data: pieData.length ? pieData : [1], backgroundColor: generatePalette(pieLabels.length || 1) }] },
      options: { plugins: { legend: { position: "bottom" } }, responsive: true }
    });
  }

  // BAR: income vs expense for last 12 months
  const now = new Date();
  const months = [];
  const incomeSeries = [];
  const expenseSeries = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(d.toLocaleString("default", { month: "short", year: "2-digit" }));
    let inc = 0, exp = 0;
    allExpenses.forEach(tx => {
      const t = new Date(tx.date);
      if (t.getFullYear() === d.getFullYear() && t.getMonth() === d.getMonth()) {
        if (Number(tx.amount) >= 0) inc += Number(tx.amount);
        else exp += Math.abs(Number(tx.amount));
      }
    });
    incomeSeries.push(inc);
    expenseSeries.push(exp);
  }

  if (mainBarChart) mainBarChart.destroy();
  if (mainBarCtx) {
    mainBarChart = new Chart(mainBarCtx, {
      type: "bar",
      data: {
        labels: months,
        datasets: [
          { label: "Income", data: incomeSeries, backgroundColor: "#6ad0ff" },
          { label: "Expense", data: expenseSeries, backgroundColor: "#ff8a80" }
        ]
      },
      options: {
        responsive: true,
        scales: {
          y: { beginAtZero: true }
        },
        plugins: { legend: { position: "top" } }
      }
    });
  }

  // summary cards
  const totalIncome = incomeSeries.reduce((s, v) => s + v, 0);
  const totalExpense = expenseSeries.reduce((s, v) => s + v, 0);
  if (sumIncomeEl) sumIncomeEl.textContent = `₹${totalIncome}`;
  if (sumExpenseEl) sumExpenseEl.textContent = `₹${totalExpense}`;
  const sortedCats = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
  if (sumHighestEl) sumHighestEl.textContent = sortedCats.length ? `${sortedCats[0][0]} — ₹${sortedCats[0][1]}` : "-";
}

function updateSearchPie(list) {
  const map = {};
  list.forEach(e => {
    const c = e.category || "Other";
    map[c] = (map[c] || 0) + Math.abs(Number(e.amount) || 0);
  });

  const labels = Object.keys(map);
  const values = labels.map(l => map[l]);

  if (searchPieChart) searchPieChart.destroy();
  if (searchPieCtx) {
    searchPieChart = new Chart(searchPieCtx, {
      type: "pie",
      data: { labels: labels.length ? labels : ["No Data"], datasets: [{ data: values.length ? values : [1], backgroundColor: generatePalette(labels.length || 1) }] },
      options: { plugins: { legend: { position: "bottom" } }, responsive: true }
    });
  }
}

/* ------------------------------
   Add / Edit / Delete
-------------------------------*/
addForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const body = {
    description: document.getElementById("addDes").value,
    amount: Number(document.getElementById("addAmt").value),
    date: document.getElementById("addDate").value,
    category: document.getElementById("addCategory").value
  };

  try {
    const res = await fetch(`${API}/add`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const created = await res.json();

    const file = addReceiptInput?.files?.[0];
    if (file) {
      const base = await fileToBase64(file);
      localStorage.setItem(`receipt_${created._id}`, base);
    }

    addForm.reset();
    addModal.classList.add("hidden");
    await loadExpenses(); // reload
  } catch (err) {
    console.error("Add failed:", err);
    alert("Failed to add expense.");
  }
});

cancelAdd?.addEventListener("click", () => addModal.classList.add("hidden"));

function openEdit(exp) {
  currentEditId = exp._id;
  document.getElementById("editDes").value = exp.description || "";
  document.getElementById("editAmt").value = exp.amount || 0;
  // date input expects yyyy-mm-dd
  const dateVal = exp.date ? exp.date.split("T")[0] : "";
  document.getElementById("editDate").value = dateVal;
  document.getElementById("editCategory").value = exp.category || "Other";

  existingReceipt.innerHTML = "";
  const rec = localStorage.getItem(`receipt_${exp._id}`);
  if (rec) {
    const img = document.createElement("img");
    img.src = rec;
    img.style.width = "100%";
    img.style.borderRadius = "8px";
    existingReceipt.appendChild(img);
  }

  editModal.classList.remove("hidden");
}

editForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentEditId) return;

  const body = {
    description: document.getElementById("editDes").value,
    amount: Number(document.getElementById("editAmt").value),
    date: document.getElementById("editDate").value,
    category: document.getElementById("editCategory").value
  };

  try {
    await fetch(`${API}/edit/${currentEditId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    const file = editReceiptInput?.files?.[0];
    if (file) {
      const base = await fileToBase64(file);
      localStorage.setItem(`receipt_${currentEditId}`, base);
    }

    editModal.classList.add("hidden");
    currentEditId = null;
    await loadExpenses();
  } catch (err) {
    console.error("Edit failed:", err);
    alert("Failed to edit expense.");
  }
});

cancelEdit?.addEventListener("click", () => {
  editModal.classList.add("hidden");
  currentEditId = null;
});

async function deleteExpense(id) {
  if (!confirm("Delete this expense?")) return;
  try {
    await fetch(`${API}/delete/${id}`, { method: "DELETE" });
    localStorage.removeItem(`receipt_${id}`);
    await loadExpenses();
  } catch (err) {
    console.error("Delete failed:", err);
    alert("Failed to delete expense.");
  }
}

window.deleteExpense = deleteExpense;

/* ------------------------------
   Receipt view
-------------------------------*/
window.viewReceipt = function (id) {
  const data = localStorage.getItem(`receipt_${id}`);
  if (!data) return alert("No receipt saved locally.");
  const w = window.open("");
  w.document.write(`<img src="${data}" style="max-width:90vw; max-height:90vh;">`);
};

/* ------------------------------
   Budget
-------------------------------*/
setBudgetBtn?.addEventListener("click", () => {
  const v = Number(budgetInput?.value || 0);
  budget = v || 0;
  localStorage.setItem("budget", budget);
  if (budgetValue) budgetValue.textContent = `₹${budget}`;
  updateBudgetUI();
});

function updateBudgetUI() {
  if (!budget) {
    if (budgetSummary) budgetSummary.textContent = "No budget set";
    if (budgetFill) budgetFill.style.width = "0%";
    return;
  }
  const monthlyExpense = getThisMonthExpense();
  const pct = Math.min(100, Math.round((monthlyExpense / budget) * 100));
  if (budgetSummary) budgetSummary.textContent = `${pct}% used (${monthlyExpense} / ${budget})`;
  if (budgetFill) {
    budgetFill.style.width = `${pct}%`;
    budgetFill.style.background = pct >= 100 ? "#ff6b6b" : "linear-gradient(90deg,var(--accent),#7bc7ff)";
  }
}

/* ------------------------------
   Stats helpers
-------------------------------*/
function getThisMonthExpense() {
  const now = new Date();
  let total = 0;
  allExpenses.forEach(e => {
    const d = new Date(e.date);
    if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && Number(e.amount) < 0) {
      total += Math.abs(Number(e.amount));
    }
  });
  return total;
}

/* ------------------------------
   Calendar
-------------------------------*/
function buildCalendar() {
  calendarGrid.innerHTML = "";
  const first = new Date(calYear, calMonth, 1);
  const last = new Date(calYear, calMonth + 1, 0);
  const start = first.getDay();
  const days = last.getDate();

  calendarMonth.textContent = first.toLocaleString("default", { month: "long", year: "numeric" });

  // 42 cells (6 rows) to keep uniform grid
  for (let i = 0; i < 42; i++) {
    const cell = document.createElement("div");
    cell.className = "calendar-cell";

    const d = i - start + 1;
    if (d < 1 || d > days) {
      cell.style.opacity = 0.22;
      cell.innerHTML = `<div class="day-num"></div>`;
    } else {
      const dateObj = new Date(calYear, calMonth, d);
      const items = allExpenses.filter(e => {
        const ed = new Date(e.date);
        return ed.getFullYear() === dateObj.getFullYear() && ed.getMonth() === dateObj.getMonth() && ed.getDate() === dateObj.getDate();
      });
      const sum = items.reduce((s, it) => s + Number(it.amount || 0), 0);

      cell.innerHTML = `
        <div class="day-num">${d}</div>
        <div class="mini">${items.length ? `Items: ${items.length}` : ""}</div>
        <div class="mini">${sum ? `₹${sum}` : ""}</div>
      `;
      cell.addEventListener("click", () => showDayList(dateObj));
    }
    calendarGrid.appendChild(cell);
  }

  dayList.innerHTML = `<p>Select a day to view expenses.</p>`;
}

function showDayList(dateObj) {
  const y = dateObj.getFullYear(), m = dateObj.getMonth(), d = dateObj.getDate();
  const list = allExpenses.filter(e => {
    const ed = new Date(e.date);
    return ed.getFullYear() === y && ed.getMonth() === m && ed.getDate() === d;
  });

  dayList.innerHTML = `<h4>${dateObj.toDateString()}</h4>`;
  if (!list.length) {
    dayList.innerHTML += "<p>No expenses.</p>";
    return;
  }

  list.forEach(exp => {
    const el = document.createElement("div");
    el.className = "expense";
    el.innerHTML = `
      <div>
        <p><b>${escapeHtml(exp.description)}</b></p>
        <p class="mini">${escapeHtml(exp.category || "Other")}</p>
      </div>
      <div class="meta">
        <p class="${Number(exp.amount) >= 0 ? "amount-positive" : "amount-negative"}">₹${exp.amount}</p>
      </div>
    `;
    dayList.appendChild(el);
  });
}

prevMonthBtn?.addEventListener("click", () => {
  calMonth--;
  if (calMonth < 0) { calMonth = 11; calYear--; }
  buildCalendar();
});

nextMonthBtn?.addEventListener("click", () => {
  calMonth++;
  if (calMonth > 11) { calMonth = 0; calYear++; }
  buildCalendar();
});

/* ------------------------------
   FAB actions
-------------------------------*/
fab?.addEventListener("click", () => fabMenu?.classList.toggle("hidden"));
fabAdd?.addEventListener("click", () => { addModal?.classList.remove("hidden"); fabMenu?.classList.add("hidden"); });
fabUpload?.addEventListener("click", () => { alert("Upload receipts via Add/Edit. Files are saved locally."); fabMenu?.classList.add("hidden"); });

/* ------------------------------
   Attach common UI handlers
-------------------------------*/
function attachUIHandlers() {
  // filters
  applyFiltersBtn?.addEventListener("click", () => applyFilters());
  clearFiltersBtn?.addEventListener("click", () => resetFilters());

  // pagination
  prevPageBtn?.addEventListener("click", () => { page = Math.max(1, page - 1); renderPage(); });
  nextPageBtn?.addEventListener("click", () => { page++; renderPage(); });

  // search
  searchOnlyInput?.addEventListener("input", debounce(() => updateSearchTab(), 200));
  searchSortSelect?.addEventListener("change", () => updateSearchTab());

  // dark mode
  darkToggle?.addEventListener("change", () => {
    if (darkToggle.checked) {
      document.body.classList.add("dark");
      localStorage.setItem("darkMode", "true");
    } else {
      document.body.classList.remove("dark");
      localStorage.setItem("darkMode", "false");
    }
  });

  // cancel buttons
  cancelAdd?.addEventListener("click", () => addModal?.classList.add("hidden"));
  cancelEdit?.addEventListener("click", () => editModal?.classList.add("hidden"));
}

/* ------------------------------
   Utilities
-------------------------------*/
function generatePalette(n) {
  const base = ["#ff7675", "#74b9ff", "#55efc4", "#ffeaa7", "#a29bfe", "#fd79a8", "#f6e58d", "#7ed6df", "#6ad0ff", "#ffb86b"];
  return Array.from({ length: n }, (_, i) => base[i % base.length]);
}

function fileToBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

function escapeHtml(s) {
  return ("" + (s || "")).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
}

function debounce(fn, t = 300) {
  let id;
  return (...a) => {
    clearTimeout(id);
    id = setTimeout(() => fn(...a), t);
  };
}

/* ------------------------------
   Helper: update charts after data load
-------------------------------*/
function updateMainChartsIfActive() {
  const active = document.querySelector(".tab.active")?.dataset?.tab;
  if (active === "chart") updateMainCharts();
}

/* ------------------------------
   Search & Filters: initial triggers
-------------------------------*/
function initialPostLoad() {
  updateMainChartsIfActive();
  buildCalendar();
}

/* ------------------------------
   Start: initial load triggers
-------------------------------*/
setTimeout(() => {
  // small delay to make sure Chart.js loaded
  initialPostLoad();
}, 400);

/* ------------------------------
   Expose openEdit to inline handlers if needed
-------------------------------*/
window.openEdit = openEdit;
window.viewReceipt = (id) => {
  const data = localStorage.getItem(`receipt_${id}`);
  if (!data) return alert("No receipt saved locally.");
  const w = window.open("");
  w.document.write(`<img src="${data}" style="max-width:90vw; max-height:90vh;">`);
};
