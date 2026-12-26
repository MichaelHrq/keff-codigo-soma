/**
 * Ponto de entrada público da camada de persistência local (`AsyncStorage` — Issue #2).
 */

import type { SessionCacheRepository } from '../contracts';
import { createSessionCacheRepository } from './sessionCacheRepository';

export {
  createSessionCacheRepository,
  sanitizeCachedItems,
  type KeyValueStorageAdapter,
} from './sessionCacheRepository';

export const sessionCacheRepository: SessionCacheRepository = createSessionCacheRepository();
