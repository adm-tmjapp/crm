# Dashboard operacional da TMJ

O painel divide decisões de agora de indicadores históricos. A identidade
da TMJ continua sendo a referência; não usa logotipo nem ativos da Uber.

| Bloco | Disponível | Como ler |
| --- | --- | --- |
| Despacho | Corridas aguardando aceite e em curso | Contagem por status; não muda com o filtro de dias |
| Filas | Tickets novos, saques a revisar, aprovações | Tickets em status aberto; saques aguardando decisão; aprovações incluem documentos e veículos |
| Pagamentos | Pagamentos com falha | Registros atualmente em status de falha, sem filtro de dias; não é conciliação |
| Período | Receita das corridas concluídas, corridas concluídas, valor médio e novos passageiros | Janelas de 7, 14 e 30 dias; receita da corrida não significa recebimento bancário |
| Base | Contas de motoristas ativas e passageiros cadastrados | Totais da base, não motoristas online nem registros do período |
| Ações | Filas recentes de documentos e veículos, atalhos e incidentes | As filas recentes exibem até cinco itens por área; ações pedem confirmação |

O Dashboard reaproveita as consultas atuais (uma página de um item por
lista, usando o total do servidor). Não adiciona atualização automática,
uma API nova nem dados fictícios ao produto. Uma consulta com erro não
zera seu indicador.

## Indicadores de despacho e cobertura

- A base é a primeira rodada de despacho por corrida (dispatchRound = 1).
  Orçamentos abandonados e tentativas de pagamento que nunca viraram
  despacho ficam fora. Corridas históricas sem registro de despacho também
  ficam fora, sem inferência a partir de status final.
- Aceite usa carimbo registrado após o despacho; cancelamento usa situação
  observada na consulta. Uma corrida aceita e depois cancelada conta nas duas
  taxas. Sem base, mostra “Sem amostra”; p50 e p90 usam apenas aceites válidos.
- Online combina disponibilidade declarada, GPS recente e cadastro ativo.
  Não significa que esteja sem corrida. O recorte regional depende das áreas
  operacionais configuradas; não usa endereço residencial nem mostra GPS.
- Resposta da API anterior ou erro da consulta: indicador indisponível,
  nunca zero inventado. O Dashboard anterior continua aceitando a resposta nova.

Próximos recortes: motivo e responsável pelo cancelamento (quando gravados
de forma confiável), financeiro conciliado e idade das filas de suporte.
