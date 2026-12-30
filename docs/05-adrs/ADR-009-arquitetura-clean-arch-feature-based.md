# ADR-009: Arquitetura Clean Architecture e Feature-Based

- **Status:** Aceito
- **Data:** 2026-12-29

> **Nota de evolução:** Detalhado por [ADR-019](./ADR-019-guardiao-arquitetura-e-object-calisthenics-backend.md) (Composition Root em `apps/api/src/main/`, `dependency-cruiser` e Object Calisthenics calibrado) e [ADR-023](./ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md) (Value Objects seletivos e `DrizzleListOwnershipChecker`).

## Contexto
Mesmo sendo um domínio intencionalmente simples (`Usuário → Listas → Tarefas`), o projeto precisa escalar com clareza para manutenção futura (por humanos e agentes de IA) e ensinar arquitetura sustentável no curso didático. Precisamos de uma organização de pastas e fronteiras que isole regras de negócio de detalhes de infraestrutura (Fastify, oRPC, PostgreSQL) sem cair em burocracia excessiva.

## Decisão
Adotar **Clean Architecture** combinada com organização **Feature-Based (vertical slices)** no backend (`apps/api`), seguindo a estrutura base:

```text
features/<feature>/
├── domain/
│   ├── entities/          # Entidades e invariantes puras de domínio
│   ├── value-objects/     # Value Objects seletivos (quando houver regra de validação)
│   └── errors/            # Erros de domínio (sem códigos HTTP)
├── app/
│   ├── dtos/              # DTOs de entrada e saída dos casos de uso
│   ├── interfaces/        # Portas (ex.: repositórios e serviços externos)
│   └── usecases/          # Casos de uso da feature
└── infra/
    ├── repositories/      # Implementações concretas (PostgreSQL) e mappers de persistência
    ├── http/              # Adaptador de entrega (procedures oRPC, presenters/mappers de erro)
    └── factories/         # Composição explícita (DI manual via factories)
```

*(A ligação global da aplicação — Fastify, plugins, router raiz oRPC e `seed.ts` — vive no **Composition Root `apps/api/src/main/`**, fora de `shared/` e `features/`, mantendo `shared/` 100% agnóstico de features.)*

### Decisões Complementares de Design

1. **DTOs (`app/dtos/`):** ficam na camada de aplicação (`app/`), definindo a entrada e saída pura de cada `UseCase`. Os contratos de rede ficam em `packages/contracts` (oRPC), e `infra/http/` faz a ponte entre contrato de rede e DTO do caso de uso.
2. **Camada de Apresentação (`presentation`):** no backend, **não criamos uma 4ª pasta separada `presentation/`**; a camada `infra/http/` atua como adaptador de entrega/apresentação (procedures oRPC + `presenters` quando houver formatação de saída e tradução de erros de domínio para erros oRPC).
3. **Injeção de Dependência:** composição explícita via funções *factory* em `infra/factories/` (sem frameworks IoC com decorators ou reflection).
4. **Fronteira Feature-Based no Frontend (`apps/web`):** o frontend adota organização **feature-based estrita** (`features/<feature>/(components/, hooks/, index.ts)` + `routes/` finos do TanStack Start + `shared/`), sem replicar camadas `domain/app/infra` de backend no React. Features não importam detalhes internos umas das outras (a composição acontece em `routes/` via `index.ts` público), e `shared/` nunca importa de `features/` ou `routes/`.
5. **Regra de Dependência estrita no backend:**
   - `domain/` não importa nada de `app/`, `infra/`, Fastify, oRPC ou banco.
   - `app/` importa apenas `domain/` e seus próprios `dtos/` e `interfaces/`.
   - `infra/` implementa `app/interfaces/` e conecta `domain/` + `app/` ao Fastify, oRPC e PostgreSQL.

## Consequências

### Positivas
- Regras de negócio e casos de uso (`domain/` e `app/usecases/`) podem ser testados em milissegundos com `vp test`, usando repositórios *in-memory*, sem subir banco ou servidor HTTP.
- Cada funcionalidade (`lists`, `tasks`, `auth`) fica coesa no mesmo diretório, facilitando a navegação para humanos, alunos e agentes de IA.
- Evita overengineering (sem pasta `presentation/` redundante no backend nem containers IoC mágicos), preservando a clareza didática.

### Trade-offs e Pontos de Atenção
- Em CRUDs muito simples, haverá um pequeno custo inicial de separar `Entity`, `UseCase`, `DTO`, `Repository` e `Procedure oRPC`. Esse custo é intencional pelo valor de manutenção e ensino no curso.
- Deve-se evitar vazamento de tipos de ORM ou erros HTTP para dentro de `domain/` e `app/`.

## Valor Didático (Curso)
Ensina na prática como unir **Clean Architecture** (Regra de Dependência, inversão de controle, casos de uso testáveis) com **organização por features** sem cair em arquiteturas engessadas ou excessivamente abstratas.
