// src/config/insertConfig.ts
const STORAGE_KEY = 'yjk_active_insert_config';

export interface InsertConfig {
  company_code: string;
  location_code: string;
}

function readInitialConfig(): InsertConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        company_code: String(parsed?.company_code || '').trim(),
        location_code: String(parsed?.location_code || '').trim(),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { company_code: '', location_code: '' };
}

export const INSERT_CONFIG: InsertConfig = readInitialConfig();

export function updateInsertConfig(
  userCompanyCode?: string,
  userLocationCode?: string
): InsertConfig {
  const nextCompany = String(userCompanyCode || '').trim();
  const nextLocation = String(userLocationCode || '').trim();

  if (nextCompany) INSERT_CONFIG.company_code = nextCompany;
  if (nextLocation) INSERT_CONFIG.location_code = nextLocation;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INSERT_CONFIG));
  } catch {
    // Ignore storage errors
  }

  return INSERT_CONFIG;
}