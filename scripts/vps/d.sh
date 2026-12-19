#!/bin/bash
# Diagnostico: por que os envios param no meio do dia (so leitura)
DB=~/pega-oferta/dados/pega-oferta.db
q(){ sqlite3 -separator ' | ' "$DB" "$1"; }
echo "== TRAVAS =="; q "SELECT chave, substr(valor,1,200) FROM configuracoes WHERE chave IN ('limite_diario','horario_inicio','horario_fim','intervalo_segundos','modo_teste','regras_redes','expirar_ofertas_horas');"
echo "== GRUPOS =="; q "SELECT nome, modo, ativo, desconto_min, por_ciclo, intervalo_envio_min FROM grupos_auto;"
echo "== ENVIOS OK POR HORA (BRT, 24h) =="; q "SELECT strftime('%d %H', datetime(criado_em,'-3 hours')) h, COUNT(*) FROM envios WHERE status IN ('enviado','simulado') AND criado_em >= strftime('%Y-%m-%dT%H:%M:%S','now','-30 hours') GROUP BY 1;"
echo "== BLOQUEIOS (30h) =="; q "SELECT substr(detalhe,1,70), COUNT(*), min(datetime(criado_em,'-3 hours')) FROM envios WHERE status<>'enviado' AND status<>'simulado' AND criado_em >= strftime('%Y-%m-%dT%H:%M:%S','now','-30 hours') GROUP BY 1 ORDER BY 2 DESC LIMIT 8;"
echo "== VIZZION =="; q "SELECT datetime(o.criado_em,'-3 hours'), o.status, o.preco, o.desconto_pct, g.nome, x.status, x.motivo FROM ofertas o LEFT JOIN grupo_esteira x ON x.oferta_id=o.id LEFT JOIN grupos_auto g ON g.jid=x.jid WHERE o.titulo LIKE '%vizzion%' ORDER BY o.criado_em DESC LIMIT 8;"
echo "== OFERTAS NOVAS POR HORA (hoje) =="; q "SELECT strftime('%H', datetime(criado_em,'-3 hours')), COUNT(*) FROM ofertas WHERE criado_em >= strftime('%Y-%m-%dT%H:%M:%S','now','-20 hours') GROUP BY 1;" | tr '\n' ' '; echo
echo "== FILA TELEGRAM =="; tail -n 4 ~/fila-telegram.log 2>/dev/null
