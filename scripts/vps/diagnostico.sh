#!/bin/bash
# Diagnostico somente leitura: nao altera nada no servidor.
q(){ echo "== $1"; sqlite3 -readonly ~/pega-oferta/dados/pega-oferta.db "$2" 2>&1 | cut -c1-150; }
q "ofertas/dia" "select substr(datetime(criado_em,'-3 hours'),1,10) d,count(*),max(datetime(criado_em,'-3 hours')) from ofertas group by d order by d desc limit 9"
q "envios/dia" "select substr(datetime(criado_em,'-3 hours'),1,10) d,canal,status,count(*),max(time(criado_em,'-3 hours')) from envios group by d,canal,status order by d desc limit 24"
q "erros 3d" "select canal,count(*),max(datetime(criado_em,'-3 hours')),substr(detalhe,1,90) from envios where status not in ('enviado','ok') and criado_em>datetime('now','-3 days') group by canal,substr(detalhe,1,50) order by 2 desc limit 8"
q "fontes" "select substr(nome,1,30),tipo,ativa,intervalo_min,datetime(ultima_coleta,'-3 hours'),total_coletadas from fontes"
q "quebra/dia" "select substr(datetime(criado_em,'-3 hours'),1,10) d,veredito,passa,count(*) from quebra group by 1,2,3 order by d desc limit 20"
q "esteira 3d" "select status,motivo,count(*),max(datetime(atualizado_em,'-3 hours')) from grupo_esteira where criado_em>datetime('now','-3 days') group by 1,2 order by 3 desc limit 10"
q "grupos" "select nome,modo,ativo,desconto_min,intervalo_envio_min,datetime(ultimo_envio,'-3 hours') from grupos_auto"
q "pausas" "select * from pausas"
q "sites barrados" "select site,erro,falhas,datetime(ate,'-3 hours') from fontes_sites"
q "fontes erro" "select f.nome,v.erro,v.falhas from fontes_vez v join fontes f on f.id=v.fonte_id where v.erro!=''"
q "motivos retidas 3d" "select motivos,count(*) from quebra where passa is not 1 and criado_em>datetime('now','-3 days') group by 1 order by 2 desc limit 6"
echo "== versao"; git -C ~/pega-oferta log -1 --format='%h %ci'; ls -l ~/auto-atualizar.log
echo "== fila-telegram"; tail -4 ~/fila-telegram.log | cut -c1-150
echo "== log de erros"; tail -12 ~/.pm2/logs/pega-oferta-error.log | cut -c1-150
q "rigor" "select valor from configuracoes where chave='quebra_rigor'"
q "redes por destino" "select g.nome,e.status,count(*),max(datetime(e.criado_em,'-3 hours')) from envios e left join grupos_auto g on g.jid=e.destino where e.canal='buffer' and e.criado_em>datetime('now','-7 days') group by 1,2"
