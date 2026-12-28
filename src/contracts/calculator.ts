/**
 * Contratos de domínio da calculadora empilhada (v1.1 — Issue #12).
 *
 * IMPORTANTE:
 * - Este arquivo é CONGELADO após a Issue #12 para evitar conflitos de merge.
 * - Back-end (Issue #13) implementa `CalculatorEngine` em `src/domain/`.
 * - Front-end (Issue #14) consome `CalculatorEngine` e `REPORT_LABELS` em `src/ui/`.
 */

/**
 * Item individual empilhado pelo usuário.
 * - `code`: número positivo normalizado com até 2 casas decimais
 *   (`0.01 <= code <= 999_999_999.99`, ex.: `12`, `12.5`, `12.75`, `0.5`),
 *   único na pilha por valor canônico em centésimos (`Math.round(code * 100)`).
 *   Compatível sem migração destrutiva com sessões inteiras salvas pela v1.0 (`version: 1`).
 * - `quantity`: quantidade inteira positiva (`1 <= quantity <= CALCULATOR_LIMITS.MAX_ITEM_QUANTITY`).
 */
export interface CodeItem {
  readonly code: number;
  readonly quantity: number;
}

/**
 * Limites operacionais seguros para preservar bijeção exata em centésimos (`1..99_999_999_999`),
 * aritmética exata via `BigInt` e estabilidade de memória/UI em dispositivos móveis.
 */
export const CALCULATOR_LIMITS = {
  /** Menor código inteiro da v1.0 (mantido por retrocompatibilidade; na v1.1 use `MIN_DECIMAL_CODE_VALUE` / `MIN_CODE_HUNDREDTHS`). */
  MIN_CODE_VALUE: 1,
  /** Maior parte inteira de um código (`999.999.999`, 9 dígitos antes do separador decimal). */
  MAX_CODE_VALUE: 999_999_999,
  /** Quantidade máxima de dígitos na parte inteira do código (`9`). */
  MAX_INTEGER_DIGITS: 9,
  /** Quantidade máxima de casas decimais aceitas no código (`2`). */
  MAX_DECIMAL_PLACES: 2,
  /** Fator de escala inteira para converter códigos em centésimos (`100`). */
  CODE_SCALE: 100,
  /** Menor código decimal positivo aceito na v1.1 (`0.01`, equivalente a `1` centésimo). */
  MIN_DECIMAL_CODE_VALUE: 0.01,
  /** Maior código decimal positivo aceito na v1.1 (`999_999_999.99`, equivalente a `99_999_999_999` centésimos). */
  MAX_DECIMAL_CODE_VALUE: 999_999_999.99,
  /** Menor código válido em centésimos inteiros (`1` = `0,01`). */
  MIN_CODE_HUNDREDTHS: 1,
  /** Maior código válido em centésimos inteiros (`99_999_999_999` = `999.999.999,99`). */
  MAX_CODE_HUNDREDTHS: 99_999_999_999,
  MAX_ITEM_QUANTITY: 999_999,
  MAX_STACK_ITEMS: 5_000,
} as const;

/**
 * Rótulos oficiais dos 4 relatórios exibidos na interface a partir da v1.1 (Issue #14):
 * - `CODES_SUM`: `"Códigos"` (número simples pt-BR, sem `R$`)
 * - `QUADRUPLED_TOTAL`: `"Total"` (`Soma × 4`, em `R$`)
 * - `PERCENT_50_CREDIT_CARD`: `"Cartão Crédito"` (`50%` de `Soma × 4`, em `R$`)
 * - `PERCENT_57_CASH`: `"À Vista"` (`57%` de `Soma × 4`, em `R$`)
 */
export const REPORT_LABELS = {
  CODES_SUM: 'Códigos',
  QUADRUPLED_TOTAL: 'Total',
  PERCENT_50_CREDIT_CARD: 'Cartão Crédito',
  PERCENT_57_CASH: 'À Vista',
} as const;

/**
 * Resumo em tempo real dos 4 relatórios obrigatórios do app.
 *
 * Fórmulas exatas em `BigInt` a partir de centésimos `S_100 = Σ (BigInt(Math.round(item.code * 100)) * BigInt(item.quantity))`:
 * - **Códigos** (`codesSum` = `Number(S_100) / 100`): formatado sem `R$`, inteiro limpo quando `S_100 % 100n === 0n`
 *   (ex.: `"12"`, `"1.250"`) e com vírgula `pt-BR` sem zero supérfluo à direita quando decimal (ex.: `"12,5"`, `"12,75"`).
 * - **Total** (`quadrupledCentsBig = S_100 * 4n`): `Soma × 4` em centavos inteiros exatos.
 * - **À Vista** (`percent57CentsBig = (S_100 * 228n + 50n) / 100n`): `57%` de `(Soma × 4)` em centavos com arredondamento *half-up*.
 * - **Cartão Crédito** (`percent50CentsBig = S_100 * 2n`): `50%` de `(Soma × 4)` em centavos inteiros exatos.
 */
export interface ReportSummary {
  /** Relatório 1 — Códigos (bruto): `Σ (code * quantity)` com até 2 casas decimais (`>= 0`). */
  readonly codesSum: number;

  /** Relatório 2 — Total (em centavos inteiros): `(soma × 4)` em centavos (`S_100 * 4n`). */
  readonly quadrupledCents: number;

  /** Relatório 3 — À Vista (em centavos inteiros): `57%` de `(soma × 4)` com arredondamento *half-up* (`(S_100 * 228n + 50n) / 100n`). */
  readonly percent57Cents: number;

  /** Relatório 4 — Cartão Crédito (em centavos inteiros): `50%` de `(soma × 4)` em centavos (`S_100 * 2n`). */
  readonly percent50Cents: number;

  /** Relatório 1 (Códigos) formatado em pt-BR SEM `R$` (`"0"`, `"12"`, `"12,5"`, `"12,75"`, `"1.250,5"`). */
  readonly formattedCodesSum: string;

  /** Relatório 2 (Total) formatado em Reais pt-BR com espaço ASCII `0x20` (ex.: `"R$ 0,00"`, `"R$ 50,00"`). */
  readonly formattedQuadrupled: string;

  /** Relatório 3 (À Vista) formatado em Reais pt-BR com espaço ASCII `0x20` (ex.: `"R$ 0,00"`, `"R$ 28,50"`). */
  readonly formattedPercent57: string;

  /** Relatório 4 (Cartão Crédito) formatado em Reais pt-BR com espaço ASCII `0x20` (ex.: `"R$ 0,00"`, `"R$ 25,00"`). */
  readonly formattedPercent50: string;
}

/** Estado inicial neutro dos 4 relatórios quando a pilha está vazia. */
export const EMPTY_REPORT_SUMMARY: ReportSummary = {
  codesSum: 0,
  quadrupledCents: 0,
  percent57Cents: 0,
  percent50Cents: 0,
  formattedCodesSum: '0',
  formattedQuadrupled: 'R$ 0,00',
  formattedPercent57: 'R$ 0,00',
  formattedPercent50: 'R$ 0,00',
};

/**
 * Motivos padronizados de rejeição na validação de entrada do código:
 * - `'EMPTY'`: string vazia ou apenas espaços.
 * - `'NON_POSITIVE'`: zero (`"0"`, `"0,0"`, `"0.00"`) ou números negativos (`"-5"`, `"-12,5"`).
 * - `'TOO_MANY_DECIMALS'`: mais de 2 casas decimais após `.` ou `,` (ex.: `"12,345"`, `"1.250"`).
 * - `'INVALID_FORMAT'`: letras, símbolos, múltiplos separadores (`"1.2.3"`, `"1.234,56"`), separador sem dígitos (`"12,"`, `",5"`), sinal `+`.
 * - `'EXCEEDS_MAX_LIMIT'`: valor acima de `999_999_999.99` (`> 99_999_999_999` centésimos).
 * - `'NOT_AN_INTEGER'`: mantido no union apenas para compatibilidade transitória de compilação com código/testes v1.0.
 */
export type CodeValidationErrorReason =
  | 'EMPTY'
  | 'INVALID_FORMAT'
  | 'TOO_MANY_DECIMALS'
  | 'NOT_AN_INTEGER'
  | 'NON_POSITIVE'
  | 'EXCEEDS_MAX_LIMIT';

/** Resultado tipado da validação do texto digitado para o código. */
export type CodeValidationResult =
  | {
      readonly ok: true;
      readonly code: number;
    }
  | {
      readonly ok: false;
      readonly reason: CodeValidationErrorReason;
      readonly message: string;
    };

/**
 * Contrato puro e determinístico da lógica de validação, pilha, cálculo e formatação (Issue #13).
 * Todas as operações sobre `items` são imutáveis (retornam novo array sem mutar a entrada).
 */
export interface CalculatorEngine {
  /**
   * Valida e normaliza a string digitada pelo usuário (após `trim()`).
   * - Na v1.1 aceita inteiros e decimais positivos com `.` ou `,` e até 2 casas decimais
   *   (`0.01 <= code <= 999_999_999.99`), normalizando `"12.5"` e `"12,50"` para `12.5`.
   * - Rejeita vazio (`EMPTY`), zero/negativos (`NON_POSITIVE`), 3+ casas decimais (`TOO_MANY_DECIMALS`),
   *   formato inválido (`INVALID_FORMAT`) e valores acima de `MAX_DECIMAL_CODE_VALUE` (`EXCEEDS_MAX_LIMIT`).
   */
  parsePositiveCode(rawInput: string): CodeValidationResult;

  /**
   * Insere um código válido (`> 0`) na pilha comparando pelo valor canônico em centésimos (`Math.round(code * 100)`):
   * - Se o código já existir em `items` (ex.: `12.5` quando o usuário digita `"12,50"`), incrementa `quantity + 1`
   *   no item existente preservando sua posição na lista (limitado a `CALCULATOR_LIMITS.MAX_ITEM_QUANTITY`).
   * - Se ainda não existir, empilha no TOPO da lista (`[{ code: normalizedCode, quantity: 1 }, ...items]`),
   *   respeitando `CALCULATOR_LIMITS.MAX_STACK_ITEMS`.
   */
  addOrIncrementCode(items: readonly CodeItem[], code: number): CodeItem[];

  /**
   * Aumenta em `+1` a quantidade de um `code` presente na pilha (botão `+`, comparado em centésimos).
   * Se `code` não existir na pilha, retorna cópia inalterada.
   */
  incrementQuantity(items: readonly CodeItem[], code: number): CodeItem[];

  /**
   * Diminui em `-1` a quantidade de um `code` presente na pilha (botão `-`, comparado em centésimos).
   * - Se a nova quantidade resultar em `<= 0`, REMOVE o item da pilha automaticamente.
   * - Se `code` não existir na pilha, retorna cópia inalterada.
   */
  decrementQuantity(items: readonly CodeItem[], code: number): CodeItem[];

  /** Retorna uma pilha vazia (`[]`). */
  clearAll(): CodeItem[];

  /** Calcula os 4 relatórios em tempo real a partir da pilha atual usando `BigInt` sem erros IEEE-754. */
  calculateReports(items: readonly CodeItem[]): ReportSummary;

  /** Formata um inteiro como número simples pt-BR sem `R$` (ex.: `1250` -> `"1.250"`). */
  formatIntegerPtBr(value: number): string;

  /** Formata um valor inteiro em centavos como moeda BRL pt-BR com espaço ASCII `0x20` (ex.: `1596` -> `"R$ 15,96"`). */
  formatCentsToBrl(cents: number): string;

  /**
   * Formata um código ou soma de códigos (inteiro ou decimal até 2 casas) em pt-BR sem `R$`:
   * inteiro limpo quando não há fração (`12` -> `"12"`, `1250` -> `"1.250"`) e com vírgula sem zero
   * supérfluo à direita quando há fração (`12.5` -> `"12,5"`, `12.75` -> `"12,75"`, `0.05` -> `"0,05"`).
   * Obrigatório na implementação real da Issue #13; marcado opcional na assinatura apenas para não quebrar
   * builds paralelos antes do merge entre #13 e #14.
   */
  formatCodePtBr?(value: number): string;

  /**
   * Calcula e formata com precisão `BigInt` o subtotal de um item (`code × quantity`) em pt-BR sem `R$`
   * (ex.: `code = 12.1, quantity = 3` -> `"36,3"`, evitando `36.300000000000004`).
   * Obrigatório na implementação real da Issue #13; opcional na assinatura para builds paralelos #13/#14.
   */
  formatCodeSubtotalPtBr?(code: number, quantity: number): string;
}
