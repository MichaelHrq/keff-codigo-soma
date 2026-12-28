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

  const isHydratingRef = useRef<boolean>(isHydrating);
  isHydratingRef.current = isHydrating;

  const isMountedRef = useRef<boolean>(true);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    isHydratingRef.current = true;
    setIsHydrating(true);

    cacheRepository
      .loadLastSession()
      .then((restored) => {
        if (cancelled || !isMountedRef.current) {
          return;
        }
        itemsRef.current = restored;
        setItems(restored);
        setCacheError(null);
      })
      .catch(() => {
        if (!cancelled && isMountedRef.current) {
          setCacheError('Não foi possível restaurar a última sessão salva.');
        }
      })
      .finally(() => {
        if (!cancelled && isMountedRef.current) {
          isHydratingRef.current = false;
          setIsHydrating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cacheRepository]);

  const enqueueWrite = useCallback(
    (operation: () => Promise<void>, errorText: string) => {
      const nextPromise = writeQueueRef.current
        .catch(() => undefined)
        .then(operation)
        .then(() => {
          if (isMountedRef.current) {
            setCacheError(null);
          }
        })
        .catch(() => {
          if (isMountedRef.current) {
            setCacheError(errorText);
          }
        });
      writeQueueRef.current = nextPromise;
    },
    []
  );

  const persistSession = useCallback(
    (nextItems: readonly CodeItem[]) => {
      enqueueWrite(
        () => cacheRepository.saveLastSession(nextItems),
        'Não foi possível salvar a sessão no dispositivo.'
      );
    },
    [cacheRepository, enqueueWrite]
  );

  const handleInputChange = useCallback((rawText: string) => {
    if (isHydratingRef.current) {
      return;
    }
    setInputValue(sanitizeNumericCodeInput(rawText));
    setErrorMessage(null);
  }, []);

  const submitCode = useCallback(() => {
    if (isHydratingRef.current) {
      return;
    }
    const parsed = engine.parsePositiveCode(inputValue);
    if (!parsed.ok) {
      setErrorMessage(parsed.message);
      return;
    }

    const nextItems = engine.addOrIncrementCode(itemsRef.current, parsed.code);
    itemsRef.current = nextItems;
    setItems(nextItems);
    setInputValue('');
    setErrorMessage(null);
    persistSession(nextItems);
  }, [engine, inputValue, persistSession]);

  const incrementCode = useCallback(
    (code: number) => {
      if (isHydratingRef.current) {
        return;
      }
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
      if (isHydratingRef.current) {
        return;
      }
      const nextItems = engine.decrementQuantity(itemsRef.current, code);
      itemsRef.current = nextItems;
      setItems(nextItems);
      setErrorMessage(null);
      persistSession(nextItems);
    },
    [engine, persistSession]
  );

  const clearAll = useCallback(() => {
    if (isHydratingRef.current) {
      return;
    }
    const cleared = engine.clearAll();
    itemsRef.current = cleared;
    setItems(cleared);
    setInputValue('');
    setErrorMessage(null);

    enqueueWrite(
      () => cacheRepository.clearLastSession(),
      'Não foi possível limpar o cache local.'
    );
  }, [cacheRepository, enqueueWrite, engine]);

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
