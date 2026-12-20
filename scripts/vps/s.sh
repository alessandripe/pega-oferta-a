#!/bin/bash
# Amostra de textos com preco 0 (so leitura)
DB=~/pega-oferta/dados/pega-oferta.db
sqlite3 "$DB" "SELECT substr(replace(replace(texto_original,char(10),' / '),'https://',''),1,165) FROM ofertas WHERE preco=0 AND criado_em >= strftime('%Y-%m-%dT%H:%M:%S','now','-48 hours') ORDER BY random() LIMIT 22;"
echo "== com preco>0 vs 0 (48h, por fonte) =="
sqlite3 -separator ' | ' "$DB" "SELECT COALESCE(fonte_id,'-'), SUM(preco>0), SUM(preco=0) FROM ofertas WHERE criado_em >= strftime('%Y-%m-%dT%H:%M:%S','now','-48 hours') GROUP BY 1;"
