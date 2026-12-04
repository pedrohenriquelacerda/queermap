// Verificações do pre-commit nos arquivos do commit.
export default {
  // Formata e já inclui a correção no commit.
  '*': 'prettier --write --ignore-unknown',
  '*.js': 'eslint --max-warnings 0',
  'prisma/schema.prisma': () => 'prisma validate',
};
