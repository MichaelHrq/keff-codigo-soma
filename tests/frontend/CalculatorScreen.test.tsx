import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { REPORT_LABELS, type CalculatorEngine } from '../../src/contracts';
import { CalculatorScreen } from '../../src/ui/CalculatorScreen';
import { sanitizeCodeInput } from '../../src/ui/useCalculatorSession';
import { createFakeCacheRepository, createFakeCalculatorEngine } from './fakes';

describe('CalculatorScreen (v1.2 - Issue #20)', () => {
  it('sanitizes decimal input allowing digits 0-9, at most one separator (. or ,), 9 integer digits and 2 decimals', () => {
    expect(sanitizeCodeInput('abc12,5x')).toBe('12,5');
    expect(sanitizeCodeInput('12.75')).toBe('12.75');
    expect(sanitizeCodeInput('12,345')).toBe('12,34');
    expect(sanitizeCodeInput('12.5.6')).toBe('12.56');
    expect(sanitizeCodeInput('12,5.6')).toBe('12,56');
    expect(sanitizeCodeInput(',5')).toBe('0,5');
    expect(sanitizeCodeInput('.25')).toBe('0.25');
    expect(sanitizeCodeInput('1234567890,567')).toBe('123456789,56');
  });

  it('displays the 4 commercial report labels from REPORT_LABELS and hydrates cached session with 2 decimals and 43% À Vista', async () => {
    const engine = createFakeCalculatorEngine();
    const cache = createFakeCacheRepository([
      { code: 250, quantity: 2 },
      { code: 750, quantity: 1 },
    ]);

    const screen = await render(
      <CalculatorScreen engine={engine} cacheRepository={cache} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('stack-item-250')).toBeTruthy();
      expect(screen.getByTestId('stack-item-750')).toBeTruthy();
    });

    expect(cache.loadLastSession).toHaveBeenCalledTimes(1);
    expect(cache.saveLastSession).not.toHaveBeenCalled();

    // Nomes oficiais dos 4 relatórios
    expect(screen.getByText(REPORT_LABELS.CODES_SUM)).toBeTruthy();
    expect(screen.getByText(REPORT_LABELS.QUADRUPLED_TOTAL)).toBeTruthy();
    expect(screen.getByText(REPORT_LABELS.PERCENT_57_CASH)).toBeTruthy();
    expect(screen.getByText(REPORT_LABELS.PERCENT_50_CREDIT_CARD)).toBeTruthy();

    // Relatório 1 (Códigos) com 2 casas decimais sem R$, demais em R$ (À Vista = 43% do Total)
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('1.250,00');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 5.000,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 2.150,00');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 2.500,00');
    expect(screen.getByText('Código 250,00')).toBeTruthy();
    expect(screen.getByTestId('subtotal-250').props.children).toBe('250,00 × 2 = 500,00');
    expect(screen.getByTestId('subtotal-750').props.children).toBe('Subtotal: 750,00');
  });

  it('renders empty state showing 0,00 in Códigos, decimal-pad keyboard and disables Clear All when stack is empty', async () => {
    const engine = createFakeCalculatorEngine();
    const cache = createFakeCacheRepository([]);

    const screen = await render(
      <CalculatorScreen engine={engine} cacheRepository={cache} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('empty-stack-state')).toBeTruthy();
    });

    expect(screen.getByTestId('code-input').props.keyboardType).toBe('decimal-pad');
    const clearButton = screen.getByTestId('clear-all-button');
    expect(clearButton.props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('0,00');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 0,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 0,00');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 0,00');
  });

  it('displays integer codes with 2 decimal places (12 -> 12,00) and calculates À Vista as 43% of Total (25 -> R$ 43,00)', async () => {
    const engine = createFakeCalculatorEngine();
    const cache = createFakeCacheRepository([]);

    const screen = await render(
      <CalculatorScreen engine={engine} cacheRepository={cache} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('empty-stack-state')).toBeTruthy();
    });

    const input = screen.getByTestId('code-input');
    const addButton = screen.getByTestId('add-code-button');

    // Código inteiro 12 exibido como 12,00 na pilha e em Códigos
    await fireEvent.changeText(input, '12');
    await fireEvent.press(addButton);

    expect(screen.getByText('Código 12,00')).toBeTruthy();
    expect(screen.getByTestId('subtotal-12').props.children).toBe('Subtotal: 12,00');
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('12,00');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 48,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 20,64');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 24,00');

    // Limpa e adiciona 25 -> Total R$ 100,00, À Vista R$ 43,00 (43%), Cartão Crédito R$ 50,00 (50%)
    await fireEvent.press(screen.getByTestId('clear-all-button'));
    await fireEvent.changeText(input, '25');
    await fireEvent.press(addButton);

    expect(screen.getByText('Código 25,00')).toBeTruthy();
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('25,00');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 100,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 43,00');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 50,00');
  });

  it('accepts decimal codes with dot and comma, deduplicates 12.5 + 12,50, and formats stack items with fixed 2 decimals', async () => {
    const engine = createFakeCalculatorEngine();
    const cache = createFakeCacheRepository([]);

    const screen = await render(
      <CalculatorScreen engine={engine} cacheRepository={cache} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('empty-stack-state')).toBeTruthy();
    });

    const input = screen.getByTestId('code-input');
    const addButton = screen.getByTestId('add-code-button');

    // Adiciona 12.5 via ponto -> exibido como 12,50
    await fireEvent.changeText(input, '12.5');
    expect(input.props.value).toBe('12.5');
    await fireEvent.press(addButton);

    expect(input.props.value).toBe('');
    expect(screen.getByTestId('stack-item-12.5')).toBeTruthy();
    expect(screen.getByText('Código 12,50')).toBeTruthy();
    expect(screen.getByTestId('quantity-12.5').props.children).toBe(1);
    expect(screen.getByTestId('subtotal-12.5').props.children).toBe('Subtotal: 12,50');
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('12,50');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 50,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 21,50');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 25,00');

    // Adiciona 12,50 via vírgula -> deduplica no mesmo item (12,50 × 2 = 25,00)
    await fireEvent.changeText(input, '12,50');
    await fireEvent(input, 'submitEditing');

    expect(screen.getByTestId('quantity-12.5').props.children).toBe(2);
    expect(screen.getByTestId('subtotal-12.5').props.children).toBe('12,50 × 2 = 25,00');
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('25,00');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 100,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 43,00');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 50,00');
    expect(cache.saveLastSession).toHaveBeenLastCalledWith([{ code: 12.5, quantity: 2 }]);

    // Adiciona 12,75 (2 casas decimais) e verifica exibição decimal exata na pilha
    await fireEvent.changeText(input, '12,759');
    // Mais de 2 casas decimais é bloqueado na digitação
    expect(input.props.value).toBe('12,75');
    await fireEvent.press(addButton);

    expect(screen.getByText('Código 12,75')).toBeTruthy();
    expect(screen.getByTestId('subtotal-12.75').props.children).toBe('Subtotal: 12,75');
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('37,75');
  });

  it('formats stack items with 2 fixed decimals using local fallback when engine omits optional formatters', async () => {
    const baseEngine = createFakeCalculatorEngine();
    const engineWithoutOptionalFormatters: CalculatorEngine = {
      parsePositiveCode: baseEngine.parsePositiveCode,
      addOrIncrementCode: baseEngine.addOrIncrementCode,
      incrementQuantity: baseEngine.incrementQuantity,
      decrementQuantity: baseEngine.decrementQuantity,
      clearAll: baseEngine.clearAll,
      calculateReports: baseEngine.calculateReports,
      formatIntegerPtBr: baseEngine.formatIntegerPtBr,
      formatCentsToBrl: baseEngine.formatCentsToBrl,
    };
    const cache = createFakeCacheRepository([
      { code: 12, quantity: 1 },
      { code: 12.5, quantity: 2 },
    ]);

    const screen = await render(
      <CalculatorScreen engine={engineWithoutOptionalFormatters} cacheRepository={cache} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('stack-item-12')).toBeTruthy();
      expect(screen.getByTestId('stack-item-12.5')).toBeTruthy();
    });

    expect(screen.getByText('Código 12,00')).toBeTruthy();
    expect(screen.getByTestId('subtotal-12').props.children).toBe('Subtotal: 12,00');
    expect(screen.getByText('Código 12,50')).toBeTruthy();
    expect(screen.getByTestId('subtotal-12.5').props.children).toBe('12,50 × 2 = 25,00');
  });

  it('shows friendly validation feedback for empty, zero, and trailing separator inputs', async () => {
    const engine = createFakeCalculatorEngine();
    const cache = createFakeCacheRepository([]);

    const screen = await render(
      <CalculatorScreen engine={engine} cacheRepository={cache} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('empty-stack-state')).toBeTruthy();
    });

    const input = screen.getByTestId('code-input');
    const addButton = screen.getByTestId('add-code-button');

    // Tentativa vazia
    await fireEvent.press(addButton);
    expect(screen.getByTestId('input-error').props.children).toBe(
      'Informe um código numérico positivo.'
    );

    // Zero com decimais
    await fireEvent.changeText(input, '0,00');
    await fireEvent.press(addButton);
    expect(screen.getByTestId('input-error').props.children).toBe(
      'O código deve ser maior que zero.'
    );

    // Separador sem dígitos após vírgula
    await fireEvent.changeText(input, '12,');
    await fireEvent.press(addButton);
    expect(screen.getByTestId('input-error').props.children).toBe(
      'Digite um número válido com até 2 casas decimais (ex.: 250 ou 12,5).'
    );
    expect(cache.saveLastSession).not.toHaveBeenCalled();
  });

  it('increments with +, decrements with - removing item at zero, and clears everything on Limpar tudo', async () => {
    const engine = createFakeCalculatorEngine();
    const cache = createFakeCacheRepository([{ code: 12.1, quantity: 2 }]);

    const screen = await render(
      <CalculatorScreen engine={engine} cacheRepository={cache} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('stack-item-12.1')).toBeTruthy();
    });

    // + aumenta 12,10 para 3 (evita 36.300000000000004)
    await fireEvent.press(screen.getByTestId('increment-12.1'));
    expect(screen.getByTestId('quantity-12.1').props.children).toBe(3);
    expect(screen.getByTestId('subtotal-12.1').props.children).toBe('12,10 × 3 = 36,30');
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('36,30');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 145,20');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 62,44');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 72,60');
    expect(cache.saveLastSession).toHaveBeenLastCalledWith([{ code: 12.1, quantity: 3 }]);

    // Adiciona 50 e decrementa até 0 para remover
    await fireEvent.changeText(screen.getByTestId('code-input'), '50');
    await fireEvent.press(screen.getByTestId('add-code-button'));
    expect(screen.getByTestId('stack-item-50')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('decrement-50'));
    expect(screen.queryByTestId('stack-item-50')).toBeNull();

    // Limpar tudo zera pilha, relatórios e chama clearLastSession
    const clearButton = screen.getByTestId('clear-all-button');
    expect(clearButton.props.accessibilityState?.disabled).toBe(false);
    await fireEvent.press(clearButton);

    expect(screen.queryByTestId('stack-item-12.1')).toBeNull();
    expect(screen.getByTestId('empty-stack-state')).toBeTruthy();
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('0,00');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 0,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 0,00');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 0,00');
    expect(cache.clearLastSession).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('clear-all-button').props.accessibilityState?.disabled).toBe(true);
  });

  it('shows non-blocking warning when cache load fails', async () => {
    const engine = createFakeCalculatorEngine();
    const cache = createFakeCacheRepository([]);
    cache.loadLastSession.mockRejectedValueOnce(new Error('Storage failure'));

    const screen = await render(
      <CalculatorScreen engine={engine} cacheRepository={cache} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('cache-error')).toBeTruthy();
    });
    expect(screen.getByTestId('empty-stack-state')).toBeTruthy();
  });

  it('blocks input and submission while hydrating so cached session is never overwritten', async () => {
    const engine = createFakeCalculatorEngine();
    const cache = createFakeCacheRepository([]);
    let resolveLoad: ((items: { code: number; quantity: number }[]) => void) | undefined;

    cache.loadLastSession.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve;
        })
    );

    const screen = await render(
      <CalculatorScreen engine={engine} cacheRepository={cache} />
    );

    const input = screen.getByTestId('code-input');
    const addButton = screen.getByTestId('add-code-button');

    expect(screen.getByTestId('hydrating-indicator')).toBeTruthy();
    expect(input.props.editable).toBe(false);
    expect(addButton.props.accessibilityState?.disabled).toBe(true);

    await fireEvent(input, 'submitEditing');
    expect(cache.saveLastSession).not.toHaveBeenCalled();

    resolveLoad?.([{ code: 300, quantity: 2 }]);

    await waitFor(() => {
      expect(screen.getByTestId('stack-item-300')).toBeTruthy();
    });
    expect(screen.getByTestId('code-input').props.editable).toBe(true);
    expect(screen.getByTestId('add-code-button').props.accessibilityState?.disabled).toBe(false);
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('600,00');
  });

  it('serializes saveLastSession and clearLastSession sequentially so stale save never overwrites clear', async () => {
    const engine = createFakeCalculatorEngine();
    const cache = createFakeCacheRepository([]);
    const events: string[] = [];
    let resolvePendingSave: (() => void) | undefined;

    cache.saveLastSession.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          events.push('save:start');
          resolvePendingSave = () => {
            events.push('save:end');
            resolve();
          };
        })
    );
    cache.clearLastSession.mockImplementationOnce(async () => {
      events.push('clear:run');
    });

    const screen = await render(
      <CalculatorScreen engine={engine} cacheRepository={cache} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('empty-stack-state')).toBeTruthy();
    });

    await fireEvent.changeText(screen.getByTestId('code-input'), '150');
    await fireEvent.press(screen.getByTestId('add-code-button'));

    await waitFor(() => {
      expect(events).toEqual(['save:start']);
    });

    await fireEvent.press(screen.getByTestId('clear-all-button'));

    expect(cache.clearLastSession).not.toHaveBeenCalled();
    expect(events).toEqual(['save:start']);

    resolvePendingSave?.();

    await waitFor(() => {
      expect(events).toEqual(['save:start', 'save:end', 'clear:run']);
    });
    expect(cache.clearLastSession).toHaveBeenCalledTimes(1);
  });
});
