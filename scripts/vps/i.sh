#!/bin/bash
# Mostra o link da oferta da TV Vizzion e o grupo do WhatsApp (so leitura)
DB=~/pega-oferta/dados/pega-oferta.db
sqlite3 -line "$DB" "SELECT id, titulo, loja, preco, preco_antigo, cupom, url_original, url_afiliado FROM ofertas WHERE titulo LIKE '%vizzion%' ORDER BY criado_em DESC LIMIT 1; SELECT jid, nome FROM grupos_auto WHERE nome LIKE 'Cumpadi%';"
