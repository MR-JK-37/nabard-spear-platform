// OpenRouter Model Fallback Chain Configuration
// Ordered by capability, then cost. Easily editable.

export const MODEL_CHAIN = [
  'google/gemini-2.0-flash-001',
  'meta-llama/llama-4-scout',
  'mistralai/mistral-small-3.1-24b-instruct',
  'google/gemma-3-4b-it:free',
];

export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1/chat/completions';
export const MODEL_TIMEOUT_MS = 12000; // 12 seconds per model attempt
