#!/bin/bash
# Procura a TV MLB81048040 no banco e o que aconteceu com ela (so leitura)
DB=~/pega-oferta/dados/pega-oferta.db
sqlite3 -separator ' | ' "$DB" "SELECT o.id, datetime(o.criado_em,'-3 hours'), o.status, o.preco, o.desconto_pct, o.cupom, substr(o.titulo,1,50), (SELECT nome FROM fontes f WHERE f.id=o.fonte_id) FROM ofertas o WHERE o.hash_dedup='mercadolivre:MLB81048040' OR o.url_original LIKE '%MLB81048040%';"
echo "== esteira =="
sqlite3 -separator ' | ' "$DB" "SELECT g.nome, x.status, x.motivo, datetime(x.atualizado_em,'-3 hours') FROM grupo_esteira x JOIN ofertas o ON o.id=x.oferta_id LEFT JOIN grupos_auto g ON g.jid=x.jid WHERE o.hash_dedup='mercadolivre:MLB81048040';"
echo "== envios =="
sqlite3 -separator ' | ' "$DB" "SELECT datetime(e.criado_em,'-3 hours'), e.canal, e.status, substr(e.detalhe,1,60) FROM envios e JOIN ofertas o ON o.id=e.oferta_id WHERE o.hash_dedup='mercadolivre:MLB81048040' ORDER BY e.criado_em DESC LIMIT 8;"
