# Mapa

Como o mapa do site e do painel é montado.

## Mapa base (`js/mapa-base.js`)

- Leaflet com o estilo "liberty" do OpenFreeMap, desenhado pelo MapLibre. O MapLibre só é baixado quando um mapa é aberto.
- Ao carregar o estilo, o código esconde a camada de comércios e pontos turísticos, deixa as ruas brancas com contorno cinza, simplifica os banhados e troca os nomes para português.
- Sem WebGL, ou se o estilo não carregar, o mapa usa as imagens do OpenStreetMap, que mostram comércios.
- Os domínios do mapa precisam estar liberados na CSP (`app.js`).

## Tela inicial (`homeController.js`, `views/home.ejs`, `js/mapa.js`)

- A lista de locais vem pronta do servidor, então a página funciona sem JavaScript. O `mapa.js` filtra a lista e desenha os pinos.
- **Filtros**: busca por texto, tipo de serviço (vários marcados somam) e características (o local precisa ter todas as marcadas). Os filtros vão para a URL (`?tipo=...&car=...`), então o link pode ser compartilhado. Só aparecem características que algum local publicado tem, e tipos sem locais ficam desabilitados.
- **Localização**: sem posição, o mapa mostra todos os locais. Com posição (GPS ou endereço digitado), mostra a pessoa e os locais num raio de 30 km, ou só o mais próximo se não houver nenhum. A lista passa a ir do mais perto ao mais longe, e o título diz de que cidade são.
- **Busca de endereço**: `POST /buscar-endereco` → `services/geocodificacaoService.js` → Nominatim, só dentro do RS. O Nominatim aceita 1 consulta por segundo, e o servidor respeita isso.
- **Celular**: a busca fica fixa no topo, os filtros abrem numa folha e um botão alterna entre Mapa e Lista.

## Pinos e cores dos tipos

- Cada tipo de serviço tem uma cor da ONG, uma cor salva pela equipe ou uma bandeira do orgulho. As opções fixas ficam em `CORES`, em `controllers/painel/classificacaoController.js`.
- Cada chave fixa precisa de uma classe `.marcador--<chave>` em `css/mapa.css`; o teste `test/cores-marcador.test.js` confere.
- As cores salvas pela equipe usam a chave `hex-xxxxxx`, e o CSS delas é gerado em `/css/cores-personalizadas.css`.
- O pino mostra só a cor ou a bandeira; o nome do tipo aparece no popup e na lista.

## Mapa do painel (`js/painel-local.js`)

Ao cadastrar um local, o endereço é buscado no Nominatim e o pino pode ser arrastado. Ao soltar o pino, o endereço é preenchido de novo. As coordenadas precisam estar dentro do RS.
