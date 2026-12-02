import "./style.css";
import {
  analyzeCashFlow,
  type ExpenseCategory,
  type ExpenseItem,
} from "./domain/budgetEngine";

const STORAGE_KEY = "cashpulse_state_v1";

interface CashPulseState {
  monthlyIncome: number;
  expenses: ExpenseItem[];
}

function loadState(): CashPulseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CashPulseState) : { monthlyIncome: 0, expenses: [] };
  } catch {
    return { monthlyIncome: 0, expenses: [] };
  }
}

let state: CashPulseState = loadState();

function persistAndRender(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderAll();
}

function renderAll(): void {
  const analysis = analyzeCashFlow(state.monthlyIncome, state.expenses);

  const dispEl = document.querySelector<HTMLElement>("#disposable-amount");
  const pctEl = document.querySelector<HTMLElement>("#disposable-pct");
  const expTotalEl = document.querySelector<HTMLElement>("#total-expenses");

  if (dispEl) {
    dispEl.textContent = `${analysis.disposableIncome < 0 ? "-" : ""}$${Math.abs(analysis.disposableIncome).toLocaleString()}`;
    dispEl.className = `metric-value ${analysis.disposableIncome >= 0 ? "accent-green" : "accent-red"}`;
  }
  if (pctEl) {
    pctEl.textContent = `${analysis.disposablePct}%`;
    pctEl.className = `metric-value ${analysis.disposablePct >= 20 ? "accent-green" : analysis.disposablePct < 0 ? "accent-red" : ""}`;
  }
  if (expTotalEl) {
    expTotalEl.textContent = `$${analysis.totalExpenses.toLocaleString()}`;
  }

  // Expense list
  const expList = document.querySelector<HTMLUListElement>("#expense-list");
  if (expList) {
    expList.innerHTML =
      state.expenses.length === 0
        ? "<li>No monthly expenses logged yet. Add your bills above or click <strong>✨ Load Sample Budget</strong>.</li>"
        : state.expenses
            .map(
              (e) => `
              <li>
                <span><strong>${e.name}</strong> (${e.category}) — <strong>$${e.amount.toLocaleString()}</strong></span>
                <button type="button" data-del="${e.id}" style="min-height:34px; padding:0.2rem 0.55rem;">✕</button>
              </li>
            `
            )
            .join("");

    expList.querySelectorAll<HTMLButtonElement>("[data-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.expenses = state.expenses.filter((x) => x.id !== btn.dataset.del);
        persistAndRender();
      });
    });
  }

  // Category percentage bars
  const barsEl = document.querySelector<HTMLDivElement>("#category-bars");
  if (barsEl) {
    barsEl.innerHTML =
      analysis.categoryBreakdown.length === 0
        ? `<p style="color:var(--text-muted); font-size:0.86rem; margin:0;">Add your income and expenses to see the percentage of your paycheck going to each category.</p>`
        : analysis.categoryBreakdown
            .map(
              (c) => `
              <div class="bar-row">
                <div class="bar-header">
                  <span><strong>${c.category}</strong> ($${c.totalAmount.toLocaleString()})</span>
                  <span><strong>${c.percentOfIncome}%</strong> of income</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" style="width:${Math.min(100, c.percentOfIncome)}%;"></div>
                </div>
              </div>
            `
            )
            .join("");
  }

  // 12-Month Projections
  const projEl = document.querySelector<HTMLDivElement>("#projection-grid");
  if (projEl) {
    projEl.innerHTML = `
      <div class="metric-box">
        <span class="metric-label">3 Months</span>
        <span class="metric-value">$${analysis.projections.threeMonths.toLocaleString()}</span>
      </div>
      <div class="metric-box">
        <span class="metric-label">6 Months</span>
        <span class="metric-value">$${analysis.projections.sixMonths.toLocaleString()}</span>
      </div>
      <div class="metric-box">
        <span class="metric-label">12 Months (1 Yr)</span>
        <span class="metric-value accent-green">$${analysis.projections.twelveMonths.toLocaleString()}</span>
      </div>
    `;
  }

  const trimEl = document.querySelector<HTMLDivElement>("#trim-callout");
  if (trimEl) {
    trimEl.innerHTML =
      analysis.projections.extraYearlyFromTrim > 0
        ? `💡 <strong>1-Year Booster:</strong> Trimming just 10% off your largest flexible category raises your 12-month total to <strong>$${analysis.projections.twelveMonthsWith10PctTrim.toLocaleString()}</strong> (+$${analysis.projections.extraYearlyFromTrim.toLocaleString()}/yr).`
        : `💡 Keep logging expenses to unlock your 10% trim 1-year savings booster.`;
  }

  // Saving suggestions
  const sugEl = document.querySelector<HTMLUListElement>("#suggestions-list");
  if (sugEl) {
    sugEl.innerHTML = analysis.suggestions.map((s) => `<li>${s}</li>`).join("");
  }
}

function init(): void {
  const incomeInput = document.querySelector<HTMLInputElement>("#monthly-income-input");
  if (incomeInput && state.monthlyIncome > 0) {
    incomeInput.value = String(state.monthlyIncome);
  }

  document.querySelector<HTMLButtonElement>("#save-income-btn")?.addEventListener("click", () => {
    state.monthlyIncome = Math.max(0, Number(incomeInput?.value || 0));
    persistAndRender();
  });

  incomeInput?.addEventListener("input", () => {
    state.monthlyIncome = Math.max(0, Number(incomeInput.value || 0));
    persistAndRender();
  });

  document.querySelector<HTMLFormElement>("#expense-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nameEl = document.querySelector<HTMLInputElement>("#exp-name");
    const catEl = document.querySelector<HTMLSelectElement>("#exp-category");
    const amtEl = document.querySelector<HTMLInputElement>("#exp-amount");
    const name = nameEl?.value.trim() || "";
    const amount = Number(amtEl?.value || 0);
    if (!name || amount <= 0) return;

    state.expenses.unshift({
      id: crypto.randomUUID(),
      name,
      category: (catEl?.value as ExpenseCategory) || "Other",
      amount,
    });
    if (nameEl) nameEl.value = "";
    if (amtEl) amtEl.value = "";
    persistAndRender();
  });

  document.querySelector<HTMLButtonElement>("#load-sample-btn")?.addEventListener("click", () => {
    state = {
      monthlyIncome: 4600,
      expenses: [
        { id: crypto.randomUUID(), name: "Rent / Mortgage", category: "Housing", amount: 1350 },
        { id: crypto.randomUUID(), name: "Electric, Water & Internet", category: "Utilities", amount: 280 },
        { id: crypto.randomUUID(), name: "Groceries & Household", category: "Food & Groceries", amount: 520 },
        { id: crypto.randomUUID(), name: "Gas & Car Insurance", category: "Transportation", amount: 310 },
        { id: crypto.randomUUID(), name: "Streaming & Phone", category: "Subscriptions & Fun", amount: 140 },
      ],
    };
    if (incomeInput) incomeInput.value = "4600";
    persistAndRender();
  });

  document.querySelector<HTMLButtonElement>("#export-json-btn")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cashpulse-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.querySelector<HTMLInputElement>("#import-json-input")?.addEventListener("change", async (e) => {
    const file = (e.target as HTMLInputElement).files?.item(0);
    if (!file) return;
    const parsed = JSON.parse(await file.text()) as CashPulseState;
    if (typeof parsed.monthlyIncome === "number" && Array.isArray(parsed.expenses)) {
      state = parsed;
      if (incomeInput) incomeInput.value = String(state.monthlyIncome);
      persistAndRender();
    }
  });

  renderAll();
}

init();

