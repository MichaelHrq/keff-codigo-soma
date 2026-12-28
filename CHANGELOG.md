# Changelog

Todas as mudanças relevantes do projeto `keff-codigo-soma` serão documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [1.2.0] - 2026-12-28

### Alterado
- **Cálculo de À Vista (Issues #19, #20 e #21):**
  - Percentual do relatório **À Vista** atualizado de `57%` para **`43%` do Total** em `BigInt` com arredondamento *half-up* (preservando os nomes internos do contrato `percent57Cents` / `formattedPercent57` / `testID="report-percent-57"` por retrocompatibilidade).
- **Exibição fixa de 2 casas decimais (Issues #19 e #20):**
  - Tanto a somatória **Códigos** (`0,00`, `12,00`, `12,50`) quanto cada item e subtotal da pilha (`12,50 × 2 = 25,00`) passam a exibir sempre **2 casas decimais** em `pt-BR`, mantendo livre a digitação de inteiros ou decimais com `.` ou `,` até 2 casas e preservando compatibilidade com caches v1.0/v1.1.
- **Versão e testes (Issues #19 e #21):**
  - Bump de versão para `1.2.0` (`android.versionCode: 3`).
  - Suíte de testes ampliada e validada com **53/53 testes passando** em `--no-cache`.
- **Documentação (Issue #22):**
  - Atualizados `README.md`, `CHANGELOG.md` e `docs/ARCHITECTURE.md` para a v1.2.0.

## [1.1.0] - 2026-12-28

### Adicionado
- **Suporte a códigos decimais (Issues #12, #13 e #14):**
  - Aceita códigos positivos com `.` ou `,` e até 2 casas decimais (`0,01` até `999.999.999,99`, teclado `decimal-pad`).
  - Deduplicação por centésimos na pilha (`12.5` e `12,50` são tratados como o mesmo item, somando `+1` na mesma posição).
  - Cálculo exato em `BigInt` com arredondamento *half-up* no relatório **À Vista**, preservando compatibilidade com o cache `AsyncStorage` da v1.0 (`@keff_codigo_soma:last_session_v1`, schema v1).
- **Novo ícone adaptativo (Issue #12):**
  - Ícone oficial configurado em `assets/` e `app.json` (`#171C53`, `foreground` + `monochrome`), com `version: "1.1.0"` e `android.versionCode: 2`.
- **Testes automatizados (Issue #15):**
  - Suíte ampliada cobrindo códigos decimais, arredondamento *half-up*, novos rótulos e compatibilidade com cache v1.0 (**49/49 testes** passando em `--no-cache`).

### Alterado
- **Renomeação dos 4 relatórios (Issues #12 e #14):**
  - *Soma dos códigos* → **Códigos**
  - *Soma dos códigos × 4* → **Total**
  - *57% da soma dos códigos × 4* → **À Vista**
  - *50% da soma dos códigos × 4* → **Cartão Crédito**
- **Documentação (Issue #16):**
  - Atualizados `README.md`, `CHANGELOG.md` e `docs/ARCHITECTURE.md` (incluindo correção do vetor 10 na seção 4.4).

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
