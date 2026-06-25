export const WORKSPACE_AGENT_COMPOSER_MODELS = [
  { value: "openai/gpt-5.4", label: "GPT-5.4", contextWindowTokens: 1_050_000 },
  { value: "openai/gpt-5.4-mini", label: "GPT-5.4 Mini", contextWindowTokens: 400_000 },
] as const;

export const DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL = "openai/gpt-5.4-mini";
