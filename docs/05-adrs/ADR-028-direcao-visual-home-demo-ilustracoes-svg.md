# ADR-028: Direção Visual (CSS Awards), Home com Demo Interativa (`localStorage`), 15 Ilustrações 2D SVG e Transições

- **Status:** Aceito
- **Data:** 2026-12-30

## Contexto
Queremos que a aplicação fuja completamente do visual genérico de "app feito por IA" (estética cinza/gradiente padrão ou imagens fotorrealistas artificiais) e entregue uma experiência memorável, vibrante e fluida inspirada em sites premiados (*CSS Design Awards / Awwwards*), permitindo ainda que qualquer visitante experimente todas as funcionalidades do app diretamente na página inicial antes mesmo de criar conta.

## Decisão

### 1. Página Home Pública (`/`) em 3 Seções
1. **Header + Hero:**
   - **Header:** logo autoral do produto + botão **"Entrar"** (nunca "Login"). Ao clicar em **"Entrar"**, navega para `/lists`; se o usuário já estiver autenticado, entra direto em suas listas; caso contrário, o guard `beforeLoad` redireciona para `/sign-in`.
   - **Hero:** apresentação e descrição clara do produto, combinando paleta vibrante, tipografia expressiva open source, ilustrações 2D SVG e animações intencionais.
2. **Demonstração Interativa Completa (Mini-App na Home):**
   - Logo abaixo do Hero, renderizada em uma moldura de largura reduzida (*app window* interativa), contendo **todas as funcionalidades e navegações internas do app** (criar, editar, reordenar e excluir listas com escolha das 15 ilustrações SVG, transição expansiva ao abrir a lista, criar, editar, concluir, filtrar, reordenar e excluir tarefas).
   - **Persistência exclusiva no `localStorage`:** dados salvos apenas no navegador do visitante, sem exigir conta nem gravar no PostgreSQL, com **TTL de 7 dias** (após expirar, reinicia para o estado inicial de demonstração) e **limites de uso** (até **5 listas** e **20 tarefas por lista**, convidando a criar conta gratuita para uso completo sem expiração).
   - **Zero duplicação de UI:** `features/lists` e `features/tasks` consomem um contrato abstrato `WorkspaceDataSource` em `shared/` — no app autenticado (`/lists`), o provider usa `oRPC + TanStack Query`; na demo da Home (`/`), `features/demo` fornece o provider apoiado em `localStorage` com TTL/limites e navegação interna contida no mini-app.
3. **Footer:** rodapé coerente com a identidade colorida, ilustrada e editorial do produto.

### 2. Rotas Atualizadas e Autenticação com Tabs (`/sign-in`)
- **`/`:** Página Home pública (Header + Hero + Mini-App Demo + Footer).
- **`/lists`:** Página principal do app autenticado (visão de listas do usuário).
- **`/lists/$listId`:** Página da lista aberta com suas tarefas.
- **`/sign-in`** (e `/sign-up` abrindo a mesma tela diretamente na aba de cadastro): página de autenticação com **componente `Tabs` (shadcn/Base UI)** alternando entre **Entrar** e **Criar conta**, também enriquecida com cores, ilustrações 2D SVG e animações (mantendo OAuth Google/GitHub e tradução de `?error=account_not_linked`).

### 3. Direção de Arte "CSS Awards" — Zero Estética de IA
- **Visual vibrante e autoral:** uso generoso e harmonioso de cores (garantindo contraste AA em texto/ícones), tipografia open source expressiva (ex.: Fontsource) e animações ricas com **Motion (`motion.dev` core MIT)** nas telas Home, Autenticação e App (respeitando `<MotionConfig reducedMotion="user">`).
- **Proibição de imagens com "cara de IA" ou realismo:** zero fotos de banco de imagem ou PNGs/WebPs gerados por IA. Toda ilustração do sistema é **SVG 2D autoral, colorido e estilizado (não realista)**, versionado no código-fonte.

### 4. 15 Ilustrações 2D SVG por Lista + Hover + Transição em Tela Cheia
- Toda `List` possui obrigatoriamente o campo **`illustration`** (`ListIllustration`: enum fechado com **15 opções estáveis** — `sunburst`, `botanical`, `wave`, `mountain`, `rocket`, `books`, `coffee`, `music`, `palette`, `compass`, `lightning`, `garden`, `city`, `paper-plane`, `stars`), validado no domínio (`InvalidListIllustrationError` / `INVALID_LIST_ILLUSTRATION`) e persistido na coluna `lists.illustration`.
- **Modularização dentro de `≤ 150` linhas:** cada uma das 15 ilustrações vive em seu próprio arquivo React/SVG curto em `apps/web/src/shared/illustrations/<name>.tsx` (respeitando estritamente o limite de `150` linhas/arquivo e `80` linhas/função do `vp lint`), registradas em `shared/illustrations/registry.ts`.
- **Microinteração no Hover:** os elementos internos do SVG (`<motion.g>`, `<motion.path>`, etc.) animam quando o card da lista recebe `hover`.
- **Transição Expansiva ao Abrir a Lista:** ao clicar em um card de lista (em `/lists` ou no mini-app da Home), a ilustração SVG associada **expande cobrindo toda a tela** (ou todo o viewport do mini-app na Home) em uma transição fluida via Motion, revelando em seguida a página `/lists/$listId` (com adaptação suave para `prefers-reduced-motion`).

### 5. Tarefas Sem Cor/Imagem de Card, Mas Altamente Escaneáveis por Propriedade
- Tarefas (`Task`) **não** possuem imagem nem cor de fundo própria por card — mantendo protagonismo visual nas listas e leitura limpa.
- Cada propriedade da tarefa possui um **indicador visual colorido distinto e semântico** (pills/badges com contraste AA e ícones/labels acessíveis para daltonismo):
  - **Status** (`pending` vs. `completed`)
  - **Prioridade** (`low`, `medium`, `high` — cada nível com cor dedicada)
  - **Data de vencimento (`dueDate`)** (vencida, vence hoje, futura — cada estado com cor clara)
  - **Descrição/Notas** (indicador discreto quando a tarefa contém descrição detalhada)

## Consequências

### Positivas
- Produto com forte personalidade visual, nível de portfólio *CSS Awards*, sem cara genérica de IA.
- Visitantes experimentam 100% do produto sem atrito na Home antes de criar conta, sem sobrecarregar o banco nem criar usuários anônimos no PostgreSQL.
- Reutilização dos mesmos componentes via `WorkspaceDataSource` evita divergência entre a Demo e o app real e ensina Inversão de Dependência no frontend.
- SVGs 2D autorais são ultra leves, nítidos em qualquer tela, 100% open source e perfeitos para animar elemento por elemento com Motion.

### Trade-offs e Pontos de Atenção
- Criar 15 ilustrações SVG 2D autorais animadas exige cuidado artesanal na Etapa 4 (garantindo que cada arquivo respeite `≤ 150` linhas e `≤ 80` linhas/função no `vp lint`).
- A transição de tela cheia da ilustração ao navegar `/lists` → `/lists/$listId` deve ser rápida (~350–500 ms) e interrompível/respeitosa a `prefers-reduced-motion` para encantar sem parecer lenta no uso diário.
- A persistência da demo em `localStorage` deve validar o JSON lido com **Zod v4** (fazendo fallback seguro para o estado inicial caso o dado esteja corrompido ou expirado).

## Valor Didático (Curso)
Ensina design engineering de alto nível: abstração de fonte de dados no frontend (*oRPC* vs. *localStorage* com TTL), animações vetoriais SVG com Motion, transições cinematográficas de página (*cover transition*), acessibilidade visual e escaneabilidade de informação.
