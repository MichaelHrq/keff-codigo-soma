/**
 * Ponto de entrada público da camada de domínio.
 *
 * PROPRIEDADE EXCLUSIVA DO BACK-END (Issue #2):
 * Substituir este stub inicial pela implementação completa de `CalculatorEngine`
 * mantendo a exportação nomeada `calculatorEngine`.
 */

import {
  EMPTY_REPORT_SUMMARY,
  type CalculatorEngine,
  type CodeItem,
} from '../contracts';

export const calculatorEngine: CalculatorEngine = {
  parsePositiveCode: () => ({
    ok: false,
    reason: 'EMPTY',
    message: 'Informe um código inteiro positivo.',
  }),
  addOrIncrementCode: (items: readonly CodeItem[]) => [...items],
  incrementQuantity: (items: readonly CodeItem[]) => [...items],
  decrementQuantity: (items: readonly CodeItem[]) => [...items],
  clearAll: () => [],
  calculateReports: () => EMPTY_REPORT_SUMMARY,
  formatIntegerPtBr: () => '0',
  formatCentsToBrl: () => 'R$ 0,00',
};
