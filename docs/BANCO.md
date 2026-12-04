# Banco de dados

PostgreSQL com Prisma 7. Os modelos ficam em `prisma/schema.prisma`, e o client gerado em `src/generated/prisma` (não versionado). O código acessa o banco só pelos services (`src/services/`), com o client de `src/db/prisma.js`.

## Mudar o banco

1. Edite `prisma/schema.prisma`: nomes em camelCase no código e snake_case no banco (`@map`/`@@map`).
2. Rode `npm run db:migrate`. Ele gera uma migration nova em `prisma/migrations/` e atualiza o client.
3. Faça commit da migration junto com o código.
4. Atualize os mocks dos testes que passam pelo código alterado.

**Uma migration que já foi aplicada nunca é editada**, nem só os comentários: o Prisma confere o checksum e o deploy falha. Enquanto uma migration ainda não chegou à `main`, dá para juntá-la com outra da mesma branch.

Dados iniciais que fazem parte do site (como o texto das páginas ou os canais de denúncia) entram por `INSERT` na própria migration, para irem junto com a tabela.

## Comandos

| Comando                    | Para quê                                                                    |
| -------------------------- | --------------------------------------------------------------------------- |
| `npm run db:up`            | Sobe o Postgres local no Docker                                             |
| `npm run db:migrate`       | Cria e aplica migrations em desenvolvimento                                 |
| `npm run db:deploy`        | Aplica as migrations existentes (o servidor roda isso ao subir em produção) |
| `npm run db:seed`          | Tipos de serviço e características iniciais (pode repetir)                  |
| `npm run db:seed:exemplos` | Locais fictícios e contas de teste, só em desenvolvimento                   |
| `npx prisma migrate reset` | Apaga tudo e recomeça do zero (só local)                                    |

`db:seed:exemplos` recusa rodar em produção. Com `--sem-contas` ele não cria as contas de teste, cujas senhas estão no repositório, e com `--remover` apaga os locais de exemplo.

## Regras que o código segue

- Locais não são apagados direto: arquivar tira do mapa, e só administração apaga de vez um local arquivado.
- Slugs (`utils/slug.js`) identificam locais, tipos, características e canais nas URLs e não mudam quando o nome muda.
- Edições concorrentes usam transação `Serializable` com conferência de versão (veja `PAINEL.md`).
- Dados pessoais seguem `PRIVACIDADE.md`.

## Testes

Nenhum teste usa banco real: o Prisma é simulado com `test/helpers/mockPrisma.js`. A exceção é `exclusao-postgres.test.js`, que só roda com um banco isolado indicado em variável própria.
