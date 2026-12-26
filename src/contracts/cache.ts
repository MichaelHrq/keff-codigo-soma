/**
 * Contrato congelado de persistência local da última interação no `AsyncStorage` (Issue #1).
 *
 * IMPORTANTE:
 * - Este arquivo é CONGELADO após a Issue #1.
 * - Back-end (Issue #2) implementa `SessionCacheRepository` em `src/storage/`.
 * - Front-end (Issue #3) consome `SessionCacheRepository` em `src/ui/` para hidratar ao abrir,
 *   persistir a última interação e limpar tudo.
 */

import type { CodeItem } from './calculator';

/** Chave única versionada no `AsyncStorage` para armazenar apenas a última interação. */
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
   * - Deduplica eventuais códigos repetidos e descarta itens fora de `CALCULATOR_LIMITS`.
   */
  loadLastSession(): Promise<CodeItem[]>;

  /**
   * Sobrescreve o cache local apenas com o estado da última interação (`items`).
   * - Quando `items` estiver vazio (`items.length === 0`), pode gravar snapshot vazio ou remover a chave,
   *   garantindo que `loadLastSession()` subsequente retorne `[]`.
   */
  saveLastSession(items: readonly CodeItem[]): Promise<void>;

  /**
   * Remove imediatamente o cache local do `AsyncStorage` (acionado pelo botão "Limpar tudo").
   */
  clearLastSession(): Promise<void>;
}
