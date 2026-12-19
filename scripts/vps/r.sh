#!/bin/bash
# Corrige a oferta da TV Rig Vizzion 50 (titulo/preco/cupom) e manda agora no grupo Cumpadi da Promo #01
DB=~/pega-oferta/dados/pega-oferta.db
S=$(cat ~/pega-oferta/dados/segredo-interno)
ID=ofr_210bbaedce
sqlite3 "$DB" "UPDATE ofertas SET titulo='Smart TV Rig Vizzion 50\" 4K LED com Google TV e Dolby Audio', preco=1949, cupom='JSDNFIR', status='aprovada' WHERE id='$ID';"
sqlite3 -separator ' | ' "$DB" "SELECT titulo, preco, cupom, status FROM ofertas WHERE id='$ID';"
curl -s -X POST http://127.0.0.1:3000/api/grupos -H "x-pega-segredo: $S" -H 'content-type: application/json' \
  -d "{\"acao\":\"enviar\",\"jid\":\"120363431286497285@g.us\",\"oferta_id\":\"$ID\"}"; echo
