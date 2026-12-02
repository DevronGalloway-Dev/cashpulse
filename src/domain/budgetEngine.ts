// src/domain/budgetEngine.ts

export type ExpenseCategory =
  | "Housing"
  | "Utilities"
  | "Food & Groceries"
  | "Transportation"
  | "Debt & Loans"
  | "Subscriptions & Fun"
  | "Other";

export interface ExpenseItem {
  id: string;
  name: string;
  category: ExpenseCategory;
  amount: number;
}

export interface CategoryBreakdown {
  category: ExpenseCategory;
  totalAmount: number;
  percentOfIncome: number;
}

export interface BudgetAnalysis {
  monthlyIncome: number;
  totalExpenses: number;
  disposableIncome: number;
  disposablePct: number;
  expensePct: number;
  categoryBreakdown: CategoryBreakdown[];
  projections: {
    threeMonths: number;
    sixMonths: number;
    twelveMonths: number;
    twelveMonthsWith10PctTrim: number;
    extraYearlyFromTrim: number;
  };
  suggestions: string[];
}

export function analyzeCashFlow(
  monthlyIncome: number,
  expenses: ExpenseItem[]
): BudgetAnalysis {
  const income = Math.max(0, Number(monthlyIncome) || 0);
  const totalExpenses = Number(
    expenses.reduce((sum, e) => sum + Math.max(0, e.amount), 0).toFixed(2)
  );

  const disposableIncome = Number((income - totalExpenses).toFixed(2));
  const disposablePct =
    income > 0 ? Number(((disposableIncome / income) * 100).toFixed(1)) : 0;
  const expensePct =
    income > 0 ? Number(((totalExpenses / income) * 100).toFixed(1)) : 0;

  // Group expenses by category and calculate % of total income
  const map = new Map<ExpenseCategory, number>();
  expenses.forEach((e) => {
    map.set(e.category, (map.get(e.category) || 0) + Math.max(0, e.amount));
  });

  const categoryBreakdown: CategoryBreakdown[] = Array.from(map.entries())
    .map(([category, total]) => ({
      category,
      totalAmount: Number(total.toFixed(2)),
      percentOfIncome:
        income > 0 ? Number(((total / income) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount);

  // Projections (3, 6, 12 months + "What if I trim 10% off my biggest non-housing category?")
  const flexibleTop = categoryBreakdown.find(
    (c) => c.category !== "Housing" && c.category !== "Debt & Loans"
  );
  const monthlyTrimSavings = flexibleTop ? flexibleTop.totalAmount * 0.1 : 0;

  const threeMonths = Number((disposableIncome * 3).toFixed(2));
  const sixMonths = Number((disposableIncome * 6).toFixed(2));
  const twelveMonths = Number((disposableIncome * 12).toFixed(2));
  const twelveMonthsWith10PctTrim = Number(
    ((disposableIncome + monthlyTrimSavings) * 12).toFixed(2)
  );
  const extraYearlyFromTrim = Number((monthlyTrimSavings * 12).toFixed(2));

  // Rule-based saving suggestions tailored to the user's exact numbers
  const suggestions: string[] = [];

  if (income <= 0) {
    suggestions.push("Enter your net monthly take-home income above to unlock your cash-flow ratios and 12-month forecast.");
  } else {
    if (disposableIncome < 0) {
      suggestions.push(
        `Deficit Alert: Expenses exceed income by $${Math.abs(disposableIncome).toLocaleString()}/mo. Pause non-essential spending immediately to stop cash burn.`
      );
    } else if (disposablePct >= 20) {
      suggestions.push(
        `Strong Cash Buffer (${disposablePct}% kept): You beat the 20% savings benchmark. Automate transferring $${disposableIncome.toLocaleString()} on payday into a dedicated high-yield savings bucket.`
      );
    } else {
      const gapTo20 = Number((income * 0.2 - disposableIncome).toFixed(0));
      suggestions.push(
        `Boost Savings Rate: You currently keep ${disposablePct}% of income. Trimming $${gapTo20.toLocaleString()}/mo moves you to the 20% benchmark.`
      );
    }

    const housing = categoryBreakdown.find((c) => c.category === "Housing");
    if (housing && housing.percentOfIncome > 32) {
      suggestions.push(
        `High Housing Load (${housing.percentOfIncome}% of income): Keep variable costs lean since housing sits above the 30% guideline.`
      );
    }

    const subs = categoryBreakdown.find(
      (c) => c.category === "Subscriptions & Fun"
    );
    if (subs && subs.percentOfIncome > 10) {
      suggestions.push(
        `Subscription & Lifestyle Check (${subs.percentOfIncome}% of income): Auditing recurring charges here could free up $${Math.round(subs.totalAmount * 0.25 * 12).toLocaleString()}/year.`
      );
    }

    if (flexibleTop && extraYearlyFromTrim >= 120) {
      suggestions.push(
        `10% Trim Opportunity: Cutting just 10% from "${flexibleTop.category}" ($${monthlyTrimSavings.toFixed(0)}/mo) adds +$${extraYearlyFromTrim.toLocaleString()} to your 12-month total.`
      );
    }
  }

  return {
    monthlyIncome: income,
    totalExpenses,
    disposableIncome,
    disposablePct,
    expensePct,
    categoryBreakdown,
    projections: {
      threeMonths,
      sixMonths,
      twelveMonths,
      twelveMonthsWith10PctTrim,
      extraYearlyFromTrim,
    },
    suggestions,
  };
}

