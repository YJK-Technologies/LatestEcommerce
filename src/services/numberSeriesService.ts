import { apiRequest } from './apiClient';

export type CodeGenerationType = 'Auto' | 'Manual';

interface CodeGenerationRow {
  code_generation?: string;
}

export async function fetchCodeGenerationApi(
  companyCode: string,
  screenType: string
): Promise<CodeGenerationType> {
  if (!screenType.trim()) return 'Manual';

  try {
    const res = await apiRequest<
      CodeGenerationRow[] | { data?: CodeGenerationRow[]; recordset?: CodeGenerationRow[]; code_generation?: string }
    >('/getCodeGeneration', {
      method: 'POST',
      body: JSON.stringify({
        company_code: companyCode.trim(),
        Screen_Type: screenType.trim(),
      }),
    });

    const rows: CodeGenerationRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : res && typeof res === 'object' && 'code_generation' in res
            ? [{ code_generation: res.code_generation }]
            : [];

    const raw = String(rows[0]?.code_generation || '').trim().toLowerCase();
    return raw === 'auto' ? 'Auto' : 'Manual';
  } catch (err) {
    console.error(`Error in fetchCodeGenerationApi (${screenType}):`, err);
    return 'Manual';
  }
}