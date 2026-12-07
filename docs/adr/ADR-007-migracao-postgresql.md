# ADR-007: Migração de MySQL para PostgreSQL (Prisma 7)

**Status:** Aceito
**Data:** 2026 (commits `fefd10a`, `eb2b0a4`, `32c0632`, `5cbf611`)
**Substitui:** [ADR-001](ADR-001-database-mysql-prisma.md)

---

## Contexto

O projeto começou em MySQL 8 (ADR-001). Com a evolução do schema surgiram
campos que se beneficiam de tipos nativos do PostgreSQL (ex.: `String[]` em
`PedidoItem.ingredientesRemovidos`) e a infraestrutura de produção (VPS com
Coolify) passou a usar PostgreSQL.

## Decisão

- Banco: **PostgreSQL 15+**, `provider = "postgresql"` em `backend/prisma/schema.prisma`.
- ORM: **Prisma 7**, conectando via driver adapter `@prisma/adapter-pg`
  (`backend/src/config/database.ts`). A URL vem de `DATABASE_URL`
  (`postgresql://usuario:senha@host:5432/dine`); a configuração do CLI está em
  `backend/prisma.config.ts`.
- O histórico ativo de migrations está em `prisma/migrations/`.
- Removidos em 2026-12-07 (ficam no histórico do git): as migrations MySQL
  arquivadas (`prisma/migrations-mysql-archive/`), o script de migração de
  dados `prisma/migration-mysql-to-postgres/` (`MYSQL_SOURCE_URL`) e scripts
  de teste que apontavam para MySQL. A produção passou a usar um PostgreSQL
  novo, criado do zero pelas migrations, sem importar os dados do MySQL.

## Consequências

### Positivas
- Arrays e JSON nativos; tipos mais ricos.
- Mesmo banco em dev e produção.

### Negativas / cuidados
- Com Prisma 7 + adapter, o client lê `DATABASE_URL` no momento do import.
  Por isso `database.ts` carrega `dotenv/config` antes de criar o client
  (correção de 2026-12-06 — sem ela o backend local subia sem conexão com o banco).
- Documentação antiga que cita MySQL está desatualizada (arquivada em `docs/archive/`).
