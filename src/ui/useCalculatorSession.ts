import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  CALCULATOR_LIMITS,
  type CalculatorEngine,
  type CodeItem,
  type ReportSummary,
  type SessionCacheRepository,
} from '../contracts';

const MAX_CODE_DIGITS = String(CALCULATOR_LIMITS.MAX_CODE_VALUE).length;

export interface UseCalculatorSessionParams {
  readonly engine: CalculatorEngine;
  readonly cacheRepository: SessionCacheRepository;
}

export interface UseCalculatorSessionResult {
  readonly items: readonly CodeItem[];
  readonly summary: ReportSummary;
  readonly totalUnits: number;
  readonly isEmpty: boolean;
  readonly inputValue: string;
  readonly errorMessage: string | null;
  readonly cacheError: string | null;
  readonly isHydrating: boolean;
  readonly handleInputChange: (rawText: string) => void;
  readonly submitCode: () => void;
  readonly incrementCode: (code: number) => void;
  readonly decrementCode: (code: number) => void;
  readonly clearAll: () => void;
}

/** Filtra entrada mantendo apenas dígitos ASCII 0-9 até o limite máximo de dígitos do contrato. */
export function sanitizeNumericCodeInput(rawText: string): string {
  return rawText.replace(/[^0-9]/g, '').slice(0, MAX_CODE_DIGITS);
}

export function useCalculatorSession({
  engine,
  cacheRepository,
}: UseCalculatorSessionParams): UseCalculatorSessionResult {
  const [items, setItems] = useState<CodeItem[]>([]);
  const [inputValue, setInputValue] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cacheError, setCacheError] = useState<string | null>(null);
  const [isHydrating, setIsHydrating] = useState<boolean>(true);

  const itemsRef = useRef<CodeItem[]>(items);
  itemsRef.current = items;

  const hasUserMutatedRef = useRef<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    hasUserMutatedRef.current = false;
    setIsHydrating(true);

    cacheRepository
      .loadLastSession()
      .then((restored) => {
        if (cancelled) {
          return;
        }
        if (!hasUserMutatedRef.current) {
          itemsRef.current = restored;
          setItems(restored);
        }
        setCacheError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setCacheError('Não foi possível restaurar a última sessão salva.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsHydrating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cacheRepository]);

  const persistSession = useCallback(
    (nextItems: readonly CodeItem[]) => {
      cacheRepository
        .saveLastSession(nextItems)
        .then(() => {
          setCacheError(null);
        })
        .catch(() => {
          setCacheError('Não foi possível salvar a sessão no dispositivo.');
        });
    },
    [cacheRepository]
  );

  const handleInputChange = useCallback((rawText: string) => {
    setInputValue(sanitizeNumericCodeInput(rawText));
    setErrorMessage(null);
  }, []);

  const submitCode = useCallback(() => {
    const parsed = engine.parsePositiveCode(inputValue);
    if (!parsed.ok) {
      setErrorMessage(parsed.message);
      return;
    }

    hasUserMutatedRef.current = true;
    const nextItems = engine.addOrIncrementCode(itemsRef.current, parsed.code);
    itemsRef.current = nextItems;
    setItems(nextItems);
    setInputValue('');
    setErrorMessage(null);
    persistSession(nextItems);
  }, [engine, inputValue, persistSession]);

  const incrementCode = useCallback(
    (code: number) => {
      hasUserMutatedRef.current = true;
      const nextItems = engine.incrementQuantity(itemsRef.current, code);
      itemsRef.current = nextItems;
      setItems(nextItems);
      setErrorMessage(null);
      persistSession(nextItems);
    },
    [engine, persistSession]
  );

  const decrementCode = useCallback(
    (code: number) => {
      hasUserMutatedRef.current = true;
      const nextItems = engine.decrementQuantity(itemsRef.current, code);
      itemsRef.current = nextItems;
      setItems(nextItems);
      setErrorMessage(null);
      persistSession(nextItems);
    },
    [engine, persistSession]
  );

  const clearAll = useCallback(() => {
    hasUserMutatedRef.current = true;
    const cleared = engine.clearAll();
    itemsRef.current = cleared;
    setItems(cleared);
    setInputValue('');
    setErrorMessage(null);

    cacheRepository
      .clearLastSession()
      .then(() => {
        setCacheError(null);
      })
      .catch(() => {
        setCacheError('Não foi possível limpar o cache local.');
      });
  }, [cacheRepository, engine]);

  const summary = useMemo(() => engine.calculateReports(items), [engine, items]);

  const totalUnits = useMemo(
    () => items.reduce((acc, item) => acc + item.quantity, 0),
    [items]
  );

  return {
    items,
    summary,
    totalUnits,
    isEmpty: items.length === 0,
    inputValue,
    errorMessage,
    cacheError,
    isHydrating,
    handleInputChange,
    submitCode,
    incrementCode,
    decrementCode,
    clearAll,
  };
}
