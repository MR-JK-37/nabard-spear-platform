// Cash Flow Projection — simple weighted moving average extrapolation
// Projects income and expense forward 3 periods

/**
 * Project cash flow forward 3 periods using weighted moving average
 * @param {number[]} incomes - Historical income amounts per period
 * @param {number[]} expenses - Historical expense amounts per period
 * @param {string[]} dates - Period dates (YYYY-MM-DD)
 * @returns {object} projection with projected periods
 */
export function projectCashFlow(incomes, expenses, dates) {
  if (!incomes || incomes.length < 2 || !expenses || expenses.length < 2) {
    return { projected: [], method: 'insufficient_data' };
  }

  const projectedIncomes = projectSeries(incomes, 3);
  const projectedExpenses = projectSeries(expenses, 3);

  // Generate future period dates
  const lastDate = dates[dates.length - 1];
  const futureDates = generateFutureDates(lastDate, 3);

  const projected = futureDates.map((date, i) => ({
    period: date,
    income: Math.round(projectedIncomes[i]),
    expense: Math.round(projectedExpenses[i]),
    netFlow: Math.round(projectedIncomes[i] - projectedExpenses[i]),
    isProjected: true,
  }));

  return {
    projected,
    method: 'weighted_moving_average',
    note: 'Projected values based on recent trends. These are estimates, not guarantees.',
  };
}

/**
 * Weighted moving average projection
 * Recent values weighted more heavily
 */
function projectSeries(series, periodsAhead) {
  const n = series.length;
  // Use last 4 values (or all if fewer)
  const windowSize = Math.min(4, n);
  const window = series.slice(-windowSize);
  
  // Calculate weighted average (more recent = higher weight)
  const weights = window.map((_, i) => i + 1);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const weightedAvg = window.reduce((sum, val, i) => sum + val * weights[i], 0) / totalWeight;

  // Calculate trend (slope)
  let slope = 0;
  if (n >= 3) {
    const recent = series.slice(-3);
    slope = (recent[2] - recent[0]) / 2;
  }

  // Project forward with dampened trend
  const projected = [];
  for (let i = 1; i <= periodsAhead; i++) {
    const dampening = Math.pow(0.7, i); // Trend dampens over distance
    const value = Math.max(0, weightedAvg + slope * dampening * i);
    projected.push(value);
  }

  return projected;
}

/**
 * Generate future period dates (monthly)
 */
function generateFutureDates(lastDateStr, count) {
  const dates = [];
  const lastDate = new Date(lastDateStr);
  
  for (let i = 1; i <= count; i++) {
    const futureDate = new Date(lastDate);
    futureDate.setMonth(futureDate.getMonth() + i);
    dates.push(futureDate.toISOString().split('T')[0]);
  }

  return dates;
}

export default { projectCashFlow };
