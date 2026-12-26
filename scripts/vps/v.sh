#!/bin/bash
# Confere o fim da atualizacao (so leitura)
tail -n 6 ~/atualizar-manual.log
cd ~/pega-oferta && echo "versao: $(git log -1 --format='%h %s' | cut -c1-80)"
pm2 jlist 2>/dev/null | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{for(const p of JSON.parse(d))console.log(p.name,p.pm2_env.status,"desde",new Date(p.pm2_env.pm_uptime).toLocaleString("pt-BR"))})'
