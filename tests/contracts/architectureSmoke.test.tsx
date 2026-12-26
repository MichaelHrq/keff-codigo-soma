import React from 'react';
import { render } from '@testing-library/react-native';

import {
  CACHE_SCHEMA_VERSION,
  CACHE_STORAGE_KEY,
  CALCULATOR_LIMITS,
  EMPTY_REPORT_SUMMARY,
} from '../../src/contracts';
import { calculatorEngine } from '../../src/domain';
import { sessionCacheRepository } from '../../src/storage';
import { CalculatorScreen } from '../../src/ui/CalculatorScreen';

describe('Architecture & Contracts Smoke Test (Issue #1)', () => {
  it('exposes frozen calculator and cache contract constants', () => {
    expect(CALCULATOR_LIMITS.MIN_CODE_VALUE).toBe(1);
    expect(CALCULATOR_LIMITS.MAX_CODE_VALUE).toBe(999_999_999);
    expect(CACHE_STORAGE_KEY).toBe('@keff_codigo_soma:last_session_v1');
    expect(CACHE_SCHEMA_VERSION).toBe(1);
    expect(EMPTY_REPORT_SUMMARY).toEqual({
      codesSum: 0,
      quadrupledCents: 0,
      percent57Cents: 0,
      percent50Cents: 0,
      formattedCodesSum: '0',
      formattedQuadrupled: 'R$ 0,00',
      formattedPercent57: 'R$ 0,00',
      formattedPercent50: 'R$ 0,00',
    });
  });

  it('wires default domain, storage and CalculatorScreen entrypoint cleanly', async () => {
    await expect(sessionCacheRepository.loadLastSession()).resolves.toBeDefined();
    expect(calculatorEngine.clearAll()).toEqual([]);

    const screen = await render(<CalculatorScreen />);
    expect(screen.toJSON()).not.toBeNull();
  });
});
