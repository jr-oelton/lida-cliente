# área do cliente · LIDA estúdio digital

Site estático (GitHub Pages) que mostra pra cada cliente da LIDA o calendário, os conteúdos pra aprovar, as pendências de gravação, o contrato, o financeiro e os relatórios.

- Os dados vêm do Supabase (projeto `lida-portal`), por funções `lida_portal_*` que só respondem pra quem tem um código ativo. Nenhum dado de cliente fica neste repositório.
- Quem alimenta é o painel da Duda (aba "área do cliente" de cada cliente), que gera o código e sincroniza tudo.
- Funciona como app: tem manifest e service worker, e a página ensina a adicionar na tela inicial do iPhone e do Android.
