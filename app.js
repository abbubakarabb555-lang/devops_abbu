const STORAGE_KEY = "paisa-personal-finance-v1";
const categoryMeta = {
  Food: { icon: "◉", color: "#4e8865" },
  Rent: { icon: "⌂", color: "#dfb18a" },
  Transport: { icon: "↗", color: "#81a98a" },
  Bills: { icon: "▤", color: "#d7d9bb" },
  Shopping: { icon: "◇", color: "#aaa978" },
  Health: { icon: "✚", color: "#d89984" },
  Entertainment: { icon: "♫", color: "#baa2c5" },
  Salary: { icon: "↓", color: "#4e8865" },
  Freelance: { icon: "✳", color: "#81a98a" },
  Groceries: { icon: "◉", color: "#dfb18a" },
  Dining: { icon: "♨", color: "#d89984" },
  Other: { icon: "◇", color: "#aaa978" }
};

const now = new Date();
const monthKey = (date = now) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
const dateInMonth = (day, offset = 0) => {
  const date = new Date(now.getFullYear(), now.getMonth() + offset, day);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
};
const defaultState = () => ({
  accounts: [
    { id: "acc-bank", name: "Everyday account", type: "Bank", openingBalance: 84200 },
    { id: "acc-wallet", name: "Cash wallet", type: "Cash", openingBalance: 3500 },
    { id: "acc-card", name: "Credit card", type: "Credit card", openingBalance: -8200 }
  ],
  budgets: [
    { category: "Overall", limit: 50000 },
    { category: "Rent", limit: 18000 },
    { category: "Food", limit: 10000 },
    { category: "Transport", limit: 5000 },
    { category: "Bills", limit: 6000 },
    { category: "Shopping", limit: 7000 }
  ],
  transactions: [
    { id: "t1", amount: 85000, type: "income", date: dateInMonth(1), category: "Salary", accountId: "acc-bank", note: "Monthly salary" },
    { id: "t2", amount: 18000, type: "expense", date: dateInMonth(2), category: "Rent", accountId: "acc-bank", note: "Monthly rent" },
    { id: "t3", amount: 2350, type: "expense", date: dateInMonth(4), category: "Food", accountId: "acc-wallet", note: "Weekly groceries" },
    { id: "t4", amount: 1200, type: "expense", date: dateInMonth(6), category: "Transport", accountId: "acc-wallet", note: "Metro card top-up" },
    { id: "t5", amount: 2800, type: "expense", date: dateInMonth(8), category: "Bills", accountId: "acc-bank", note: "Electricity & internet" },
    { id: "t6", amount: 3250, type: "expense", date: dateInMonth(11), category: "Shopping", accountId: "acc-card", note: "A new pair of shoes" },
    { id: "t7", amount: 1650, type: "expense", date: dateInMonth(13), category: "Food", accountId: "acc-wallet", note: "Lunch with friends" },
    { id: "t8", amount: 12000, type: "income", date: dateInMonth(15), category: "Freelance", accountId: "acc-bank", note: "Design project" },
    { id: "t9", amount: 980, type: "expense", date: dateInMonth(17), category: "Transport", accountId: "acc-wallet", note: "Cab ride" },
    ...Array.from({ length: 5 }, (_, index) => {
      const offset = index - 5;
      const month = dateInMonth(1, offset);
      const salary = [78000, 80000, 82000, 85000, 83000][index];
      return [
        { id: `history-${index}-salary`, amount: salary, type: "income", date: month, category: "Salary", accountId: "acc-bank", note: "Monthly salary" },
        { id: `history-${index}-rent`, amount: 18000, type: "expense", date: dateInMonth(2, offset), category: "Rent", accountId: "acc-bank", note: "Monthly rent" },
        { id: `history-${index}-food`, amount: 4200 + index * 120, type: "expense", date: dateInMonth(6, offset), category: "Food", accountId: "acc-wallet", note: "Groceries" },
        { id: `history-${index}-transport`, amount: 2100 + index * 80, type: "expense", date: dateInMonth(11, offset), category: "Transport", accountId: "acc-wallet", note: "Commute" },
        { id: `history-${index}-bills`, amount: 2900, type: "expense", date: dateInMonth(15, offset), category: "Bills", accountId: "acc-bank", note: "Monthly bills" }
      ];
    }).flat()
  ]
});

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return defaultState();
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.budgets)) {
      throw new Error("Saved finance data is incomplete.");
    }
    return parsed;
  } catch (error) {
    console.error("Could not load saved finance data.", error);
    return defaultState();
  }
}

let state = loadState();
let activeMonth = monthKey();
let editingId = null;
let selectedType = "expense";
let undoAction = null;
let toastTimeout = null;
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const monthFormat = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" });
const shortDateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const amountText = amount => currency.format(amount);
const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const selectedDate = () => new Date(`${activeMonth}-01T12:00:00`);
const transactionsForMonth = month => state.transactions.filter(item => item.date.slice(0, 7) === month);
const monthTransactions = () => transactionsForMonth(activeMonth);
const categoryIcon = category => (categoryMeta[category] || categoryMeta.Other).icon;
const accountName = id => state.accounts.find(account => account.id === id)?.name || "Archived account";
const expenseTransactions = () => monthTransactions().filter(item => item.type === "expense");
const sum = list => list.reduce((total, item) => total + Number(item.amount || 0), 0);

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("Could not save finance data.", error);
    showToast("Could not save your changes on this device.");
  }
}

function showToast(message, undo = null) {
  const toast = $("#toast");
  $("#toast-message").textContent = message;
  undoAction = undo;
  $("#toast-undo").classList.toggle("hidden", !undo);
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 4200);
}

function render() {
  const monthDate = selectedDate();
  $("#month-name").textContent = monthDate.toLocaleDateString("en-IN", { month: "long" });
  $("#category-period").textContent = monthDate.toLocaleDateString("en-IN", { month: "short" });
  $("#budget-month-caption").textContent = `${monthDate.toLocaleDateString("en-IN", { month: "long", year: "numeric" })} spending plan`;
  renderDashboard();
  renderTransactions();
  renderBudgets();
  renderReports();
  renderAccounts();
}

function getTotals() {
  const transactions = transactionsForMonth(activeMonth);
  const income = sum(transactions.filter(item => item.type === "income"));
  const expenses = sum(transactions.filter(item => item.type === "expense"));
  const overall = state.budgets.find(item => item.category === "Overall")?.limit || 0;
  return { income, expenses, net: income - expenses, overall };
}

function updateTrend(element, current, previous, increaseIsGood) {
  const change = previous ? Math.round(Math.abs((current - previous) / previous) * 1000) / 10 : 0;
  const increased = current > previous;
  const decreased = current < previous;
  element.textContent = previous ? `${increased ? "↗" : decreased ? "↘" : "→"} ${change}%` : current ? "New" : "→ 0%";
  element.classList.toggle("positive", increaseIsGood ? !decreased : !increased);
  element.classList.toggle("negative", increaseIsGood ? decreased : increased);
}

function accountBalanceAt(month) {
  return state.accounts.reduce((total, account) => total + account.openingBalance, 0) +
    state.transactions.filter(transaction => transaction.date.slice(0, 7) <= month)
      .reduce((total, transaction) => total + (transaction.type === "income" ? transaction.amount : -transaction.amount), 0);
}

function renderTrend() {
  const count = Number($("#trend-range").value);
  const start = selectedDate();
  const months = Array.from({ length: count }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth() - count + index + 1, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const transactions = transactionsForMonth(key);
    return {
      label: date.toLocaleDateString("en-IN", { month: "short" }),
      income: sum(transactions.filter(item => item.type === "income")),
      expenses: sum(transactions.filter(item => item.type === "expense"))
    };
  });
  const maximum = Math.max(...months.flatMap(item => [item.income, item.expenses]), 0);
  const scale = Math.max(25000, Math.ceil(maximum / 25000) * 25000);
  const points = values => values.map((value, index) => ({
    x: index * 600 / Math.max(count - 1, 1),
    y: 10 + (1 - value / scale) * 145
  }));
  const linePath = values => points(values).map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  const incomeValues = months.map(item => item.income);
  const expenseValues = months.map(item => item.expenses);
  const incomePath = linePath(incomeValues);
  $("#chart-income-line").setAttribute("d", incomePath);
  $("#chart-income-fill").setAttribute("d", `${incomePath} L600 180 L0 180 Z`);
  $("#chart-expense-line").setAttribute("d", linePath(expenseValues));
  $("#chart-x-labels").innerHTML = months.map(item => `<span>${item.label}</span>`).join("");
  $("#chart-y-labels").innerHTML = [1, .75, .5, .25, 0].map(value => {
    const amount = scale * value;
    const label = amount >= 100000 ? `₹${amount / 100000}L` : amount ? `₹${amount / 1000}k` : "₹0";
    return `<span>${label}</span>`;
  }).join("");
  $(".chart-period").textContent = `· last ${count} months`;
  $(".line-chart").setAttribute("aria-label", `Income and expenses over the last ${count} months`);
  const totalIncome = incomeValues.reduce((total, amount) => total + amount, 0);
  const totalExpenses = expenseValues.reduce((total, amount) => total + amount, 0);
  $("#chart-net").textContent = amountText(totalIncome - totalExpenses);
}

function renderDashboard() {
  const { income, expenses, net, overall } = getTotals();
  const previousDate = new Date(selectedDate().getFullYear(), selectedDate().getMonth() - 1, 1);
  const previousMonth = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, "0")}`;
  const previousTransactions = transactionsForMonth(previousMonth);
  const previousIncome = sum(previousTransactions.filter(item => item.type === "income"));
  const previousExpenses = sum(previousTransactions.filter(item => item.type === "expense"));
  const accountTotal = accountBalanceAt(activeMonth);
  $("#total-balance").textContent = amountText(accountTotal);
  $("#income-total").textContent = amountText(income);
  $("#expense-total").textContent = amountText(expenses);
  updateTrend($("#balance-trend"), accountTotal, accountBalanceAt(previousMonth), true);
  updateTrend($("#income-trend"), income, previousIncome, true);
  updateTrend($("#expense-trend"), expenses, previousExpenses, false);
  $("#budget-total").textContent = amountText(overall);
  $("#budget-remaining").textContent = `${amountText(Math.max(overall - expenses, 0))} left`;
  $("#budget-mini-fill").style.width = `${overall ? Math.min(expenses / overall * 100, 100) : 0}%`;
  $("#chart-net").textContent = amountText(net);
  renderTrend();
  $("#donut-total").textContent = amountText(expenses);
  renderDonut($("#donut-chart"), $("#donut-legend"), expenseTransactions(), expenses);
  renderBudgetList($("#overview-budgets"), 4, false);
  const recent = [...monthTransactions()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  $("#recent-transactions").innerHTML = recent.map(item => transactionRow(item)).join("");
  $("#recent-empty").classList.toggle("hidden", recent.length > 0);
}

function renderDonut(donut, legend, transactions, total) {
  const categoryTotals = new Map();
  transactions.forEach(item => categoryTotals.set(item.category, (categoryTotals.get(item.category) || 0) + Number(item.amount)));
  const entries = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1]);
  const colors = entries.map(([category]) => (categoryMeta[category] || categoryMeta.Other).color);
  let position = 0;
  const segments = entries.map(([, value], index) => {
    const start = position;
    position += total ? value / total * 100 : 0;
    return `${colors[index]} ${start}% ${position}%`;
  });
  donut.style.background = segments.length ? `conic-gradient(${segments.join(", ")})` : "conic-gradient(#e9ede9 0 100%)";
  legend.innerHTML = entries.slice(0, 5).map(([category, value], index) => `
    <div class="donut-legend-item"><span><i style="background:${colors[index]}"></i>${escapeHTML(category)}</span><strong>${total ? Math.round(value / total * 100) : 0}%</strong></div>
  `).join("") || '<span class="subheading">No spending yet</span>';
}

function transactionRow(item, selectable = false) {
  const date = new Date(`${item.date}T12:00:00`);
  const isIncome = item.type === "income";
  return `<tr data-id="${escapeHTML(item.id)}">
    ${selectable ? `<td><input class="transaction-select" type="checkbox" aria-label="Select transaction"></td>` : ""}
    <td><div class="transaction-name"><span class="transaction-symbol ${isIncome ? "income-symbol" : ""}">${categoryIcon(item.category)}</span><span>${escapeHTML(item.category)}<small class="table-note">${escapeHTML(item.note || item.category)}</small></span></div></td>
    <td>${shortDateFormat.format(date)}</td>
    ${selectable ? `<td>${escapeHTML(item.category)}</td>` : ""}
    <td>${escapeHTML(accountName(item.accountId))}</td>
    <td class="transaction-amount ${isIncome ? "income-amount" : ""}">${isIncome ? "+" : "−"}${amountText(Number(item.amount))}</td>
    ${selectable ? `<td><div class="row-actions"><button class="row-action edit" aria-label="Edit transaction">Edit</button><button class="row-action delete" aria-label="Delete transaction">Delete</button></div></td>` : ""}
  </tr>`;
}

function renderTransactions() {
  const search = ($("#transaction-search")?.value || "").trim().toLowerCase();
  const type = $("#type-filter")?.value || "all";
  const category = $("#category-filter")?.value || "all";
  const list = [...monthTransactions()].sort((a, b) => b.date.localeCompare(a.date)).filter(item => {
    const matchSearch = `${item.category} ${item.note} ${accountName(item.accountId)} ${item.amount}`.toLowerCase().includes(search);
    return matchSearch && (type === "all" || item.type === type) && (category === "all" || item.category === category);
  });
  $("#all-transactions").innerHTML = list.map(item => transactionRow(item, true)).join("");
  $("#transactions-empty").classList.toggle("hidden", list.length > 0);
  const categories = [...new Set(state.transactions.map(item => item.category))].sort();
  const filter = $("#category-filter");
  const previous = filter.value;
  filter.innerHTML = '<option value="all">All categories</option>' + categories.map(value => `<option value="${escapeHTML(value)}">${escapeHTML(value)}</option>`).join("");
  filter.value = categories.includes(previous) ? previous : "all";
  updateSelection();
}

function budgetUsage(category) {
  return category === "Overall" ? sum(expenseTransactions()) :
    sum(expenseTransactions().filter(item => item.category === category));
}

function budgetItem(budget, editable) {
  const used = budgetUsage(budget.category);
  const ratio = budget.limit ? used / budget.limit : 0;
  const status = ratio > 1 ? "over" : ratio >= .8 ? "warning" : "on-track";
  const label = status === "over" ? "Over budget" : status === "warning" ? "Almost there" : "On track";
  const capped = Math.min(ratio * 100, 100);
  return `<div class="budget-item ${status}">
    <div class="budget-item-head"><div class="budget-name"><span class="category-symbol">${categoryIcon(budget.category)}</span><span>${escapeHTML(budget.category === "Overall" ? "Overall budget" : budget.category)}</span></div>
      <div class="budget-values"><strong>${amountText(used)}</strong> of ${amountText(budget.limit)}${editable ? ` <button class="budget-edit" data-budget="${escapeHTML(budget.category)}">Edit</button>` : ""}</div></div>
    <div class="budget-progress" role="progressbar" aria-valuenow="${Math.round(capped)}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHTML(budget.category)} budget"><span style="width:${capped}%"></span></div>
    <div class="budget-item-footer"><span class="budget-status">${label}</span><span>${Math.round(ratio * 100)}% used</span></div>
  </div>`;
}

function renderBudgetList(container, count = Infinity, editable = true) {
  const budgets = state.budgets.filter(item => item.category !== "Overall").sort((a, b) => {
    const order = ["Rent", "Food", "Transport", "Bills", "Shopping"];
    return order.indexOf(a.category) - order.indexOf(b.category);
  }).slice(0, count);
  const overall = state.budgets.find(item => item.category === "Overall");
  container.innerHTML = (overall ? budgetItem(overall, editable) : "") + budgets.map(item => budgetItem(item, editable)).join("");
}

function renderBudgets() {
  renderBudgetList($("#overview-budgets"), 4, false);
  renderBudgetList($("#full-budgets"), Infinity, true);
  const { expenses, overall } = getTotals();
  const spentCategories = state.budgets.filter(item => item.category !== "Overall").length;
  const remaining = Math.max(overall - expenses, 0);
  $("#budget-overview-cards").innerHTML = `
    <div class="budget-overview-card"><span>Total monthly budget</span><strong>${amountText(overall)}</strong><small>Across all categories</small></div>
    <div class="budget-overview-card"><span>Spent so far</span><strong>${amountText(expenses)}</strong><small>${overall ? Math.round(expenses / overall * 100) : 0}% of your overall budget</small></div>
    <div class="budget-overview-card"><span>Left to spend</span><strong>${amountText(remaining)}</strong><small>${spentCategories} category budgets set</small></div>`;
}

function renderReports() {
  const { income, expenses, net } = getTotals();
  $("#report-income").textContent = amountText(income);
  $("#report-expenses").textContent = amountText(expenses);
  $("#report-savings").textContent = amountText(net);
  $("#report-donut-total").textContent = amountText(expenses);
  const entries = [...new Map(expenseTransactions().map(item => [item.category, 0])).keys()]
    .map(category => [category, sum(expenseTransactions().filter(item => item.category === category))])
    .sort((a, b) => b[1] - a[1]);
  $("#report-top-category").textContent = entries[0]?.[0] || "—";
  renderDonut($("#report-donut"), $("#report-donut-legend"), expenseTransactions(), expenses);
  const top = [...expenseTransactions()].sort((a, b) => b.amount - a.amount).slice(0, 5);
  $("#top-transactions").innerHTML = top.map(item => `<div class="top-transaction">
    <div class="transaction-name"><span class="transaction-symbol">${categoryIcon(item.category)}</span><span>${escapeHTML(item.note || item.category)}<small>${escapeHTML(item.category)} · ${shortDateFormat.format(new Date(`${item.date}T12:00:00`))}</small></span></div><strong>−${amountText(item.amount)}</strong>
  </div>`).join("") || '<div class="empty-state">No expenses to report yet.</div>';
}

function accountCurrentBalance(account) {
  const movements = state.transactions.filter(item => item.accountId === account.id)
    .reduce((total, item) => total + (item.type === "income" ? Number(item.amount) : -Number(item.amount)), 0);
  return account.openingBalance + movements;
}

function renderAccounts() {
  const total = state.accounts.reduce((value, account) => value + accountCurrentBalance(account), 0);
  $("#accounts-total").textContent = amountText(total);
  const icons = { Bank: "▣", Cash: "◉", "Credit card": "▤", Wallet: "◇" };
  $("#accounts-list").innerHTML = state.accounts.map(account => `<article class="account-card">
    <div class="account-card-top"><span class="account-card-icon">${icons[account.type] || "▣"}</span><span class="account-card-type">${escapeHTML(account.type)}</span></div>
    <h3>${escapeHTML(account.name)}</h3><p>Updated just now</p><strong>${amountText(accountCurrentBalance(account))}</strong>
  </article>`).join("") || '<div class="empty-state">Add an account to see your balances here.</div>';
}

function setPage(page) {
  const target = document.querySelector(`[data-view="${page}"]`);
  if (!target) return;
  $$(".page-view").forEach(view => view.classList.toggle("active", view === target));
  $$(".nav-link").forEach(link => link.classList.toggle("active", link.dataset.page === page));
  $("#breadcrumb-current").textContent = page[0].toUpperCase() + page.slice(1);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function fillTransactionOptions() {
  const categories = [...new Set([...Object.keys(categoryMeta), ...state.transactions.map(item => item.category)])]
    .filter(category => category !== "Other").sort((a, b) => a.localeCompare(b));
  $("#transaction-category").innerHTML = categories.map(category => `<option>${escapeHTML(category)}</option>`).join("");
  $("#budget-category").innerHTML = `<option value="Overall">Overall budget</option>${categories.filter(item => item !== "Salary" && item !== "Freelance").map(category => `<option>${escapeHTML(category)}</option>`).join("")}`;
  $("#transaction-account").innerHTML = state.accounts.map(account => `<option value="${escapeHTML(account.id)}">${escapeHTML(account.name)}</option>`).join("");
}

function openTransactionDialog(item = null) {
  if (!state.accounts.length) {
    showToast("Add an account before recording a transaction.");
    setPage("accounts");
    return;
  }
  editingId = item?.id || null;
  selectedType = item?.type || "expense";
  fillTransactionOptions();
  $("#transaction-dialog-title").textContent = item ? "Edit transaction" : "Add transaction";
  $("#save-transaction").textContent = item ? "Save changes" : "Save transaction";
  $("#transaction-amount").value = item?.amount ?? "";
  $("#transaction-date").value = item?.date || `${activeMonth}-${String(now.getDate()).padStart(2, "0")}`;
  $("#transaction-note").value = item?.note || "";
  $("#transaction-category").value = item?.category || (selectedType === "income" ? "Salary" : "Food");
  $("#transaction-account").value = item?.accountId || state.accounts[0].id;
  $$(".type-option").forEach(button => button.classList.toggle("selected", button.dataset.type === selectedType));
  $("#transaction-dialog").showModal();
  $("#transaction-amount").focus();
}

function exportCsv(transactions = state.transactions, filename = "paisa-transactions.csv") {
  const rows = [["date", "amount", "type", "category", "account", "note"], ...transactions.map(item => [
    item.date, item.amount, item.type, item.category, accountName(item.accountId), item.note || ""
  ])];
  const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  downloadFile(csv, filename, "text/csv;charset=utf-8");
}

function downloadFile(content, filename, type) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}

function parseCsvLine(line) {
  const result = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"' && line[index + 1] === '"' && quoted) { value += '"'; index += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { result.push(value.trim()); value = ""; }
    else value += char;
  }
  result.push(value.trim());
  return result;
}

async function importCsv(file) {
  const text = await file.text();
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  if (lines.length < 2) throw new Error("The CSV needs a header row and at least one transaction.");
  const headers = parseCsvLine(lines.shift()).map(value => value.toLowerCase().replace(/[\s_-]/g, ""));
  const findColumn = (...names) => headers.findIndex(header => names.includes(header));
  const dateIndex = findColumn("date", "transactiondate");
  const amountIndex = findColumn("amount", "value");
  const typeIndex = findColumn("type", "transactiontype");
  const categoryIndex = findColumn("category");
  const noteIndex = findColumn("note", "description", "details");
  if (dateIndex < 0 || amountIndex < 0) throw new Error("CSV must include date and amount columns.");
  const parsed = [];
  const errors = [];
  lines.forEach((line, index) => {
    const cells = parseCsvLine(line);
    const date = cells[dateIndex];
    const amount = Number(String(cells[amountIndex] || "").replace(/[₹,\s]/g, ""));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(amount) || amount <= 0) {
      errors.push(index + 2);
      return;
    }
    const category = categoryIndex >= 0 && cells[categoryIndex] ? cells[categoryIndex] : "Other";
    const suppliedType = typeIndex >= 0 ? (cells[typeIndex] || "").toLowerCase() : "";
    const type = suppliedType.includes("income") ? "income" : "expense";
    parsed.push({ id: crypto.randomUUID(), date, amount: Math.round(amount), type, category, note: noteIndex >= 0 ? cells[noteIndex] : "", accountId: state.accounts[0]?.id });
  });
  if (errors.length) throw new Error(`Could not import row${errors.length > 1 ? "s" : ""} ${errors.slice(0, 5).join(", ")}. Use YYYY-MM-DD dates and positive amounts.`);
  const duplicates = parsed.filter(item => state.transactions.some(existing =>
    existing.date === item.date && existing.amount === item.amount && existing.note === item.note));
  const toImport = duplicates.length && !window.confirm(`${duplicates.length} possible duplicate transaction${duplicates.length === 1 ? "" : "s"} found. Import them anyway?`) ?
    parsed.filter(item => !duplicates.includes(item)) : parsed;
  state.transactions.push(...toImport);
  saveState();
  fillTransactionOptions();
  render();
  showToast(`${toImport.length} transaction${toImport.length === 1 ? "" : "s"} imported${parsed.length > toImport.length ? ` · ${parsed.length - toImport.length} skipped` : ""}.`);
}

function updateSelection() {
  const selected = $$(".transaction-select:checked");
  $("#selected-count").textContent = `${selected.length} selected`;
  $("#bulk-toolbar").classList.toggle("hidden", selected.length === 0);
  const visible = $$(".transaction-select");
  $("#select-all").checked = visible.length > 0 && selected.length === visible.length;
}

$("#month-picker").value = activeMonth;
$("#month-picker").addEventListener("change", event => {
  if (event.target.value) { activeMonth = event.target.value; render(); }
});
$("#trend-range").addEventListener("change", renderTrend);
$("#today-label").textContent = now.toLocaleDateString("en-IN", { weekday: "long", month: "long", day: "numeric" }).toUpperCase();
$$(".nav-link").forEach(button => button.addEventListener("click", () => setPage(button.dataset.page)));
$$("[data-goto]").forEach(button => button.addEventListener("click", () => setPage(button.dataset.goto)));
$$("[data-add]").forEach(button => button.addEventListener("click", () => openTransactionDialog()));
$("#add-transaction").addEventListener("click", () => openTransactionDialog());
$("#quick-add").addEventListener("click", () => openTransactionDialog());
document.addEventListener("keydown", event => {
  if (event.key.toLowerCase() === "n" && !event.ctrlKey && !event.metaKey && !event.altKey &&
      !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName) &&
      !$(".app-dialog[open]")) {
    event.preventDefault();
    openTransactionDialog();
  }
});
$$(".type-option").forEach(button => button.addEventListener("click", () => {
  selectedType = button.dataset.type;
  $$(".type-option").forEach(option => option.classList.toggle("selected", option === button));
  const select = $("#transaction-category");
  if (selectedType === "income" && ["Food", "Rent", "Transport", "Bills", "Shopping", "Health", "Entertainment"].includes(select.value)) select.value = "Salary";
  if (selectedType === "expense" && ["Salary", "Freelance"].includes(select.value)) select.value = "Food";
}));
$("#transaction-form").addEventListener("submit", event => {
  event.preventDefault();
  const amount = Number($("#transaction-amount").value);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    showToast("Enter a whole amount greater than zero.");
    $("#transaction-amount").focus();
    return;
  }
  const item = {
    id: editingId || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`),
    amount, type: selectedType, date: $("#transaction-date").value,
    category: $("#transaction-category").value, accountId: $("#transaction-account").value,
    note: $("#transaction-note").value.trim()
  };
  if (!item.date || !item.accountId) { showToast("Choose a date and account to continue."); return; }
  if (editingId) {
    state.transactions = state.transactions.map(transaction => transaction.id === editingId ? item : transaction);
  } else {
    state.transactions.push(item);
  }
  saveState();
  fillTransactionOptions();
  render();
  $("#transaction-dialog").close();
  showToast(editingId ? "Transaction updated." : "Transaction added.", !editingId ? () => {
    state.transactions = state.transactions.filter(transaction => transaction.id !== item.id);
    saveState(); render(); showToast("Transaction removed.");
  } : null);
  editingId = null;
});

$$(".close-dialog").forEach(button => button.addEventListener("click", () => button.closest("dialog").close()));
$$("dialog").forEach(dialog => dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
}));
$("#transaction-search").addEventListener("input", renderTransactions);
$("#type-filter").addEventListener("change", renderTransactions);
$("#category-filter").addEventListener("change", renderTransactions);
$("#all-transactions").addEventListener("click", event => {
  const row = event.target.closest("tr[data-id]");
  if (!row) return;
  const item = state.transactions.find(transaction => transaction.id === row.dataset.id);
  if (!item) return;
  if (event.target.closest(".edit")) openTransactionDialog(item);
  if (event.target.closest(".delete")) {
    state.transactions = state.transactions.filter(transaction => transaction.id !== item.id);
    saveState(); render(); showToast("Transaction deleted.", () => {
      state.transactions.push(item); saveState(); render(); showToast("Transaction restored.");
    });
  }
});
$("#all-transactions").addEventListener("change", updateSelection);
$("#select-all").addEventListener("change", event => {
  $$(".transaction-select").forEach(checkbox => { checkbox.checked = event.target.checked; });
  updateSelection();
});
$("#delete-selected").addEventListener("click", () => {
  const ids = new Set($$(".transaction-select:checked").map(input => input.closest("tr").dataset.id));
  const removed = state.transactions.filter(item => ids.has(item.id));
  state.transactions = state.transactions.filter(item => !ids.has(item.id));
  saveState(); render(); showToast(`${removed.length} transaction${removed.length === 1 ? "" : "s"} deleted.`, () => {
    state.transactions.push(...removed); saveState(); render(); showToast("Transactions restored.");
  });
});
$("#export-csv").addEventListener("click", () => exportCsv());
$("#export-data").addEventListener("click", () => downloadFile(JSON.stringify(state, null, 2), "paisa-data.json", "application/json"));
$("#report-export").addEventListener("click", () => exportCsv(monthTransactions(), "paisa-monthly-report.csv"));
$("#import-button").addEventListener("click", () => $("#csv-input").click());
$("#csv-input").addEventListener("change", async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try { await importCsv(file); }
  catch (error) { console.error("CSV import failed.", error); showToast(error.message || "Could not read that CSV file."); }
});
$("#budget-month-current").addEventListener("click", () => {
  activeMonth = monthKey();
  $("#month-picker").value = activeMonth;
  render();
});
$("#add-budget").addEventListener("click", () => {
  fillTransactionOptions();
  $("#budget-category").value = "Overall";
  $("#budget-limit").value = "";
  $("#budget-dialog").showModal();
});
$("#budget-form").addEventListener("submit", event => {
  event.preventDefault();
  const category = $("#budget-category").value;
  const limit = Number($("#budget-limit").value);
  if (!Number.isSafeInteger(limit) || limit < 1) { showToast("Enter a budget greater than zero."); return; }
  const existing = state.budgets.find(item => item.category === category);
  if (existing) existing.limit = limit;
  else state.budgets.push({ category, limit });
  saveState(); render(); $("#budget-dialog").close(); showToast(`${category} budget saved.`);
});
$("#full-budgets").addEventListener("click", event => {
  const button = event.target.closest(".budget-edit");
  if (!button) return;
  fillTransactionOptions();
  $("#budget-category").value = button.dataset.budget;
  $("#budget-limit").value = state.budgets.find(item => item.category === button.dataset.budget)?.limit || "";
  $("#budget-dialog").showModal();
});
$("#add-account").addEventListener("click", () => {
  $("#account-form").reset();
  $("#account-dialog").showModal();
});
$("#account-form").addEventListener("submit", event => {
  event.preventDefault();
  const name = $("#account-name").value.trim();
  const balance = Number($("#account-balance").value);
  if (!name || !Number.isSafeInteger(balance)) { showToast("Enter a name and a valid opening balance."); return; }
  state.accounts.push({
    id: crypto.randomUUID ? crypto.randomUUID() : `account-${Date.now()}`,
    name, type: $("#account-type").value, openingBalance: balance
  });
  saveState(); fillTransactionOptions(); render(); $("#account-dialog").close(); showToast("Account added.");
});
$("#toast-undo").addEventListener("click", () => {
  if (undoAction) { const action = undoAction; undoAction = null; action(); }
});
fillTransactionOptions();
render();
