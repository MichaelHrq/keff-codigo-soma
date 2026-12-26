/**
 * Contratos congelados de domínio da calculadora empilhada (Issue #1).
 *
 * IMPORTANTE:
 * - Este arquivo é CONGELADO após a Issue #1 para evitar conflitos de merge.
 * - Back-end (Issue #2) implementa `CalculatorEngine` em `src/domain/`.
 * - Front-end (Issue #3) consome `CalculatorEngine` em `src/ui/`.
 */

/**
 * Item individual empilhado pelo usuário.
 * - `code`: número inteiro positivo (`>= 1` e `<= CALCULATOR_LIMITS.MAX_CODE_VALUE`), único na pilha.
 * - `quantity`: quantidade inteira positiva (`>= 1` e `<= CALCULATOR_LIMITS.MAX_ITEM_QUANTITY`).
 */
export interface CodeItem {
  readonly code: number;
  readonly quantity: number;
}

/**
 * Limites operacionais seguros para preservar precisão inteira exata em IEEE-754 (`Number.isSafeInteger`)
 * e evitar degradação de memória/UI em dispositivos móveis.
 */
export const CALCULATOR_LIMITS = {
  MIN_CODE_VALUE: 1,
  MAX_CODE_VALUE: 999_999_999,
  MAX_ITEM_QUANTITY: 999_999,
  MAX_STACK_ITEMS: 5_000,
} as const;

/**
 * Resumo em tempo real dos 4 relatórios obrigatórios do app.
 *
 * Fórmulas exatas em centavos inteiros (eliminando erro IEEE-754 como `7 * 4 * 0.57 = 15.959999999999999`):
 * - `codesSum = Σ (item.code * item.quantity)` (inteiro `>= 0`)
 * - `quadrupledCents = codesSum * 400` (`soma × 4` em Reais = `× 400` centavos)
 * - `percent57Cents = codesSum * 228` (`57%` de `soma × 4` em Reais = `57 * 4 = 228` centavos por unidade de soma)
 * - `percent50Cents = codesSum * 200` (`50%` de `soma × 4` em Reais = `50 * 4 = 200` centavos por unidade de soma)
 */
export interface ReportSummary {
  /** Relatório 1 (bruto): `Σ (code * quantity)` como inteiro `>= 0`. */
  readonly codesSum: number;

  /** Relatório 2 (em centavos inteiros): `(soma × 4)` em centavos (`codesSum * 400`). */
  readonly quadrupledCents: number;

  /** Relatório 3 (em centavos inteiros): `57%` de `(soma × 4)` em centavos (`codesSum * 228`). */
  readonly percent57Cents: number;

  /** Relatório 4 (em centavos inteiros): `50%` de `(soma × 4)` em centavos (`codesSum * 200`). */
  readonly percent50Cents: number;

  /** Relatório 1 formatado como número inteiro simples pt-BR SEM `R$` (ex.: `"0"`, `"25"`, `"1.250"`). */
  readonly formattedCodesSum: string;

  /** Relatório 2 formatado em Reais pt-BR com espaço ASCII `0x20` (ex.: `"R$ 0,00"`, `"R$ 100,00"`). */
  readonly formattedQuadrupled: string;

  /** Relatório 3 formatado em Reais pt-BR com espaço ASCII `0x20` (ex.: `"R$ 0,00"`, `"R$ 15,96"`). */
  readonly formattedPercent57: string;

  /** Relatório 4 formatado em Reais pt-BR com espaço ASCII `0x20` (ex.: `"R$ 0,00"`, `"R$ 14,00"`). */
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

/** Motivos padronizados de rejeição na validação de entrada do código. */
export type CodeValidationErrorReason =
  | 'EMPTY'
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
 * Contrato puro e determinístico da lógica de validação, pilha, cálculo e formatação (Issue #2).
 * Todas as operações sobre `items` são imutáveis (retornam novo array sem mutar a entrada).
 */
export interface CalculatorEngine {
  /**
   * Valida a string digitada pelo usuário (após `trim()`).
   * - Aceita apenas dígitos inteiros positivos (`1 <= code <= CALCULATOR_LIMITS.MAX_CODE_VALUE`, ex.: `"42"`, `"007"` -> `7`).
   * - Rejeita string vazia (`EMPTY`), decimais/letras/sinais inválidos (`NOT_AN_INTEGER`),
   *   zero ou negativos (`NON_POSITIVE`) e valores acima de `MAX_CODE_VALUE` (`EXCEEDS_MAX_LIMIT`).
   */
  parsePositiveCode(rawInput: string): CodeValidationResult;

  /**
   * Insere um código válido (`> 0`) na pilha:
   * - Se `code` já existir em `items`, incrementa `quantity + 1` no item existente preservando a ordem atual da lista
   *   (limitado a `CALCULATOR_LIMITS.MAX_ITEM_QUANTITY`).
   * - Se `code` ainda não existir, empilha no TOPO da lista (`[{ code, quantity: 1 }, ...items]`),
   *   respeitando `CALCULATOR_LIMITS.MAX_STACK_ITEMS`.
   */
  addOrIncrementCode(items: readonly CodeItem[], code: number): CodeItem[];

  /**
   * Aumenta em `+1` a quantidade de um `code` já presente na pilha (botão `+`).
   * Se `code` não existir na pilha, retorna cópia inalterada.
   */
  incrementQuantity(items: readonly CodeItem[], code: number): CodeItem[];

  /**
   * Diminui em `-1` a quantidade de um `code` presente na pilha (botão `-`).
   * - Se a nova quantidade resultar em `<= 0`, REMOVE o item da pilha automaticamente.
   * - Se `code` não existir na pilha, retorna cópia inalterada.
   */
  decrementQuantity(items: readonly CodeItem[], code: number): CodeItem[];

  /** Retorna uma pilha vazia (`[]`). */
  clearAll(): CodeItem[];

  /** Calcula os 4 relatórios em tempo real a partir da pilha atual sem erros de ponto flutuante. */
  calculateReports(items: readonly CodeItem[]): ReportSummary;

  /** Formata um inteiro como número simples pt-BR sem `R$` (ex.: `1250` -> `"1.250"`). */
  formatIntegerPtBr(value: number): string;

  /** Formata um valor inteiro em centavos como moeda BRL pt-BR com espaço ASCII `0x20` (ex.: `1596` -> `"R$ 15,96"`). */
  formatCentsToBrl(cents: number): string;
}
