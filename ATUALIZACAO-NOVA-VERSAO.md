# BookShelf — atualização da nova versão

## O que mudou

- Identidade visual unificada creme/branco/roxo em todas as telas existentes.
- Navegação do aplicativo com Dashboard, Biblioteca, Estatísticas, Metas, Valor da Coleção, Desejos e Favoritos.
- Dashboard com cartões de livros, páginas lidas e avaliação média.
- Registro de leitura por dia, com páginas e livro opcional.
- Sequência atual e maior sequência de leitura.
- Metas anuais de livros, diárias de páginas e mensais de páginas.
- Calendário resumido das atividades recentes.
- Preço opcional por livro e resumo financeiro da coleção.
- Favoritos e lista de desejos.
- Modal de detalhes com ações separadas para editar e excluir.
- Sugestão de gênero via assuntos Open Library, com fallback editável "Literatura geral".
- Cliente da API seleciona endpoint local automaticamente quando o frontend está em localhost.

## Dados e compatibilidade

A migration nova é aditiva: não remove nem altera os registros de usuários, livros e avaliações existentes. Os campos novos de livros começam com valores neutros (`Price = null`, favoritos/lista de desejos = false). Atividades e metas começam vazias e passam a ser registradas a partir da ativação das funções.

## Antes de publicar

1. Faça backup do banco PostgreSQL do Render.
2. Revise o código e faça push para o GitHub.
3. Aguarde o deploy da API no Render. O `Program.cs` aplica migrations pendentes na inicialização.
4. Confira nos logs a aplicação de `20261216000000_AddReadingTrackerAndCollection`.
5. Aguarde o deploy da Vercel e teste com sua conta antiga.

## Limitações transparentes

- Os preços são informados manualmente; Open Library não fornece preços confiáveis por edição.
- Sequência e calendário contam os registros feitos pelo botão "Registrar leitura"; o histórico anterior não é reconstruído retroativamente.
- A contagem de páginas registradas começa quando a função de atividade é usada.
