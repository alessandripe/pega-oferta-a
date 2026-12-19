#!/bin/bash
# Ajusta as travas: limite 250/dia, janela 07:00-23:00, grupo do WhatsApp a cada 4 min
DB=~/pega-oferta/dados/pega-oferta.db
sqlite3 "$DB" ".backup $HOME/backups/pega-antes-travas.db" && echo "backup ok"
sqlite3 "$DB" "INSERT INTO configuracoes (chave, valor) VALUES ('limite_diario','250'),('horario_inicio','07:00'),('horario_fim','23:00') ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor; UPDATE grupos_auto SET intervalo_envio_min=4 WHERE nome LIKE 'Cumpadi da Promo%';"
sqlite3 -separator ' | ' "$DB" "SELECT chave, valor FROM configuracoes WHERE chave IN ('limite_diario','horario_inicio','horario_fim'); SELECT nome, intervalo_envio_min FROM grupos_auto;"
