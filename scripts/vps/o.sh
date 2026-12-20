#!/bin/bash
# Texto original da oferta da TV e da fonte (so leitura)
DB=~/pega-oferta/dados/pega-oferta.db
sqlite3 "$DB" "SELECT 'FONTE: '||COALESCE(o.fonte_id,'(nenhuma)')||' '||COALESCE(f.tipo,'')||' '||COALESCE(f.nome,'')||' '||COALESCE(substr(f.url,1,60),''), 'IMG: '||o.imagem_url, '---', o.texto_original FROM ofertas o LEFT JOIN fontes f ON f.id=o.fonte_id WHERE o.id='ofr_210bbaedce';"
echo "== outras ofertas com preco 0 nas ultimas 48h =="
sqlite3 -separator ' | ' "$DB" "SELECT COUNT(*), COALESCE(fonte_id,'-') FROM ofertas WHERE preco=0 AND criado_em >= strftime('%Y-%m-%dT%H:%M:%S','now','-48 hours') GROUP BY 2;"
