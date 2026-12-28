/**
 * Contrato congelado de persistência local da última interação no `AsyncStorage` (v1.1 — Issue #12).
 *
 * IMPORTANTE:
 * - Este arquivo é CONGELADO após a Issue #12.
 * - Mantém `CACHE_STORAGE_KEY` e `CACHE_SCHEMA_VERSION = 1` idênticos à v1.0 para garantir
 *   restauração transparente das sessões salvas na v1.0 após upgrade do APK (`versionCode: 1 -> 2`).
 * - Back-end (Issue #13) atualiza a sanitização em `src/storage/` para aceitar códigos inteiros e
 *   decimais positivos com até 2 casas (`0.01..999_999_999.99`), deduplicando por centésimos canônicos.
 * - Front-end (Issue #14) consome `SessionCacheRepository` em `src/ui/` sem alterações de chave.
 */

import type { CodeItem } from './calculator';

/** Chave única versionada no `AsyncStorage` para armazenar apenas a última interação (compatível v1.0 e v1.1). */
export const CACHE_STORAGE_KEY = '@keff_codigo_soma:last_session_v1';

/** Versão atual do envelope JSON persistido localmente. */
export const CACHE_SCHEMA_VERSION = 1 as const;

/** Estrutura serializada no `AsyncStorage`. */
export interface CachedSessionSnapshot {
  readonly version: typeof CACHE_SCHEMA_VERSION;
  readonly items: readonly CodeItem[];
  readonly updatedAtIso: string;
}

/**
 * Repositório assíncrono para leitura, gravação e limpeza do cache da última interação.
 */
export interface SessionCacheRepository {
  /**
   * Carrega e valida a última pilha salva no `AsyncStorage`.
   * - Nunca propaga exceção por JSON malformado, versão desconhecida ou itens inválidos:
   *   em caso de ausência ou corrupção, limpa/ignora com segurança e retorna `[]`.
   * - Compatível com itens inteiros da v1.0 (`{ code: 250, quantity: 2 }`) e decimais de até 2 casas
   *   da v1.1 (`{ code: 12.5, quantity: 1 }`), validando `1 <= Math.round(code * 100) <= 99_999_999_999`
   *   e `Math.abs(code * 100 - Math.round(code * 100)) <= 1e-6` (rejeitando 3+ casas decimais, `<= 0` e fora de faixa).
   * - Deduplica códigos equivalentes em centésimos somando quantidades na primeira ocorrência.
   */
  loadLastSession(): Promise<CodeItem[]>;

  /**
   * Sobrescreve o cache local apenas com o estado da última interação (`items`).
   * - Quando `items` estiver vazio (`items.length === 0`), remove a chave (ou grava snapshot vazio consistente),
   *   garantindo que `loadLastSession()` subsequente retorne `[]`.
   */
  saveLastSession(items: readonly CodeItem[]): Promise<void>;

  /**
   * Remove imediatamente o cache local do `AsyncStorage` (acionado pelo botão "Limpar tudo").
   */
  clearLastSession(): Promise<void>;
}
