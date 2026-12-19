#!/bin/bash
# Previa (nao publica) da TV Rig Vizzion 50 pelo Postar link
S=$(cat ~/pega-oferta/dados/segredo-interno)
echo "== redirect meli.la =="; curl -sI https://meli.la/2jZBJYL | grep -i '^location' | cut -c1-160
echo "== previa =="
curl -s -X POST http://127.0.0.1:3000/api/postar-link -H "x-pega-segredo: $S" -H 'content-type: application/json' \
  -d '{"acao":"previa","texto":"https://meli.la/2jZBJYL cupom JSDNFIR","ajustes":{"preco":1949,"cupom":"JSDNFIR"}}' \
  | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{const j=JSON.parse(d);const p=j.parseada||{};console.log({erro:j.erro,bloqueio:j.bloqueio,duplicada:j.duplicada,titulo:p.titulo,loja:p.loja,preco:p.preco,preco_antigo:p.preco_antigo,cupom:p.cupom,foto:(p.imagem_url||"").slice(0,60),url_original:(p.url_original||"").slice(0,120),url_afiliado:(p.url_afiliado||"").slice(0,140)})}catch(e){console.log(d.slice(0,400))}})'
