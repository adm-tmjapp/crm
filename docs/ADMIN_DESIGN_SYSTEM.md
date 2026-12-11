# Admin TMJ: design system 60/30/10

A proporção orienta o peso visual, não uma porcentagem literal de pixels.

| Papel | Tokens | Aplicação |
| --- | --- | --- |
| 60% base | #F4F6F8 / #FFFFFF | Fundo do espaço de trabalho, tabelas e painéis |
| 30% estrutura | #132238 / #1D314D | Menu, títulos, texto e seção ativa |
| 10% destaque | #F50C8B / #C4146B | Rosa original nos marcadores; rosa mais escuro no botão com branco, contraste 5,74:1 |

A logo rosa fornecida pela TMJ é usada sem mudanças. Sua inclusão no Admin não
troca a imagem do site público ou dos aplicativos. Use o rosa para uma ação
principal por página; estados não dependem apenas de cor. Foco visível e alvos
de toque de 44 px. Espaçamentos principais: 8, 16, 24 e 32 px. Painéis com raio
de 12 px. Em janelas baixas, só a lista lateral tem rolagem.

## Operação: Motoristas, Passageiros e Corridas

Desktop usa tabela com busca e filtros, e celular usa cartões com os mesmos
campos e uma navegação expansível. Os indicadores resumem apenas os registros
carregados; não representam toda a base quando existe paginação da API.
O atalho Revisar cadastros abre Aprovações. Bloquear, desbloquear e resetar
continuam usando as operações existentes, estão disponíveis nos detalhes e
pedem confirmação. Auth, endpoints e permissões mantêm o
comportamento anterior. A mesma paleta e navegação foram estendidas a Passageiros
e Corridas. Os filtros de Passageiros se aplicam à lista carregada. Em Corridas,
permanecem a busca e os filtros do servidor, paginação e exportação CSV.


## Cobertura do portal

- Dashboard, Motoristas, Passageiros, Corridas, Pagamentos e Saques.
- Tarifas, Tipos de viagem, Aprovações, Veículos e Configurações.
- Suporte, Segurança, Auditoria e Login.
- Busca, notificações e mensagens usam as mesmas superfícies claras.
- Menu recolhível em telas menores. Tabelas financeiras mantêm todas as
  colunas com rolagem horizontal local, sem alargar o restante da página.
- Nenhuma regra de negócio, rota pública, API ou configuração de deploy mudou.


## Gestão de pessoas

Motoristas e Passageiros usam o mesmo diretório, com paginação da API de
25 cadastros. Status da conta filtra a base; texto e etapa do cadastro
filtram somente a página atual. O painel distingue o total retornado pela
API das contagens da página; conta ativa não indica presença online.
A busca da página aceita nomes sem acentos e telefone com ou sem formatação.

Abrir um perfil mantém a página e filtros para a volta. Em Motoristas, as
ações de conta ficam em Gerenciar acesso e continuam pedindo confirmação.
Em Passageiros, o perfil reúne corridas, pagamentos, suporte e segurança,
sem introduzir operações de escrita. A API não mudou.

## Gestão de tarifas

A rota de Tarifas separa catálogo, composição salva, simulação e edição.
O simulador usa base + distância, soma custo fixo e aplica a intermediação
ao subtotal, como na cotação atual. Ativação é pelo status, não pelas datas.
Tarifas novas começam inativas na interface; a desativação avisa sobre
vínculos e usa a operação já existente, sem excluir histórico.

## Tipos de viagem

O catálogo distingue o status salvo do tipo e sua disponibilidade efetiva
na cotação. Um tipo ativo com tarifa inativa fica fora das novas ofertas;
sem tarifa válida pode aparecer sem preço, mas não pode ser escolhido.
A tela lê o nome salvo da tarifa, exige uma tarifa ativa para publicar
e inicia novos tipos como inativos. Não aplica alterações na tarifa ou no preço.

## Gestão de corridas

A consulta combina contagens por status, filtros no servidor e tabela com
origem e destino. Os cartões de status respeitam busca, data e pagamento;
o status selecionado filtra a lista, não os cartões vizinhos. CSV exporta
a página exibida. Listas móveis mantêm seleção, leitura e acesso ao trajeto.
Detalhes dão prioridade a status, trajeto e pagamento; ações administrativas
ficam separadas da consulta e remover um registro pede confirmação.


## Filas de revisão, suporte e segurança

Veículos e Aprovações apresentam a fila carregada (até 50 registros),
a seleção explícita e uma ficha para conferência. A confirmação é
obrigatória para as operações individuais e em lote já existentes.

Suporte e Segurança mostram protocolo, categoria, status, hora e detalhe
do relato sem abrir o texto integral na lista. A API fornece a paginação
e os filtros de categoria e status; a busca por texto filtra a página.
Segurança sempre consulta apenas incidentes. As duas telas continuam
sendo de consulta, sem novas operações de escrita.

## Configurações e auditoria

- Configurações organiza atalhos por área sem consultar API nem replicar formulários. Tarifas, tipos de viagem e pagamentos continuam nas suas próprias telas.
- Auditoria usa a paginação e os filtros de ação e tipo já oferecidos pela API. A busca por responsável ou ID fica explicitamente limitada à página atual.
- Mostrar horário de Recife e separar responsável, ação e registro. O detalhe traz identificadores para rastreio; não expõe o conteúdo bruto de metadados nem permite editar eventos.

## Cadastro e convites (UPD-404)

- Configurações → Cadastro e convites separa Passageiro e Motorista. Os cartões mostram emitidos, disponíveis, usados, expirados e revogados. Gerar um lote não envia mensagens. O código completo aparece somente na resposta da geração e não é persistido no navegador.
- O site consulta o indicador público dos dois perfis. Configurar somente URLs oficiais e verificadas nas variáveis NEXT_PUBLIC_DRIVER_GOOGLE_PLAY_URL, NEXT_PUBLIC_DRIVER_APP_STORE_URL, NEXT_PUBLIC_PASSENGER_GOOGLE_PLAY_URL e NEXT_PUBLIC_PASSENGER_APP_STORE_URL. Sem URL válida, nenhum botão de loja é exibido.
- Homologação local: API 416bcfe (replica set local, cadastro e login com contas fictícias); Passageiro 847cddf e Motorista a3efadc (contrato Flutter simulado); site/Admin no Chrome desktop e 390 px, com respostas simuladas. Isso não substitui testes com binários Android e iOS.
- Antes de liberar 10+10: usar API dedicada de homologação com replica set, conferir as bases atuais dos quatro repositórios, configurar as URLs de lojas, testar instalação limpa e contas existentes/revisão nos quatro pares app/plataforma. A conta de revisão já provisionada entra pelo login, não pelo fluxo de convite. Verificar o modo de cadastro ativo de cada perfil com a TMJ antes de qualquer deploy, já que o candidato da API assume pausado na ausência de configuração.

### Modelo de e-mail de convite
- Aba em Configurações → Cadastro e convites, com editor e prévia lado a lado no desktop e empilhados no celular. Modelos de Passageiro e Motorista são independentes.
- A prévia consulta a API com o rascunho sem gravar, usa dados fictícios e mostra Android e iPhone do perfil selecionado. Link sem configuração não é clicável.
- Salvar cria uma revisão e entrada de auditoria, sem gerar convites ou enviar mensagens. Em conflito, a interface mantém o rascunho até o administrador optar por recarregar.

### Revisão e envio individual do convite
- Convites emitidos → lote recém-gerado → Enviar por e-mail. O operador informa nome e destino, revisa remetente, destinatário e corpo e confirma separadamente. Alterar os dados exige nova revisão.
- O código continua disponível somente enquanto o lote está na tela; não é recuperável pelo histórico. Status do provedor não significa entrega na caixa de entrada. Envio indisponível não tem botão habilitado; não há disparo em lote ou tentativa automática.

- O atalho **Sistema → Mala Direta** abre **Convites emitidos** no menu lateral e no menu móvel. **Configurações → Cadastro e convites** continua abrindo o **Modo de cadastro**. As duas rotas reutilizam a mesma tela.

- Em **Modo de cadastro**, o controle **Mala Direta no app** liga o modo por convite e, ao desligar, volta ao cadastro aberto do perfil. A pausa é separada; retomar exige escolher com ou sem convite. Alterações só entram em vigor após Salvar modo e confirmação, sem apagar convites já emitidos nem afetar contas existentes.
