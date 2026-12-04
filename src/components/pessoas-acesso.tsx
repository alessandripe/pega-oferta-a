"use client";

import { useEffect, useState } from "react";
import { Crown, KeyRound, Trash2, UserPlus, Users } from "lucide-react";

interface Pessoa {
  id: string;
  nome: string;
  email: string;
  papel: "dono" | "membro";
  criado_em: string;
}

type Aviso = { tipo: "ok" | "erro"; texto: string } | null;

const campo =
  "w-full rounded-[12px] border border-linha bg-fundo px-3.5 py-2.5 text-sm text-tinta outline-none focus:border-tinta";

/** Lista de quem tem acesso ao painel. A conta dona adiciona, remove e redefine senha de membros. */
export function PessoasAcesso() {
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [souDono, setSouDono] = useState(false);
  const [eu, setEu] = useState("");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [confirmarRemover, setConfirmarRemover] = useState<string | null>(null);
  const [senhaNova, setSenhaNova] = useState<{ id: string; valor: string } | null>(null);

  async function carregar() {
    const res = await fetch("/api/usuarios", { cache: "no-store" });
    if (!res.ok) return;
    const d = (await res.json()) as { usuarios: Pessoa[]; souDono: boolean; eu: string };
    setPessoas(d.usuarios);
    setSouDono(d.souDono);
    setEu(d.eu);
  }

  useEffect(() => {
    carregar();
  }, []);

  async function enviar(corpo: Record<string, unknown>, chave: string, sucesso: string) {
    setOcupado(chave);
    setAviso(null);
    try {
      const res = await fetch("/api/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpo),
      });
      const d = (await res.json().catch(() => ({}))) as { ok?: boolean; erro?: string };
      if (!res.ok || !d.ok) {
        setAviso({ tipo: "erro", texto: d.erro || "Não deu certo. Tente de novo." });
        return false;
      }
      setAviso({ tipo: "ok", texto: sucesso });
      await carregar();
      return true;
    } finally {
      setOcupado(null);
    }
  }

  async function adicionar(e: React.FormEvent) {
    e.preventDefault();
    const ok = await enviar(
      { acao: "adicionar", nome, email, senha },
      "adicionar",
      `Pronto! Passe para a pessoa o e-mail ${email.trim().toLowerCase()} e a senha que você criou. Ela pode trocar a senha depois em Conta.`
    );
    if (ok) {
      setNome("");
      setEmail("");
      setSenha("");
    }
  }

  return (
    <section className="space-y-4 rounded-[18px] bg-superficie p-6 shadow-[var(--sombra-card)]">
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-rebaixo text-tinta">
          <Users className="h-4 w-4" />
        </span>
        <div>
          <h2 className="font-display text-lg font-bold text-tinta">Pessoas com acesso</h2>
          <p className="text-xs text-tinta-3">
            {souDono
              ? "Adicione quem vai te ajudar a operar. Cada pessoa entra com o próprio e-mail e senha, no PC ou no app do celular."
              : "Quem pode entrar neste painel. Só a conta dona adiciona ou remove pessoas."}
          </p>
        </div>
      </div>

      {aviso && (
        <p
          className={`rounded-[12px] px-3.5 py-2.5 text-sm font-medium ${
            aviso.tipo === "ok" ? "bg-ok-suave text-ok" : "bg-erro-suave text-erro"
          }`}
        >
          {aviso.texto}
        </p>
      )}

      <ul className="divide-y divide-linha rounded-[14px] border border-linha">
        {pessoas.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-sm font-bold text-tinta">
                {p.nome}
                {p.id === eu && <span className="text-xs font-medium text-tinta-3">(você)</span>}
                {p.papel === "dono" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rebaixo px-2 py-0.5 text-[11px] font-semibold text-tinta-2">
                    <Crown className="h-3 w-3" /> dono
                  </span>
                )}
              </p>
              <p className="truncate text-xs text-tinta-3">{p.email}</p>
            </div>
            {souDono && p.papel === "membro" && (
              <div className="flex basis-full flex-wrap items-center gap-2 sm:basis-auto">
                {senhaNova?.id === p.id ? (
                  <>
                    <input
                      type="password"
                      value={senhaNova.valor}
                      onChange={(e) => setSenhaNova({ id: p.id, valor: e.target.value })}
                      placeholder="Nova senha (mín. 6)"
                      autoComplete="new-password"
                      className="w-40 rounded-[10px] border border-linha bg-fundo px-3 py-1.5 text-xs text-tinta outline-none focus:border-tinta"
                    />
                    <button
                      type="button"
                      disabled={ocupado === `senha-${p.id}`}
                      onClick={async () => {
                        const ok = await enviar(
                          { acao: "redefinir_senha", id: p.id, senha: senhaNova.valor },
                          `senha-${p.id}`,
                          `Senha de ${p.nome} redefinida. Passe a nova senha para a pessoa.`
                        );
                        if (ok) setSenhaNova(null);
                      }}
                      className="btn-secundario text-xs"
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => setSenhaNova(null)}
                      className="text-xs font-semibold text-tinta-3 hover:text-tinta"
                    >
                      Cancelar
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSenhaNova({ id: p.id, valor: "" })}
                    className="btn-secundario text-xs"
                  >
                    <KeyRound className="h-3.5 w-3.5" /> Nova senha
                  </button>
                )}
                <button
                  type="button"
                  disabled={ocupado === `remover-${p.id}`}
                  onClick={async () => {
                    if (confirmarRemover !== p.id) {
                      setConfirmarRemover(p.id);
                      return;
                    }
                    await enviar({ acao: "remover", id: p.id }, `remover-${p.id}`, `${p.nome} não tem mais acesso.`);
                    setConfirmarRemover(null);
                  }}
                  className="btn-secundario text-xs !text-erro"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {confirmarRemover === p.id ? "Confirmar" : "Remover"}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {souDono && (
        <form onSubmit={adicionar} className="space-y-3 rounded-[14px] border border-linha bg-fundo p-4">
          <p className="text-sm font-bold text-tinta">Adicionar pessoa</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome" className={campo} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="E-mail"
              required
              className={campo}
            />
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Senha (mín. 6)"
              minLength={6}
              required
              autoComplete="new-password"
              className={campo}
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={ocupado === "adicionar"} className="btn-primario">
              <UserPlus className="h-4 w-4" />
              {ocupado === "adicionar" ? "Adicionando..." : "Dar acesso"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
