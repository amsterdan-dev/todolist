# 01 — Visão e Escopo

## 1. Visão Geral

O projeto é uma aplicação web **fullstack de Todo List** desenvolvida com **TypeScript end-to-end**. O domínio é propositalmente simples — usuários criam listas e adicionam tarefas dentro dessas listas — para permitir foco total em **boas práticas de engenharia**, **reprodutibilidade de ambiente**, **qualidade de código** e **clareza arquitetural**.

---

## 2. Objetivos do Projeto

### Objetivo 1 — Aplicação Real em Produção
Construir um sistema funcional, testado, seguro e publicado em produção (na Railway), com arquitetura limpa e sustentável para manutenção futura por desenvolvedores humanos e agentes de IA.

### Objetivo 2 — Base de um Curso Didático
Transformar todo o ciclo de vida do projeto — do planejamento à publicação em produção — em um curso prático voltado a **desenvolvedores de nível Pleno → Sênior** (ou juniores avançados com base prévia em TypeScript e desenvolvimento web), organizado em ciclos progressivos (*Vertical Slice First*), mostrando:
- Como tomar e registrar decisões técnicas de forma consciente.
- Como estruturar um monorepo moderno com TypeScript de ponta a ponta.
- Como garantir ambientes 100% reproduzíveis com Docker (sem "na minha máquina funciona").
- Como construir frontend, backend, autenticação, persistência, testes e deploy como um sistema coeso.

---

## 3. Princípios Norteadores

1. **Simplicidade intencional:** resolver bem o problema central sem adicionar complexidade acidental.
2. **TypeScript end-to-end:** tipagem compartilhada e consistente do banco de dados à interface.
3. **Docker-first absoluto:** zero dependências de runtime ou toolchain na máquina do desenvolvedor; apenas Docker (ou runtime OCI open source compatível), Git e ferramentas básicas do sistema operacional.
4. **Qualidade unificada:** testes, lint e formatação padronizados em todo o monorepo com **Vite+**.
5. **Open-Source-First (com fallback gratuito):** usar apenas bibliotecas e apps open source (proibindo add-ons pagos como Motion+ ou Scalar Cloud/Enterprise); quando não houver uma boa opção open source prática, adotar apenas alternativas gratuitas ou documentar perfil gratuito para alunos ([ADR-025](./05-adrs/ADR-025-politica-open-source-first.md)).
6. **Documentação viva:** cada detalhe técnico e cada decisão ficam registrados no repositório.

---

## 4. Escopo Funcional Inicial (Alto Nível)

O núcleo funcional definido até o momento compreende três capacidades principais:

1. **Home Pública e Demonstração Interativa (`/`)**
   - Página inicial em 3 seções: Header (logo + botão **"Entrar"** direcionando para `/lists` → redireciona para `/sign-in` se não logado) + Hero colorido/animado, **Demo interativa completa em largura reduzida** (todas as funcionalidades do app persistidas localmente no `localStorage` com expiração de 7 dias e limites de armazenamento) e Footer ([ADR-028](./05-adrs/ADR-028-direcao-visual-home-demo-ilustracoes-svg.md)).
2. **Usuários e Autenticação (`/sign-in` e `/sign-up`)**
   - Cadastro, login e gerenciamento de sessão com Better Auth via **e-mail e senha** e **login social (Google e GitHub)**, apresentados em página colorida e animada com **Tabs alternando entre Entrar e Criar conta**.
   - Verificação de e-mail e recuperação de senha por e-mail ficam fora da v1 (sem dependência de servidor SMTP/envio de e-mails).
   - Isolamento de dados: cada usuário acessa e gerencia apenas suas próprias listas e tarefas.
3. **Gestão de Listas (`/lists`)**
   - Criar, visualizar (com contagem de tarefas e **15 ilustrações 2D SVG coloridas autorais** animadas no hover), abrir com **transição expansiva em tela cheia**, editar (título, cor e ilustração), reordenar por drag-and-drop e excluir listas pertencentes ao usuário autenticado.
4. **Gestão de Tarefas (`/lists/$listId`)**
   - Criar, visualizar (sem cor/imagem de card, mas com **cores semânticas distintas por propriedade** para escaneabilidade imediata e filtros de status/prioridade), editar (título, descrição, prioridade e vencimento), concluir/reabrir, reordenar por drag-and-drop dentro da lista e excluir tarefas.

> **Nota:** Detalhes completos das entidades, invariantes e casos de uso estão em [02 — Domínio e Dados](./02-dominio-e-dados.md).

---

## 5. Requisitos Não-Funcionais Já Definidos

| Categoria | Requisito |
| --- | --- |
| **Portabilidade de ambiente** | Rodar integralmente no Docker em desenvolvimento e em produção, sem exigir Node, pnpm ou outras ferramentas de linguagem instaladas no host. |
| **Manutenibilidade** | Código modular em monorepo (Turborepo + pnpm), tipado com TypeScript e acompanhado de documentação detalhada e ADRs. |
| **Qualidade automatizada** | Testes, lint e formatação executados via ferramentas do Vite+ em todos os pacotes do projeto. |
| **Experiência de interface** | Visual colorido, vivo e autoral inspirado em *CSS Awards* (zero estética de IA, sem imagens fotorrealistas), 15 ilustrações 2D SVG autorais animadas com Motion, transição expansiva ao abrir listas, shadcn/ui (Base UI) acessível e runtime leve com TanStack Redact. |
| **Deploy** | Publicação completa (aplicação + PostgreSQL) hospedada na Railway. |

---

## 6. Fora de Escopo (Por Enquanto)

Para preservar a simplicidade inicial, recursos avançados ficam explicitamente fora do escopo desta primeira definição (podendo ser avaliados futuramente como módulos extras do curso):

- Colaboração em tempo real / compartilhamento de listas entre múltiplos usuários.
- Notificações por e-mail/push, lembretes recorrentes ou integrações externas.
- Aplicativo mobile nativo ou modo offline completo (local-first/sync).
- Painel administrativo complexo ou multi-tenancy organizacional.
