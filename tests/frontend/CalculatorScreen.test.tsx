import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { CalculatorScreen } from '../../src/ui/CalculatorScreen';
import { sanitizeNumericCodeInput } from '../../src/ui/useCalculatorSession';
import { createFakeCacheRepository, createFakeCalculatorEngine } from './fakes';

describe('CalculatorScreen (Issue #3)', () => {
  it('sanitizes numeric input keeping only ASCII digits 0-9 up to 9 digits', () => {
    expect(sanitizeNumericCodeInput('abc12.5,-34!')).toBe('12534');
    expect(sanitizeNumericCodeInput('1234567890123')).toBe('123456789');
  });

  it('hydrates cached session on mount without overwriting cache and renders 4 reports', async () => {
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

    // Relatório 1 sem R$, relatórios 2, 3 e 4 em R$
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('1.250');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 5.000,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 2.850,00');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 2.500,00');
    expect(screen.getByTestId('subtotal-250').props.children.join('')).toBe('Subtotal: 500');
  });

  it('renders empty state and disables Clear All when stack is empty', async () => {
    const engine = createFakeCalculatorEngine();
    const cache = createFakeCacheRepository([]);

    const screen = await render(
      <CalculatorScreen engine={engine} cacheRepository={cache} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('empty-stack-state')).toBeTruthy();
    });

    const clearButton = screen.getByTestId('clear-all-button');
    expect(clearButton.props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('0');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 0,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 0,00');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 0,00');
  });

  it('adds codes, filters non-digits, shows error for invalid input, and increments repeated codes', async () => {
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

    // Tentativa vazia exibe feedback amigável
    await fireEvent.press(addButton);
    expect(screen.getByTestId('input-error')).toBeTruthy();
    expect(cache.saveLastSession).not.toHaveBeenCalled();

    // Letras e símbolos são removidos; "0" é rejeitado pela validação
    await fireEvent.changeText(input, 'abc0.,-');
    expect(input.props.value).toBe('0');
    await fireEvent.press(addButton);
    expect(screen.getByTestId('input-error').props.children).toBe(
      'O código deve ser um número maior que zero.'
    );

    // Adiciona código 7 (vetor clássico IEEE-754: 7 * 4 * 57% = R$ 15,96)
    await fireEvent.changeText(input, '7x');
    expect(input.props.value).toBe('7');
    await fireEvent.press(addButton);

    expect(input.props.value).toBe('');
    expect(screen.queryByTestId('input-error')).toBeNull();
    expect(screen.getByTestId('quantity-7').props.children).toBe(1);
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('7');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 28,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 15,96');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 14,00');
    expect(cache.saveLastSession).toHaveBeenLastCalledWith([{ code: 7, quantity: 1 }]);

    // Código repetido via submitEditing incrementa quantidade sem duplicar linha
    await fireEvent.changeText(input, '7');
    await fireEvent(input, 'submitEditing');

    expect(screen.getByTestId('quantity-7').props.children).toBe(2);
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('14');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 56,00');
    expect(cache.saveLastSession).toHaveBeenLastCalledWith([{ code: 7, quantity: 2 }]);
  });

  it('increments with +, decrements with - removing item at zero, and clears everything on Limpar tudo', async () => {
    const engine = createFakeCalculatorEngine();
    const cache = createFakeCacheRepository([{ code: 100, quantity: 1 }]);

    const screen = await render(
      <CalculatorScreen engine={engine} cacheRepository={cache} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('stack-item-100')).toBeTruthy();
    });

    // + aumenta para 2
    await fireEvent.press(screen.getByTestId('increment-100'));
    expect(screen.getByTestId('quantity-100').props.children).toBe(2);
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('200');
    expect(cache.saveLastSession).toHaveBeenLastCalledWith([{ code: 100, quantity: 2 }]);

    // Adiciona outro item (50) e depois decrementa até 0 para remover
    await fireEvent.changeText(screen.getByTestId('code-input'), '50');
    await fireEvent.press(screen.getByTestId('add-code-button'));
    expect(screen.getByTestId('stack-item-50')).toBeTruthy();
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('250');

    await fireEvent.press(screen.getByTestId('decrement-50'));
    expect(screen.queryByTestId('stack-item-50')).toBeNull();
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('200');
    expect(cache.saveLastSession).toHaveBeenLastCalledWith([{ code: 100, quantity: 2 }]);

    // Limpar tudo zera pilha, relatórios e chama clearLastSession
    const clearButton = screen.getByTestId('clear-all-button');
    expect(clearButton.props.accessibilityState?.disabled).toBe(false);
    await fireEvent.press(clearButton);

    expect(screen.queryByTestId('stack-item-100')).toBeNull();
    expect(screen.getByTestId('empty-stack-state')).toBeTruthy();
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('0');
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
});
