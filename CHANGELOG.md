# Changelog

Todas as mudanças relevantes do projeto `keff-codigo-soma` serão documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [1.0.0] - 2026-12-28

### Adicionado
- **Issue #1 (`chore/1-arquitetura-expo`):**
  - Estrutura inicial Expo SDK 58 + React Native 0.88.2 + TypeScript estrito + Jest (`jest-expo` + RNTL v14).
  - Contratos congelados em `src/contracts/` (`calculator.ts`, `cache.ts`) e especificação arquitetural em `docs/ARCHITECTURE.md`.
- **Issue #2 (`src/domain/`, `src/storage/`):**
  - Implementação do `calculatorEngine` com validação de códigos inteiros positivos, empilhamento no topo, incremento de duplicados na mesma posição, remoção ao zerar e cálculo dos 4 relatórios.
  - Implementação do `sessionCacheRepository` com `AsyncStorage` versionado (`@keff_codigo_soma:last_session_v1`) e sanitização contra corrupção.
- **Issue #3 (`src/ui/`):**
  - Tela única estilo calculadora (`CalculatorScreen`) com visor/input numérico, painel dos 4 relatórios em tempo real, lista rolável de itens com botões `-` / `+` e botão **Limpar tudo**.
- **Issue #4 (`chore/4-integracao-qa`):**
  - Testes de integração em `tests/integration/calculatorIntegration.test.tsx` e validação completa (`typecheck` 0 erros e **35/35 testes** em 5 suítes).
  - Uso de **`BigInt`** em `calculateReports` e formatadores para precisão exata nos limites de `CALCULATOR_LIMITS`.
  - Bloqueio de entrada durante `isHydrating` e fila sequencial **`writeQueueRef`** na UI para evitar condições de corrida no cache.
  - Ajuste de `testTimeout: 30000` em `jest.config.js` e definição de `android.versionCode: 1` em `app.json`.
- **Issue #10 (`ci(android)`):**
  - Job `build-android-apk` no GitHub Actions (`.github/workflows/ci.yml`) gerando o artefato **`keff-codigo-soma-release-apk`** (`app-release.apk` assinado com `apksigner verify`) em `push` para `main` ou `workflow_dispatch`.
- **Issue #5 (`docs/5-v10-docs`):**
  - `README.md` completo, `CHANGELOG.md` no padrão Keep a Changelog e alinhamento final de `docs/ARCHITECTURE.md`.
