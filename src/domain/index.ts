/**
 * Ponto de entrada público da camada de domínio (v1.1 — Issue #13).
 */

import type { CalculatorEngine } from '../contracts';
import { createCalculatorEngine } from './calculatorEngine';

export { createCalculatorEngine } from './calculatorEngine';
export {
  formatCentsToBrl,
  formatCodePtBr,
  formatCodeSubtotalPtBr,
  formatHundredthsPtBr,
  formatIntegerPtBr,
} from './formatters';

export const calculatorEngine: CalculatorEngine = createCalculatorEngine();
