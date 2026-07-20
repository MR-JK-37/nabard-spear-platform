import { Router } from 'express';
import { queryAll, queryOne } from '../db/database.js';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { getLatestScore, getCashFlowAnalytics } from '../scoring/engine.js';
import { MODEL_CHAIN, OPENROUTER_BASE_URL, MODEL_TIMEOUT_MS } from '../config/models.js';

const router = Router();

// POST /api/chat — enterprise user chatbot
router.post('/', verifyToken, requireRole('enterprise_user'), async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ error: 'Chatbot service not configured. OPENROUTER_API_KEY not set.' });
    }

    const userId = req.user.userId;

    // Build context from user's real data
    const context = buildUserContext(userId);

    const systemPrompt = `You are a financial assistant for a rural micro-enterprise owner using the SPEAR (Sustainable Predictive Enterprise Assessment Rating) scoring system. 

You MUST answer ONLY based on the user's actual financial data provided below. Do NOT invent, guess, or hallucinate any numbers. If you don't have enough data to answer, say so clearly.

Keep responses concise, practical, and encouraging. Use simple language suitable for a rural entrepreneur. When discussing scores or risk flags, explain what they mean in plain terms.

USER'S FINANCIAL DATA:
${JSON.stringify(context, null, 2)}`;

    // Try models in fallback chain
    let lastError = null;
    for (const model of MODEL_CHAIN) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS);

        const response = await fetch(OPENROUTER_BASE_URL, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://nabard-hackathon.app',
            'X-Title': 'NABARD Cash Flow System',
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: message },
            ],
            max_tokens: 500,
            temperature: 0.7,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (!response.ok) {
          const errorData = await response.text();
          console.warn(`Model ${model} failed with status ${response.status}: ${errorData}`);
          lastError = `${model}: HTTP ${response.status}`;
          continue; // Try next model
        }

        const data = await response.json();
        const reply = data.choices?.[0]?.message?.content;

        if (!reply) {
          lastError = `${model}: Empty response`;
          continue;
        }

        return res.json({
          reply,
          model, // Transparency: show which model answered
        });
      } catch (err) {
        console.warn(`Model ${model} error:`, err.message);
        lastError = `${model}: ${err.message}`;
        continue; // Try next model
      }
    }

    // All models failed
    res.status(503).json({
      error: 'All AI models are currently unavailable. Please try again later.',
      details: lastError,
    });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Build compact context from user's real data for the chatbot
 */
function buildUserContext(userId) {
  const user = queryOne('SELECT full_name, entity_type, sector, location, years_active FROM users WHERE id = ?', [userId]);
  const score = getLatestScore(userId);
  const analytics = getCashFlowAnalytics(userId);

  const loanHistory = queryAll(
    'SELECT amount_sanctioned, tenure_months, repayment_status, decision_type, created_at FROM loan_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 5',
    [userId]
  );

  const recentPeriods = analytics.periods.slice(-6); // Last 6 periods
  const totalIncome = recentPeriods.reduce((s, p) => s + p.income, 0);
  const totalExpense = recentPeriods.reduce((s, p) => s + p.expense, 0);

  return {
    profile: {
      name: user?.full_name,
      entityType: user?.entity_type,
      sector: user?.sector,
      location: user?.location,
      yearsInBusiness: user?.years_active,
    },
    score: score ? {
      spearScore: score.totalScore,
      riskFlag: score.riskFlag,
      factors: score.breakdown?.factors?.map(f => ({
        name: f.name,
        score: f.score,
        explanation: f.explanation,
      })),
    } : null,
    recentCashFlow: {
      periodsCount: recentPeriods.length,
      totalIncome,
      totalExpense,
      netFlow: totalIncome - totalExpense,
      periods: recentPeriods,
    },
    projection: analytics.projection,
    loanHistory: loanHistory.map(l => ({
      amount: l.amount_sanctioned,
      status: l.repayment_status,
      decision: l.decision_type,
    })),
  };
}

export default router;
