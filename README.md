# KEFF Código Soma

Aplicativo móvel **100% offline** em **tela única estilo calculadora** para empilhamento rápido de códigos inteiros positivos (`> 0`) com controle de quantidade (`+` / `-`), cálculo em tempo real de **4 relatórios comerciais** com precisão exata em `BigInt` e restauração automática da última interação via `AsyncStorage`.

## Stack Técnica

| Camada / Recurso | Tecnologia | Versão |
|---|---|---|
| Runtime & UI Mobile | React Native + Expo | Expo `~58.1.5`, React `19.3.0`, React Native `0.88.2` |
| Linguagem & Tipagem | TypeScript (`strict` + `noUncheckedIndexedAccess`) | `~6.0.3` |
| Área Segura de Tela | `react-native-safe-area-context` + `expo-status-bar` | `~5.11.1` / `~58.0.6` |
| Persistência Local | `@react-native-async-storage/async-storage` | `2.2.0` |
| Testes Automatizados | Jest + `jest-expo` + `@testing-library/react-native` | Jest `^29.7.0`, `jest-expo ~58.0.18`, RNTL `^14.1.1` |
| CI & Build APK | GitHub Actions (`.github/workflows/ci.yml`) | Node 22 + JDK 17 + Expo Prebuild + `assembleRelease` |

## Regras de Funcionamento e Relatórios

A soma ponderada é calculada com precisão exata em **`BigInt`** (sem erros de ponto flutuante IEEE-754):

`soma = Σ (código × quantidade)`

Os **4 relatórios em tempo real** são:

1. **Soma dos códigos:** número inteiro simples em `pt-BR` (sem `R$`).
2. **Soma dos códigos × 4:** valor em Reais (`R$`).
3. **57% da soma dos códigos × 4:** valor em Reais (`R$`).
4. **50% da soma dos códigos × 4:** valor em Reais (`R$`).

Comportamento da pilha e cache:

- **Empilhamento no topo:** códigos novos entram na primeira posição da lista.
- **Código repetido:** aumenta `+1` na quantidade do item já existente, preservando sua posição na pilha.
- **Remoção automática ao zerar:** ao tocar em `-` quando a quantidade chega a `0`, o item é removido imediatamente.
- **Cache local automático:** a última interação é salva no `AsyncStorage` (com bloqueio de entrada durante `isHydrating` e fila sequencial `writeQueueRef` para evitar condições de corrida).
- **Botão `Limpar tudo`:** zera a pilha, limpa o campo de entrada e remove o cache local.

## Como Rodar Localmente

```bash
# Instalar dependências travadas
npm ci

# Iniciar o servidor de desenvolvimento Expo (abra no Expo Go)
npx expo start
```

Atalhos úteis:

- `npm run android` — abre no emulador/dispositivo Android.
- `npm run ios` — abre no simulador iOS (macOS).

## Como Rodar Validações e Testes

```bash
# Checagem de tipos TypeScript (0 erros)
npm run typecheck

# Testes automatizados (5 suítes, 35 testes)
npm test
```

## Como Baixar o APK Android Assinado

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) gera um APK Android release assinado (`app-release.apk`) em `push` para `main` ou disparo manual (`workflow_dispatch`):

1. Acesse a aba **Actions** do repositório no GitHub.
2. Abra a execução mais recente do workflow de CI (após o job `validate` passar, o job `build-android-apk` é executado).
3. Na seção **Artifacts**, baixe **`keff-codigo-soma-release-apk`** (retenção de 30 dias).

> **Observação:** o APK é assinado com a chave `debug.keystore` padrão do Expo SDK 58 para facilitar a instalação direta (*sideload*) em aparelho pessoal. Para publicação na Google Play Store ou distribuição ampla, configure uma keystore privada dedicada fora do repositório.

## Documentação Relacionada

- [Arquitetura Técnica (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)
- [Changelog (`CHANGELOG.md`)](CHANGELOG.md)
