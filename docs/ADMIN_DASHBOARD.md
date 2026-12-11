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

## Próximos indicadores, antes de adicionar ao painel

1. Taxas de aceite e cancelamento com a mesma base de corridas solicitadas
   e janela de tempo; separar quem cancelou.
2. Tempo p50 e p90 até o aceite, e oferta real de motoristas online por
   cidade/horário; validar cobertura dos dados.
3. Financeiro conciliado: recebido, pendente e estornado, com origem no
   provedor e regra para reprocessamentos e duplicidades.
4. Idade das filas e SLA de suporte e segurança: tickets abertos além do
   prazo e incidentes por prioridade, não apenas quantidade de novos.
5. Quando os indicadores crescerem, concentrar os totais operacionais em
   uma consulta agregada, mantendo as filas detalhadas nas telas próprias.
