# HeartSoul — Universos de RPG

Um único site com **HeartSoul**, **Shinigamis & Hollows** e **Murim Login**, usando a identidade visual do HeartSoul.

## O que está incluído

- Página inicial com os três universos e atalho para continuar no último RPG visitado.
- Navegação comum em todas as telas, com seletor de universo no celular.
- Biblioteca com busca por assuntos nos três livros, incluindo os catálogos de destinos e materiais do Murim.
- Personalização por círculo cromático e temas prontos, compartilhada entre os universos neste navegador.
- HeartSoul completo: fichas, editor, perfil, mesas, ferramentas do mestre, dados e livro de regras.
- Shinigamis & Hollows: compêndio, catálogos de técnicas, fichas, perfil e painel do mestre, com aparência adaptada.
- Murim Login: destinos, filtros, sorteios, materiais, cultivo e calculadoras, com aparência adaptada.

As fichas continuam usando as regras e os campos de seu respectivo RPG. O Murim original é um compêndio com calculadoras e não possui editor de fichas ou contas; esses recursos não foram inventados nesta integração.

## Abrir e publicar

Extraia o ZIP e publique **todo o conteúdo desta pasta**, mantendo `index.html`, `shared/`, `js/`, `css/`, `assets/`, `shinigamis-hollows/` e `murim/` juntos. O site funciona em hospedagem estática, incluindo GitHub Pages, tanto na raiz quanto em uma subpasta.

Para testar no computador, use um servidor HTTP na pasta extraída:

```sh
python3 -m http.server 8000
```

Abra `http://localhost:8000/`. Abrir o HTML diretamente por `file://` não oferece o mesmo funcionamento de pesquisa, módulos e Firebase.

A entrada comum é `index.html`. O login do HeartSoul passou para `login.html`; as referências internas e redirecionamentos foram atualizados. URLs com identificadores de fichas continuam nas páginas originais de cada sistema.

## Contas, fichas e Firebase

HeartSoul e Shinigamis & Hollows mantêm o projeto Firebase já configurado nos repositórios de origem: `neverheroes-2be0d`. As credenciais de conta são desse mesmo projeto. No novo site, ambos usam a mesma origem e o aplicativo Firebase padrão.

Os perfis, permissões de mestre, fichas e coleções de cada sistema permanecem separados. A integração não transfere nem transforma dados salvos, não promove usuários e não altera regras de combate. O login antigo de outro domínio pode precisar ser feito novamente no domínio onde este pacote for publicado.

Se publicar em um novo domínio, confira esse domínio na lista de domínios autorizados do Firebase Authentication. As regras e índices fornecidos pelo HeartSoul estão incluídos na raiz; o arquivo `shinigamis-hollows/firestore.rules` é o original daquele projeto. Não substitua as regras gerais do projeto compartilhado por esse arquivo isolado.

Os testes usam Firebase simulado; não foram usadas credenciais reais, nem foram feitas gravações em fichas, contas ou mesas online.

## Temas e navegação

Use **Tema**, no canto da tela, para escolher um tema pronto ou ajustar cores. **Salvar** mantém a escolha ao mudar de universo; fechar sem salvar cancela a prévia. Cores que comunicam raridade, tipo de técnica, HP e outros recursos continuam identificando suas categorias.

O cache do portal é identificado também pelo endereço de publicação para não apagar caches de outros sites no mesmo domínio. As páginas usam a rede primeiro e recorrem ao cache quando a rede falha. Login e dados do Firebase exigem conexão. A navegação e leitura offline dependem dos arquivos já carregados e do suporte do navegador.

## Estrutura

| Caminho | Conteúdo |
| --- | --- |
| `index.html` | Página inicial dos três universos |
| `biblioteca.html` | Pesquisa nos livros |
| `login.html` | Acesso do HeartSoul |
| `livro-de-regras.html` | Livro do HeartSoul |
| `shinigamis-hollows/index.html` | Compêndio e fichas de Shinigamis & Hollows |
| `murim/index.html` | Compêndio e calculadoras de Murim Login |
| `shared/` | Navegação, aparência comum e índice de pesquisa |
| `source-versions.json` | Versões dos repositórios usadas como fonte |

Depois de editar os livros, atualize o índice de pesquisa com `python3 scripts/build-library.py`.

Os testes em `tests/` incluem verificações de login, imagens, fichas e integração dos universos. Para executar os testes de navegador, instale as dependências de desenvolvimento `playwright`, `@sparticuz/chromium` e `jsdom` e rode `node tests/portal.browser.cjs`. Essas dependências não são necessárias para publicar o site.

## Fontes

- https://github.com/noxedf/heartsoulv2
- https://github.com/noxedf/shinigamis-hollows
- https://github.com/noxedf/murim

O pacote contém o site preparado para publicação. A publicação em um repositório ou domínio não é realizada pelo arquivo ZIP.
