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

const HUNDREDTHS_TOLERANCE = 1e-6;

/**
 * Sanitiza itens lidos de armazenamento externo (tratado como dado não confiável):
 * - Compatível com inteiros da v1.0 e decimais positivos de até 2 casas da v1.1 (`0.01..999_999_999.99`).
 * - Rejeita itens com 3+ casas decimais, `<= 0`, fora dos limites de `CALCULATOR_LIMITS` ou quantidades inválidas.
 * - Constrói objetos literais limpos `{ code, quantity }` (sem copiar propriedades extras / `__proto__`).
 * - Deduplica códigos equivalentes em centésimos somando quantidades na primeira ocorrência (limitado a `MAX_ITEM_QUANTITY`).
 */
export function sanitizeCachedItems(rawItems: unknown): CodeItem[] {
  if (!Array.isArray(rawItems)) {
    return [];
  }

  const result: CodeItem[] = [];
  const indexByHundredths = new Map<number, number>();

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
      !Number.isFinite(code) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > CALCULATOR_LIMITS.MAX_ITEM_QUANTITY
    ) {
      continue;
    }

    const scaled = code * CALCULATOR_LIMITS.CODE_SCALE;
    const hundredths = Math.round(scaled);

    if (
      Math.abs(scaled - hundredths) > HUNDREDTHS_TOLERANCE ||
      hundredths < CALCULATOR_LIMITS.MIN_CODE_HUNDREDTHS ||
      hundredths > CALCULATOR_LIMITS.MAX_CODE_HUNDREDTHS
    ) {
      continue;
    }

    const normalizedCode = hundredths / CALCULATOR_LIMITS.CODE_SCALE;

    const existingIdx = indexByHundredths.get(hundredths);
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

    indexByHundredths.set(hundredths, result.length);
    result.push({ code: normalizedCode, quantity });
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
