# Teste de carga e de sobrecarga

Mede quantos acessos simultâneos o servidor aguenta, onde ele fica lento e se volta ao normal depois de um pico. Usa o [autocannon](https://github.com/mcollina/autocannon); o código fica em `scripts/teste-carga.js`.

## Como rodar

Com o Postgres no ar (`npm run db:up`) e os dados de exemplo (`npm run db:seed:exemplos`):

```bash
npm run teste:carga        # 20 conexões, 15 s em cada página; reprova se houver falha ou p99 > 1 s
npm run teste:sobrecarga   # rampa 10 → 50 → 100 → 200 → 400 conexões na página inicial e confere a recuperação
```

Opções depois de `--`: `--duracao=15`, `--conexoes=20`, `--porta=3100`, `--p99=1000`, `--url=https://...`.

## Como funciona

O script sobe o próprio servidor numa porta separada com `TESTE_DE_CARGA=true` e espera o `/health` responder. Essa chave só vale fora de produção (`config/env.js`) e faz duas coisas: desliga o limite global de 300 pedidos por IP a cada 15 min (senão o teste mediria o limite, não a capacidade) e liga o cache de views do Express, que em produção já vem ligado.

Só são testadas rotas que não chamam serviços de terceiros. Ficam de fora `/enviar` (Turnstile e e-mail) e `/buscar-endereco` (Nominatim, que pede no máximo 1 consulta por segundo).

Com `--url`, o teste roda contra um servidor já publicado. Lá a chave `TESTE_DE_CARGA` é ignorada de propósito, então depois de 300 pedidos o servidor responde 429: o teste mede o limite por IP, não a capacidade.

## Como interpretar um resultado ruim

- **p99 alto com poucas conexões:** o servidor está lento por conta própria (consulta pesada, render lento).
- **Vazão parada e latência crescendo com as conexões:** a CPU do processo Node chegou ao limite e os pedidos estão na fila. A página inicial é a mais cara porque renderiza a lista de locais no servidor, e o custo cresce com o número de locais publicados.
- **Falhas só nos degraus altos:** o servidor atingiu o limite de conexões ou de memória.
- **`non2xx` com 429:** é o limitador por IP funcionando, não um defeito.
