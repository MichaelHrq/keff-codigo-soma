import { CALCULATOR_LIMITS, type CodeItem } from '../../src/contracts';
import { calculatorEngine } from '../../src/domain';

describe('calculatorEngine (v1.2 — À Vista 43%, 2 casas fixas e BigInt)', () => {
  describe('parsePositiveCode', () => {
    it('rejeita entrada vazia ou apenas espaços (EMPTY)', () => {
      expect(calculatorEngine.parsePositiveCode('')).toMatchObject({ ok: false, reason: 'EMPTY' });
      expect(calculatorEngine.parsePositiveCode('   \t\n ')).toMatchObject({
        ok: false,
        reason: 'EMPTY',
      });
    });

    it('rejeita zero e números negativos inteiros ou decimais (NON_POSITIVE)', () => {
      const nonPositiveInputs = [
        '0',
        '0000',
        '0,0',
        '0.00',
        '00,00',
        '0000000000000,00',
        '-0',
        '-5',
        '-12,5',
        '-0.01',
        '  -42.75  ',
      ];
      for (const raw of nonPositiveInputs) {
        expect(calculatorEngine.parsePositiveCode(raw)).toMatchObject({
          ok: false,
          reason: 'NON_POSITIVE',
        });
      }
    });

    it('rejeita números com mais de 2 casas decimais (TOO_MANY_DECIMALS)', () => {
      const tooManyDecimals = ['12,345', '0.001', '1.250', '99,9999', '0,000'];
      for (const raw of tooManyDecimals) {
        expect(calculatorEngine.parsePositiveCode(raw)).toMatchObject({
          ok: false,
          reason: 'TOO_MANY_DECIMALS',
        });
      }
    });

    it('rejeita letras, símbolos, múltiplos separadores e formatos inválidos (INVALID_FORMAT)', () => {
      const invalidInputs = [
        'abc',
        '10a',
        '12,',
        '12.',
        ',5',
        '.5',
        '1.2.3',
        '1,2,3',
        '1.234,56',
        '+5',
        '+12,5',
        '-',
        '+',
        '1 2',
        '10#',
        'R$10',
        '1e5',
      ];
      for (const raw of invalidInputs) {
        expect(calculatorEngine.parsePositiveCode(raw)).toMatchObject({
          ok: false,
          reason: 'INVALID_FORMAT',
        });
      }
    });

    it('rejeita códigos acima do limite máximo (EXCEEDS_MAX_LIMIT)', () => {
      expect(calculatorEngine.parsePositiveCode('1000000000')).toMatchObject({
        ok: false,
        reason: 'EXCEEDS_MAX_LIMIT',
      });
      expect(calculatorEngine.parsePositiveCode('1000000000,00')).toMatchObject({
        ok: false,
        reason: 'EXCEEDS_MAX_LIMIT',
      });
      expect(calculatorEngine.parsePositiveCode('99999999999999999999')).toMatchObject({
        ok: false,
        reason: 'EXCEEDS_MAX_LIMIT',
      });
    });

    it('aceita inteiros e decimais positivos com . ou , normalizando equivalentes em centésimos', () => {
      expect(calculatorEngine.parsePositiveCode('1')).toEqual({ ok: true, code: 1 });
      expect(calculatorEngine.parsePositiveCode('007')).toEqual({ ok: true, code: 7 });
      expect(calculatorEngine.parsePositiveCode('  0042  ')).toEqual({ ok: true, code: 42 });
      expect(calculatorEngine.parsePositiveCode('12,0')).toEqual({ ok: true, code: 12 });
      expect(calculatorEngine.parsePositiveCode('12.00')).toEqual({ ok: true, code: 12 });
      expect(calculatorEngine.parsePositiveCode('12.5')).toEqual({ ok: true, code: 12.5 });
      expect(calculatorEngine.parsePositiveCode('12,5')).toEqual({ ok: true, code: 12.5 });
      expect(calculatorEngine.parsePositiveCode('12.50')).toEqual({ ok: true, code: 12.5 });
      expect(calculatorEngine.parsePositiveCode('12,50')).toEqual({ ok: true, code: 12.5 });
      expect(calculatorEngine.parsePositiveCode('012,50')).toEqual({ ok: true, code: 12.5 });
      expect(calculatorEngine.parsePositiveCode('12,75')).toEqual({ ok: true, code: 12.75 });
      expect(calculatorEngine.parsePositiveCode('0,50')).toEqual({ ok: true, code: 0.5 });
      expect(calculatorEngine.parsePositiveCode('0.01')).toEqual({ ok: true, code: 0.01 });
      expect(calculatorEngine.parsePositiveCode('0,01')).toEqual({ ok: true, code: 0.01 });
      expect(calculatorEngine.parsePositiveCode('999999999,99')).toEqual({
        ok: true,
        code: CALCULATOR_LIMITS.MAX_DECIMAL_CODE_VALUE,
      });
    });
  });

  describe('empilhamento e controle de quantidade com códigos decimais', () => {
    it('insere novo código decimal no topo da pilha de forma imutável', () => {
      const initial: CodeItem[] = [{ code: 120, quantity: 1 }];
      const next = calculatorEngine.addOrIncrementCode(initial, 12.5);

      expect(next).toEqual([
        { code: 12.5, quantity: 1 },
        { code: 120, quantity: 1 },
      ]);
      expect(initial).toEqual([{ code: 120, quantity: 1 }]);
    });

    it('deduplica 12.5 e 12,50 somando +1 e mantendo a posição original na pilha', () => {
      const parsedFirst = calculatorEngine.parsePositiveCode('12.5');
      const parsedSecond = calculatorEngine.parsePositiveCode('12,50');
      expect(parsedFirst.ok && parsedSecond.ok).toBe(true);
      if (!parsedFirst.ok || !parsedSecond.ok) {
        return;
      }

      let stack: CodeItem[] = [];
      stack = calculatorEngine.addOrIncrementCode(stack, 100);
      stack = calculatorEngine.addOrIncrementCode(stack, parsedFirst.code);
      stack = calculatorEngine.addOrIncrementCode(stack, 200);
      stack = calculatorEngine.addOrIncrementCode(stack, parsedSecond.code);

      expect(stack).toEqual([
        { code: 200, quantity: 1 },
        { code: 12.5, quantity: 2 },
        { code: 100, quantity: 1 },
      ]);
    });

    it('ignora códigos inválidos (<= 0, > limite ou 3+ casas decimais) em addOrIncrementCode', () => {
      const initial: CodeItem[] = [{ code: 12.5, quantity: 1 }];
      expect(calculatorEngine.addOrIncrementCode(initial, 0)).toEqual(initial);
      expect(calculatorEngine.addOrIncrementCode(initial, -1)).toEqual(initial);
      expect(calculatorEngine.addOrIncrementCode(initial, 12.345)).toEqual(initial);
      expect(calculatorEngine.addOrIncrementCode(initial, 1_000_000_000)).toEqual(initial);
    });

    it('respeita MAX_ITEM_QUANTITY ao incrementar', () => {
      const initial: CodeItem[] = [{ code: 12.5, quantity: CALCULATOR_LIMITS.MAX_ITEM_QUANTITY }];
      expect(calculatorEngine.addOrIncrementCode(initial, 12.5)).toEqual([
        { code: 12.5, quantity: CALCULATOR_LIMITS.MAX_ITEM_QUANTITY },
      ]);
      expect(calculatorEngine.incrementQuantity(initial, 12.5)).toEqual([
        { code: 12.5, quantity: CALCULATOR_LIMITS.MAX_ITEM_QUANTITY },
      ]);
    });

    it('incrementQuantity soma +1 no item alvo e mantém inalterado se código não existir', () => {
      const initial: CodeItem[] = [
        { code: 50.25, quantity: 1 },
        { code: 12.5, quantity: 3 },
      ];
      expect(calculatorEngine.incrementQuantity(initial, 12.5)).toEqual([
        { code: 50.25, quantity: 1 },
        { code: 12.5, quantity: 4 },
      ]);
      expect(calculatorEngine.incrementQuantity(initial, 999)).toEqual(initial);
    });

    it('decrementQuantity subtrai -1 e remove o item automaticamente ao chegar a zero', () => {
      const initial: CodeItem[] = [
        { code: 50.5, quantity: 2 },
        { code: 0.01, quantity: 1 },
      ];

      const afterFirst = calculatorEngine.decrementQuantity(initial, 50.5);
      expect(afterFirst).toEqual([
        { code: 50.5, quantity: 1 },
        { code: 0.01, quantity: 1 },
      ]);

      const afterRemovingMin = calculatorEngine.decrementQuantity(afterFirst, 0.01);
      expect(afterRemovingMin).toEqual([{ code: 50.5, quantity: 1 }]);

      const afterRemovingAll = calculatorEngine.decrementQuantity(afterRemovingMin, 50.5);
      expect(afterRemovingAll).toEqual([]);
    });

    it('clearAll retorna pilha vazia', () => {
      expect(calculatorEngine.clearAll()).toEqual([]);
    });
  });

  describe('calculateReports e formatação pt-BR (v1.2 — À Vista 43% + 2 casas fixas + half-up)', () => {
    it('vetor 1: pilha vazia retorna resumo zerado com Códigos "0,00"', () => {
      expect(calculatorEngine.calculateReports([])).toEqual({
        codesSum: 0,
        quadrupledCents: 0,
        percent57Cents: 0,
        percent50Cents: 0,
        formattedCodesSum: '0,00',
        formattedQuadrupled: 'R$ 0,00',
        formattedPercent57: 'R$ 0,00',
        formattedPercent50: 'R$ 0,00',
      });
    });

    it('vetor 2: [25 x 1] (sanidade v1.2: Total R$ 100,00, À Vista R$ 43,00, Cartão Crédito R$ 50,00)', () => {
      expect(calculatorEngine.calculateReports([{ code: 25, quantity: 1 }])).toEqual({
        codesSum: 25,
        quadrupledCents: 10000,
        percent57Cents: 4300,
        percent50Cents: 5000,
        formattedCodesSum: '25,00',
        formattedQuadrupled: 'R$ 100,00',
        formattedPercent57: 'R$ 43,00',
        formattedPercent50: 'R$ 50,00',
      });
    });

    it('vetor 3: [7 x 1] (precisão inteira sem erro IEEE-754)', () => {
      expect(calculatorEngine.calculateReports([{ code: 7, quantity: 1 }])).toEqual({
        codesSum: 7,
        quadrupledCents: 2800,
        percent57Cents: 1204,
        percent50Cents: 1400,
        formattedCodesSum: '7,00',
        formattedQuadrupled: 'R$ 28,00',
        formattedPercent57: 'R$ 12,04',
        formattedPercent50: 'R$ 14,00',
      });
    });

    it('vetor 4: [12.5 x 1] exibe Códigos com 2 casas ("12,50")', () => {
      expect(calculatorEngine.calculateReports([{ code: 12.5, quantity: 1 }])).toEqual({
        codesSum: 12.5,
        quadrupledCents: 5000,
        percent57Cents: 2150,
        percent50Cents: 2500,
        formattedCodesSum: '12,50',
        formattedQuadrupled: 'R$ 50,00',
        formattedPercent57: 'R$ 21,50',
        formattedPercent50: 'R$ 25,00',
      });
    });

    it('vetor 5: ["12.5" + "12,50"] -> [12.5 x 2] exibe Códigos "25,00"', () => {
      expect(calculatorEngine.calculateReports([{ code: 12.5, quantity: 2 }])).toEqual({
        codesSum: 25,
        quadrupledCents: 10000,
        percent57Cents: 4300,
        percent50Cents: 5000,
        formattedCodesSum: '25,00',
        formattedQuadrupled: 'R$ 100,00',
        formattedPercent57: 'R$ 43,00',
        formattedPercent50: 'R$ 50,00',
      });
    });

    it('vetor 6: [12.75 x 1]', () => {
      expect(calculatorEngine.calculateReports([{ code: 12.75, quantity: 1 }])).toEqual({
        codesSum: 12.75,
        quadrupledCents: 5100,
        percent57Cents: 2193,
        percent50Cents: 2550,
        formattedCodesSum: '12,75',
        formattedQuadrupled: 'R$ 51,00',
        formattedPercent57: 'R$ 21,93',
        formattedPercent50: 'R$ 25,50',
      });
    });

    it('vetor 7: [0.5 x 1]', () => {
      expect(calculatorEngine.calculateReports([{ code: 0.5, quantity: 1 }])).toEqual({
        codesSum: 0.5,
        quadrupledCents: 200,
        percent57Cents: 86,
        percent50Cents: 100,
        formattedCodesSum: '0,50',
        formattedQuadrupled: 'R$ 2,00',
        formattedPercent57: 'R$ 0,86',
        formattedPercent50: 'R$ 1,00',
      });
    });

    it('vetor 8: [0.1 x 1] aplica arredondamento half-up em À Vista (17,20 -> 17 centavos)', () => {
      expect(calculatorEngine.calculateReports([{ code: 0.1, quantity: 1 }])).toEqual({
        codesSum: 0.1,
        quadrupledCents: 40,
        percent57Cents: 17,
        percent50Cents: 20,
        formattedCodesSum: '0,10',
        formattedQuadrupled: 'R$ 0,40',
        formattedPercent57: 'R$ 0,17',
        formattedPercent50: 'R$ 0,20',
      });
    });

    it('vetor 9: [0.01 x 1] aplica arredondamento half-up em À Vista (1,72 -> 2 centavos)', () => {
      expect(calculatorEngine.calculateReports([{ code: 0.01, quantity: 1 }])).toEqual({
        codesSum: 0.01,
        quadrupledCents: 4,
        percent57Cents: 2,
        percent50Cents: 2,
        formattedCodesSum: '0,01',
        formattedQuadrupled: 'R$ 0,04',
        formattedPercent57: 'R$ 0,02',
        formattedPercent50: 'R$ 0,02',
      });
    });

    it('vetor 10: [12.1 x 3] evita erro de ponto flutuante (36.300000000000004) e exibe "36,30"', () => {
      expect(calculatorEngine.calculateReports([{ code: 12.1, quantity: 3 }])).toEqual({
        codesSum: 36.3,
        quadrupledCents: 14520,
        percent57Cents: 6244,
        percent50Cents: 7260,
        formattedCodesSum: '36,30',
        formattedQuadrupled: 'R$ 145,20',
        formattedPercent57: 'R$ 62,44',
        formattedPercent50: 'R$ 72,60',
      });
    });

    it('vetor 11: [999_999_999.99 x 999_999] preserva precisão exata em BigInt no limite extremo', () => {
      // 99_999_999_999n * 999_999n = 99_999_899_999_000_001n
      // À Vista (43%): (99_999_899_999_000_001n * 172n + 50n) / 100n = 171_999_827_998_280_002n
      const summary = calculatorEngine.calculateReports([
        {
          code: CALCULATOR_LIMITS.MAX_DECIMAL_CODE_VALUE,
          quantity: CALCULATOR_LIMITS.MAX_ITEM_QUANTITY,
        },
      ]);

      expect(summary.formattedCodesSum).toBe('999.998.999.990.000,01');
      expect(summary.formattedQuadrupled).toBe('R$ 3.999.995.999.960.000,04');
      expect(summary.formattedPercent57).toBe('R$ 1.719.998.279.982.800,02');
      expect(summary.formattedPercent50).toBe('R$ 1.999.997.999.980.000,02');

      expect(summary.formattedCodesSum).not.toContain('R$');
      for (const brl of [
        summary.formattedQuadrupled,
        summary.formattedPercent57,
        summary.formattedPercent50,
      ]) {
        expect(brl.startsWith('R$ ')).toBe(true);
        expect(brl.charCodeAt(2)).toBe(0x20);
        expect(brl).not.toContain('\u00A0');
      }
    });

    it('valida casos de borda de arredondamento half-up em À Vista (43%)', () => {
      // 0.03 -> 3 * 172 = 516 -> (516 + 50) / 100 = 5 centavos
      expect(calculatorEngine.calculateReports([{ code: 0.03, quantity: 1 }]).percent57Cents).toBe(
        5
      );
      // 0.04 -> 4 * 172 = 688 -> (688 + 50) / 100 = 7 centavos
      expect(calculatorEngine.calculateReports([{ code: 0.04, quantity: 1 }]).percent57Cents).toBe(
        7
      );
      // 0.09 -> 9 * 172 = 1548 -> (1548 + 50) / 100 = 15 centavos (abaixo de 0,5)
      expect(calculatorEngine.calculateReports([{ code: 0.09, quantity: 1 }]).percent57Cents).toBe(
        15
      );
      // 0.16 -> 16 * 172 = 2752 -> (2752 + 50) / 100 = 28 centavos (acima de 0,5)
      expect(calculatorEngine.calculateReports([{ code: 0.16, quantity: 1 }]).percent57Cents).toBe(
        28
      );
    });

    it('implementa formatCodePtBr e formatCodeSubtotalPtBr sempre com 2 casas decimais e precisão BigInt', () => {
      expect(calculatorEngine.formatCodePtBr).toBeDefined();
      expect(calculatorEngine.formatCodeSubtotalPtBr).toBeDefined();

      expect(calculatorEngine.formatCodePtBr?.(0)).toBe('0,00');
      expect(calculatorEngine.formatCodePtBr?.(12)).toBe('12,00');
      expect(calculatorEngine.formatCodePtBr?.(1250)).toBe('1.250,00');
      expect(calculatorEngine.formatCodePtBr?.(12.5)).toBe('12,50');
      expect(calculatorEngine.formatCodePtBr?.(12.75)).toBe('12,75');
      expect(calculatorEngine.formatCodePtBr?.(0.05)).toBe('0,05');
      expect(calculatorEngine.formatCodePtBr?.(1250.5)).toBe('1.250,50');

      expect(calculatorEngine.formatCodeSubtotalPtBr?.(12.1, 3)).toBe('36,30');
      expect(calculatorEngine.formatCodeSubtotalPtBr?.(12.5, 2)).toBe('25,00');
      expect(calculatorEngine.formatCodeSubtotalPtBr?.(0.05, 3)).toBe('0,15');
      expect(
        calculatorEngine.formatCodeSubtotalPtBr?.(
          CALCULATOR_LIMITS.MAX_DECIMAL_CODE_VALUE,
          CALCULATOR_LIMITS.MAX_ITEM_QUANTITY
        )
      ).toBe('999.998.999.990.000,01');
    });

    it('formata inteiros e centavos isoladamente em pt-BR', () => {
      expect(calculatorEngine.formatIntegerPtBr(0)).toBe('0');
      expect(calculatorEngine.formatIntegerPtBr(999)).toBe('999');
      expect(calculatorEngine.formatIntegerPtBr(1_000_000)).toBe('1.000.000');

      expect(calculatorEngine.formatCentsToBrl(0)).toBe('R$ 0,00');
      expect(calculatorEngine.formatCentsToBrl(5)).toBe('R$ 0,05');
      expect(calculatorEngine.formatCentsToBrl(99)).toBe('R$ 0,99');
      expect(calculatorEngine.formatCentsToBrl(100)).toBe('R$ 1,00');
      expect(calculatorEngine.formatCentsToBrl(123_456_789)).toBe('R$ 1.234.567,89');
    });
  });
});
