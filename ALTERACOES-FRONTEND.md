# BookShelf — primeira etapa da reformulação visual

Esta etapa aplica uma identidade visual compartilhada inspirada na referência enviada: fundo creme, superfícies brancas, roxo profundo como destaque, bordas suaves, cartões discretos e adaptação para telas menores.

## O que foi atualizado
- Nova folha global `frontend/css/app-theme.css`, aplicada ao login, cadastro, biblioteca, perfil, adicionar livro e editar livro.
- Dashboard da biblioteca reorganizado com destaque para a leitura em andamento e três cartões principais (livros, páginas lidas e avaliação média).
- Busca no topo sincronizada com a busca da biblioteca.
- Clique em um livro abre uma janela de visualização; o botão **Editar livro** leva à página de edição separadamente.
- Componentes responsivos para a janela de detalhes e o destaque de leitura.

## Importante
Esta etapa é uma atualização de frontend. Sequência diária, metas persistentes, preços da coleção, favoritos, lista de desejos e calendário ainda precisam de implementação no backend/banco e serão adicionados nas próximas etapas. A interface não inventa contagens para essas funções.

## Publicação
Revise localmente antes de publicar. Se estiver tudo correto, envie as alterações ao GitHub e aguarde o deploy automático da Vercel. Nenhuma migration ou alteração no banco de produção foi feita nesta etapa.

## Ajustes adicionais — pesquisa, tema e interface
- Corrigido o contraste do modo escuro em cartões, textos, formulários, filtros, menus e modais.
- A busca global do topo consulta o catálogo Open Library por meio da API e apresenta avaliações/resenhas comunitárias quando existirem no BookShelf.
- O dashboard não exibe mais a grade da biblioteca pessoal; ela fica restrita à aba Minha Biblioteca.
- Ícones da navegação atualizados para Lucide.
- Caixas nativas de preço, exclusão e feedback substituídas por modais/toasts estilizados.
- Criado endpoint público somente de leitura para agregar avaliações por título e autor: GET /api/reviews/catalog.
