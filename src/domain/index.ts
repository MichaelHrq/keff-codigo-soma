/**
 * Ponto de entrada público da camada de domínio (Issue #2).
 */

import type { CalculatorEngine } from '../contracts';
import { createCalculatorEngine } from './calculatorEngine';

export { createCalculatorEngine } from './calculatorEngine';
export { formatCentsToBrl, formatIntegerPtBr } from './formatters';

export const calculatorEngine: CalculatorEngine = createCalculatorEngine();
