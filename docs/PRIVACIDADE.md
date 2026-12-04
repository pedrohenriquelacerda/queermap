# Privacidade no código

Como o código trata os dados de quem usa o site. Qualquer mudança aqui precisa acompanhar o texto da página de Privacidade, que é editado no painel (Páginas do site → Privacidade).

## Regras

- **E-mail só como hash.** `utils/hash.js` transforma o e-mail com uma chave secreta do servidor antes de gravar. O e-mail em texto só é guardado quando a pessoa marca que quer contato, e só o painel o mostra.
- **Envio sem ligação com quem enviou.** O registro usado para limitar envios por pessoa não tem nada que o ligue ao envio em si.
- **IP fora do banco e do log.** O IP só passa pelo limitador de requisições, em memória, e pela verificação anti-robô (`services/turnstileService.js`).
- **GPS só no navegador.** A posição é usada em `js/mapa.js` e nunca vai ao servidor.
- **Busca de endereço sem rastro.** O texto digitado vai ao Nominatim pelo servidor (`services/geocodificacaoService.js`), por `POST`, sem o IP da pessoa, e não é registrado.
- **Log sem dado pessoal.** Erros registram só o código ou o tipo (`middlewares/errorHandler.js`). O histórico do painel (`services/auditoriaService.js`) nunca guarda o texto dos relatos.
- **Resumo diário sem conteúdo.** `services/rotinasService.js` manda à administração só quantos envios chegaram e o link da caixa de entrada.

## Limpeza automática

`services/limpezaService.js` apaga os dados temporários vencidos (códigos de confirmação e registros do limite de envios). Roda ao iniciar o servidor, periodicamente e com `npm run limpar:dados`. Os prazos ficam em constantes no próprio arquivo e precisam bater com o que diz a página de Privacidade.

## Ao mudar algo

1. Dado novo de quem usa o site? Só se for indispensável, e com o mínimo possível.
2. Atualize o texto da página de Privacidade no painel.
3. Escreva o teste que confere que o dado não aparece na resposta nem no log (veja `test/envios.test.js`, `test/limpeza.test.js` e `test/resumo-diario.test.js`).
