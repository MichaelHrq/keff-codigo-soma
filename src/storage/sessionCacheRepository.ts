import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CACHE_SCHEMA_VERSION,
  CACHE_STORAGE_KEY,
  CALCULATOR_LIMITS,
  type CachedSessionSnapshot,
  type CodeItem,
  type SessionCacheRepository,
} from '../contracts';

export interface KeyValueStorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Sanitiza itens lidos de armazenamento externo (tratado como dado não confiável):
 * - Rejeita itens fora dos limites de `CALCULATOR_LIMITS` ou não inteiros.
 * - Constrói objetos literais limpos `{ code, quantity }` (sem copiar propriedades extras / `__proto__`).
 * - Deduplica códigos repetidos somando quantidades na primeira ocorrência (limitado a `MAX_ITEM_QUANTITY`).
 */
export function sanitizeCachedItems(rawItems: unknown): CodeItem[] {
  if (!Array.isArray(rawItems)) {
    return [];
  }

  const result: CodeItem[] = [];
  const indexByCode = new Map<number, number>();

  for (const entry of rawItems) {
    if (!isPlainRecord(entry)) {
      continue;
    }

    const hasCode = Object.prototype.hasOwnProperty.call(entry, 'code');
    const hasQuantity = Object.prototype.hasOwnProperty.call(entry, 'quantity');
    if (!hasCode || !hasQuantity) {
      continue;
    }

    const code = entry['code'];
    const quantity = entry['quantity'];

    if (
      typeof code !== 'number' ||
      typeof quantity !== 'number' ||
      !Number.isInteger(code) ||
      !Number.isInteger(quantity) ||
      code < CALCULATOR_LIMITS.MIN_CODE_VALUE ||
      code > CALCULATOR_LIMITS.MAX_CODE_VALUE ||
      quantity < 1 ||
      quantity > CALCULATOR_LIMITS.MAX_ITEM_QUANTITY
    ) {
      continue;
    }

    const existingIdx = indexByCode.get(code);
    if (existingIdx !== undefined) {
      const existing = result[existingIdx];
      if (existing !== undefined) {
        result[existingIdx] = {
          code: existing.code,
          quantity: Math.min(existing.quantity + quantity, CALCULATOR_LIMITS.MAX_ITEM_QUANTITY),
        };
      }
      continue;
    }

    if (result.length >= CALCULATOR_LIMITS.MAX_STACK_ITEMS) {
      break;
    }

    indexByCode.set(code, result.length);
    result.push({ code, quantity });
  }

  return result;
}

async function safeRemoveCorruptedKey(storage: KeyValueStorageAdapter): Promise<void> {
  try {
    await storage.removeItem(CACHE_STORAGE_KEY);
  } catch {
    // Falha ao limpar chave corrompida não deve derrubar a abertura do aplicativo.
  }
}

export function createSessionCacheRepository(
  storage: KeyValueStorageAdapter = AsyncStorage
): SessionCacheRepository {
  return {
    async loadLastSession(): Promise<CodeItem[]> {
      let raw: string | null;
      try {
        raw = await storage.getItem(CACHE_STORAGE_KEY);
      } catch {
        return [];
      }

      if (raw === null) {
        return [];
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        await safeRemoveCorruptedKey(storage);
        return [];
      }

      if (!isPlainRecord(parsed)) {
        await safeRemoveCorruptedKey(storage);
        return [];
      }

      const version = parsed['version'];
      const items = parsed['items'];

      if (version !== CACHE_SCHEMA_VERSION || !Array.isArray(items)) {
        await safeRemoveCorruptedKey(storage);
        return [];
      }

      return sanitizeCachedItems(items);
    },

    async saveLastSession(items: readonly CodeItem[]): Promise<void> {
      const sanitized = sanitizeCachedItems(items);
      if (sanitized.length === 0) {
        await storage.removeItem(CACHE_STORAGE_KEY);
        return;
      }

      const snapshot: CachedSessionSnapshot = {
        version: CACHE_SCHEMA_VERSION,
        items: sanitized,
        updatedAtIso: new Date().toISOString(),
      };

      await storage.setItem(CACHE_STORAGE_KEY, JSON.stringify(snapshot));
    },

    async clearLastSession(): Promise<void> {
      await storage.removeItem(CACHE_STORAGE_KEY);
    },
  };
}
