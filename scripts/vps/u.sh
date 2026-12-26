#!/bin/bash
# Auto-atualizacao da VPS: mostra o log, passa o cron de 3 em 3 dias para todo dia 4h e atualiza agora
echo "== log da auto-atualizacao =="; tail -n 12 ~/auto-atualizar.log 2>/dev/null || echo "(sem log ainda)"
echo "== cron antes =="; crontab -l | grep -n "atualizar"
crontab -l | sed 's#^0 4 \*/3 \* \* #0 4 * * * #' | crontab -
echo "== cron depois =="; crontab -l | grep -n "atualizar"
cd ~/pega-oferta && echo "versao rodando: $(git log -1 --format='%h %cd' --date=short)"
nohup bash -c 'cd ~/pega-oferta && git checkout -- servicos/whatsapp/package-lock.json 2>/dev/null; /usr/local/bin/atualizar-pega' > ~/atualizar-manual.log 2>&1 &
echo "atualizando em segundo plano (log: ~/atualizar-manual.log)"
