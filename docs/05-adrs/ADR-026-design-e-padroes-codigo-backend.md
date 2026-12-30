# ADR-026: Design e Padrões de Código do Backend (Híbrido Classes/Funções, Zero Decorators e `DomainError`)

- **Status:** Aceito
- **Data:** 2026-12-30

## Contexto
Com a arquitetura em camadas (`domain`, `app`, `infra`, `main`) e o Object Calisthenics já definidos ([ADR-009](./ADR-009-arquitetura-clean-arch-feature-based.md), [ADR-019](./ADR-019-guardiao-arquitetura-e-object-calisthenics-backend.md)), precisamos padronizar o estilo de implementação do backend (`apps/api`) para que tanto humanos quanto agentes de IA escrevam código uniforme, idiomático em TypeScript e livre de overengineering: quando usar classes vs. funções, se adotamos decorators, como propagar erros de domínio, quais design patterns usar e como nomear arquivos.

## Decisão

### 1. Paradigma Híbrido por Camada (Classes no Núcleo + Funções Puras na Borda)
- **Classes no núcleo e implementações de porta:**
  - **Entidades (`List`, `Task`) e Value Objects (`UniqueId`, `UserId`, `Position`, `ListTitle`, `TaskTitle`, `TaskDescription`):** classes com `constructor` `private` + métodos estáticos `create(...)` (valida invariantes e instancia estado inicial) e `reconstitute(...)` (remonta estado da persistência). Expondo comportamento (*Tell, Don't Ask*: `task.complete(now)`, `list.rename(title)`) e um único método `toSnapshot()` (objeto `readonly` simples usado apenas na borda por mappers/repositórios/presenters — sem getters/setters espalhados). Value Objects são imutáveis (`readonly` + `.equals(other)` + `.value`).
  - **Casos de Uso (`app/usecases/`):** classes com um único método público `execute(input): Promise<output>`, recebendo suas portas (`app/interfaces/`) via construtor.
  - **Repositórios (`infra/repositories/` e fakes `__tests__/`):** classes implementando as interfaces das portas (`implements ListRepository`, `implements TaskRepository`).
- **Funções puras e tipos na borda:**
  - **Mappers (`toDomain`, `toRow`, `toDto`), Factories (`makeCreateListUseCase(db)`) e Procedures oRPC (`infra/http/`):** funções puras sem estado (evitando classes artificiais só com métodos estáticos).
  - **DTOs e Portas (`app/dtos/`, `app/interfaces/`):** exclusivamente `type` / `interface` TypeScript (zero código em runtime).

### 2. Zero Decorators
- **Não usar decorators** (`@Injectable`, `@Inject`, `@Entity`, `experimentalDecorators`, `reflect-metadata`). Com Fastify + oRPC + Drizzle + Factories explícitas em `infra/factories/` e `src/main/`, toda a composição fica 100% tipada em tempo de compilação e transparente no curso.

### 3. Tratamento de Erros: Exceções `DomainError` (Sem `Result/Either`)
- Erros de negócio são lançados como **exceções tipadas** herdando de `DomainError` (com `readonly code` estável em `UPPER_SNAKE_CASE`), traduzidas em um único ponto na borda (`infra/http/` / interceptor oRPC) para `ORPCError` com o mesmo `code`.
- Essa escolha casa naturalmente com `async/await`, aciona **rollback automático** dentro de `db.transaction()` no Drizzle e evita que checagens repetitivas de `Result` estourem o limite de 15 linhas por função do Object Calisthenics.

### 4. Design Patterns Adotados vs. Proibidos
- **Adotados (com razão concreta):** **Repository**, **Static Factory Method** (`create` / `reconstitute`), **Simple Factory & Composition Root** (DI manual sem singletons globais — nunca exportar `db` global solto; injetar a partir de `src/main/`), **Port & Adapter** (`ListOwnershipChecker`, `Clock` injetável quando precisar determinismo), **Data Mapper** (funções puras) e **Test Data Builder** (`aList().withTitle(...).build()`, `aTask()...` em `__tests__/`).
- **Fora de propósito (evitar overengineering):** IoC Container, Service Locator, Singleton global de banco/serviços, Active Record, CQRS completo e Mediator.

### 5. Convenções de Parâmetros, Nomenclatura e Imports (`apps/api`)
- **Parâmetro objeto (`props` / `input`):** toda função, método ou construtor com mais de 2 campos recebe um objeto tipado (respeitando `max-params: 3` do Object Calisthenics).
- **Nomenclatura 100% em inglês, `kebab-case` com sufixo de papel:**
  - `*.entity.ts`, `*.vo.ts`, `*.error.ts`
  - `*.dto.ts`, `*.interface.ts`, `*.usecase.ts`
  - `*.repository.ts`, `*.mapper.ts`, `*.factory.ts`, `*.procedures.ts`
  - Testes: `*.spec.ts` (unitários), `*.contract.ts` (contratos de repositório), `*.int-spec.ts` (integração), `*.fake.ts` e `*.builder.ts` (em `__tests__/`).
- **Sem *barrel files* (`index.ts`) internos no backend:** imports apontam diretamente para o arquivo alvo, evitando dependências circulares e mantendo o grafo limpo para `dependency-cruiser` e `tsdown`. *(No frontend `apps/web`, `features/<feature>/index.ts` permanece como API pública intencional.)*

## Consequências

### Positivas
- Alinhamento perfeito entre Clean Architecture, Object Calisthenics, Drizzle (rollback por exceção) e TypeScript estrito.
- Zero "mágica" de framework (sem reflection/decorators), facilitando depuração, refatoração por agentes de IA e clareza no curso.
- Código previsível: qualquer desenvolvedor encontra imediatamente onde vive cada responsabilidade pelo sufixo do arquivo.

### Trade-offs e Pontos de Atenção
- Como erros de domínio usam exceções (não verificadas pelo compilador como `Result<T, E>`), a garantia de que todo erro lançado está mapeado no oRPC e documentado depende do teste automatizado do catálogo de erros ([ADR-021](./ADR-021-contratos-repositorio-catalogo-erros-e-cobertura-seletiva.md)).

## Valor Didático (Curso)
Ensina critério arquitetural maduro: usar OO (classes, encapsulamento, *Tell, Don't Ask*) onde ela protege invariantes e usar programação funcional simples na borda — sem dogmatismo nem patterns decorativos.
