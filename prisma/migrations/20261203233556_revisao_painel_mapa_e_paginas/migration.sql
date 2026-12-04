-- CreateEnum
CREATE TYPE "GrupoCanal" AS ENUM ('DENUNCIA', 'APOIO_EMOCIONAL');

-- AlterTable
ALTER TABLE "canal_denuncia" ADD COLUMN "grupo" "GrupoCanal" NOT NULL DEFAULT 'DENUNCIA';

INSERT INTO "canal_denuncia" ("slug", "grupo", "nome", "descricao", "telefone", "link", "ordem", "atualizado_em")
VALUES (
    'cvv',
    'APOIO_EMOCIONAL',
    'CVV · Centro de Valorização da Vida',
    'Apoio emocional e prevenção do suicídio. Gratuito, sigiloso e 24 horas.',
    '188',
    'https://cvv.org.br',
    1,
    CURRENT_TIMESTAMP
)
ON CONFLICT ("slug") DO NOTHING;

-- AlterTable
ALTER TABLE "admin" ADD COLUMN "senha_provisoria_ate" TIMESTAMP(3);

UPDATE "admin" SET "senha_provisoria_ate" = CURRENT_TIMESTAMP WHERE "precisa_trocar_senha" = true;

-- AlterTable
ALTER TABLE "envio" ADD COLUMN "categoria_sugerida_outra" TEXT;

-- CreateTable
CREATE TABLE "cor_personalizada" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "hex" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cor_personalizada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rotina_execucao" (
    "nome" TEXT NOT NULL,
    "executada_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rotina_execucao_pkey" PRIMARY KEY ("nome")
);

-- CreateTable
CREATE TABLE "contador_diario" (
    "chave" TEXT NOT NULL,
    "dia" DATE NOT NULL,
    "total" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "contador_diario_pkey" PRIMARY KEY ("chave","dia")
);

-- CreateIndex
CREATE UNIQUE INDEX "cor_personalizada_hex_key" ON "cor_personalizada"("hex");

-- CreateTable
CREATE TABLE "pagina" (
    "slug" TEXT NOT NULL,
    "conteudo" TEXT NOT NULL,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pagina_pkey" PRIMARY KEY ("slug")
);

-- Texto que estava fixo no site até aqui, no formato editado pelo painel.
INSERT INTO "pagina" ("slug", "conteudo", "atualizado_em") VALUES
('sobre', $$Um mapa de espaços de cuidado em saúde para a população LGBTQIA+ do Rio Grande do Sul, com informações conferidas pela ONG Somos.

## O que está no mapa

- Ambulatórios trans;
- ONGs e coletivos que prestam serviços à população LGBTQIA+;
- Serviços de saúde sexual e prevenção, como SAE (Serviço de Assistência Especializada em HIV/aids), PEP (profilaxia pós-exposição) e PrEP (profilaxia pré-exposição);
- Abrigos e albergues que oferecem acolhimento;
- Casas de acolhimento.

## Como os locais entram no mapa

Todos os locais são cadastrados e revisados pela equipe da ONG Somos. Nenhum local aparece no mapa sem essa validação. Cada local mostra características informadas pela ONG, como **respeita o nome social** ou **oferece PrEP**.

Não há notas nem comentários públicos. Para sugerir um novo local ou contar como foi um atendimento, use [Enviar sugestão ou relato](/enviar). O que você enviar chega apenas à equipe da ONG Somos.

## Quem faz o projeto

O projeto é desenvolvido pela ONG Somos em parceria com estudantes da disciplina de Engenharia de Software II da Universidade Federal de Ciências da Saúde de Porto Alegre (UFCSPA): Gustavo, Pedro, Samantha e Vitória.$$, CURRENT_TIMESTAMP),
('privacidade', $$Como o Mapa SerQueer trata os seus dados, de acordo com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).

## Para ver o mapa

Não é preciso criar conta nem informar dados pessoais. Não usamos ferramentas de publicidade, de rastreamento nem de estatísticas de terceiros.

Para a ONG saber quantas pessoas usam a plataforma, contamos **quantos visitantes chegam por mês**. Na primeira visita do mês, o navegador recebe um cookie que guarda só o mês (por exemplo, "2026-11"), sem número de identificação, e o servidor soma 1 em um contador do mês. Não guardamos o endereço IP, o que você acessou nem qualquer dado que permita saber quem é você. O cookie expira no fim do mês.

O mapa usa imagens do [OpenFreeMap](https://openfreemap.org/), feitas com dados do [OpenStreetMap](https://www.openstreetmap.org/). Se o seu navegador não for compatível com elas, usamos as imagens do OpenStreetMap. O seu navegador se conecta direto a esses serviços, que recebem o endereço IP do seu dispositivo, a região do mapa que você está vendo e o endereço do nosso site. Nós não temos acesso a esses registros.

O botão **Como chegar** abre o Google Maps em outra aba, já com o local como destino. A partir daí valem as regras de privacidade do Google. Nós não sabemos de onde você sai nem recebemos nada do que acontece lá.

## Sua localização

- Ao abrir o mapa, o navegador pergunta se você permite usar sua localização. Se você permitir, ela é usada **só no seu dispositivo**, para mostrar onde você está e os locais mais próximos: nunca é enviada ao nosso servidor nem guardada. Ao mover o mapa, as imagens da região são pedidas aos serviços acima, que podem deduzir a área aproximada em que você está.
- Se você preferir digitar um endereço, o texto passa pelo nosso servidor e é enviado ao serviço de busca do OpenStreetMap (Nominatim), sem o seu endereço IP, para encontrar o ponto no mapa. Nós não guardamos nem registramos o endereço; o Nominatim pode registrar a consulta.

## Ao enviar uma sugestão ou relato

- O endereço IP é usado só para limitar abusos e para a verificação anti-robô. Para limitar abusos, o servidor mantém contadores na memória por até 1 hora. **O IP não é salvo no banco de dados** nem associado ao conteúdo enviado.
- Você confirma seu e-mail com um código. **O e-mail não é guardado em texto**: o sistema mantém apenas um código embaralhado (hash), calculado com uma chave secreta do servidor, por até 30 dias, só para limitar a quantidade de envios por pessoa. Esse registro não tem ligação com o que você enviou. Já o código de confirmação, que fica guardado junto com o mesmo código embaralhado, é apagado em poucas horas; nesse intervalo, quem tivesse acesso ao banco poderia relacioná-lo ao envio pelo horário.
- Para entregar o código, o seu e-mail passa pelo nosso serviço de envio de e-mails, que pode guardar o endereço e o horário do envio, conforme a política dele.
- Se você pedir que a ONG entre em contato, aí sim o e-mail é salvo junto com o envio, e apenas a equipe da ONG Somos tem acesso a ele.
- O texto que você escreve chega somente ao painel da ONG. Nada é publicado no site.
- A verificação anti-robô é feita pelo Cloudflare Turnstile, que processa dados técnicos do navegador, incluindo o endereço IP, para diferenciar pessoas de robôs. Ele é carregado assim que você abre o formulário, antes de enviar. Esses dados seguem também as práticas de privacidade da Cloudflare.

## Onde ficam os dados e por quanto tempo

- Os dados ficam em serviços de hospedagem e de banco de dados que podem estar fora do Brasil (hoje, nos Estados Unidos).
- Códigos de confirmação e o hash do e-mail usado no limite de envios: apagados automaticamente, em poucas horas e em 30 dias, respectivamente.
- Sugestões, relatos e e-mails de contato: o prazo de guarda está sendo definido junto com a ONG Somos e será informado aqui.

## Quem é responsável pelos dados

A ONG Somos é a controladora dos dados. Você pode pedir acesso, correção ou exclusão dos seus dados por qualquer um destes contatos:

- E-mail: [somos@somos.org.br](mailto:somos@somos.org.br)
- Telefone: [+55 51 3062 0070](tel:+555130620070)
- Endereço: Rua Uruguai, 300, Sala 1, Centro Histórico, Porto Alegre/RS

## Cookies

Quem visita o site recebe um cookie de contagem de visitantes, que guarda só o mês e expira no fim dele, sem identificar você (veja acima). Além dele, o site usa um cookie de sessão, e só em dois casos: durante um envio e no login da equipe da ONG no painel. Esse cookie guarda apenas um identificador. Durante o envio, o texto fica guardado no servidor, ligado a essa sessão, por até 30 minutos sem uso, só para você conseguir confirmar o código (o e-mail só entra se você pediu contato).$$, CURRENT_TIMESTAMP);
