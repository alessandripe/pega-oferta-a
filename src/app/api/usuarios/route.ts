import { NextResponse } from "next/server";
import {
  adicionarUsuario,
  listarUsuarios,
  redefinirSenhaMembro,
  removerUsuario,
  usuarioAtual,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Pessoas com acesso ao painel. Qualquer pessoa logada ve a lista; so a conta dona altera. */
export async function GET() {
  const u = await usuarioAtual();
  if (!u) return NextResponse.json({ erro: "Faça login no painel." }, { status: 401 });
  return NextResponse.json({ usuarios: listarUsuarios(), eu: u.id, souDono: u.papel === "dono" });
}

export async function POST(req: Request) {
  const u = await usuarioAtual();
  if (!u) return NextResponse.json({ erro: "Faça login no painel." }, { status: 401 });
  if (u.papel !== "dono") {
    return NextResponse.json({ erro: "Só a conta dona pode adicionar ou remover pessoas." }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    acao?: "adicionar" | "remover" | "redefinir_senha";
    id?: string;
    nome?: string;
    email?: string;
    senha?: string;
  };

  if (body.acao === "adicionar") {
    const email = (body.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ erro: "Informe um e-mail válido." }, { status: 400 });
    }
    if (!body.senha || body.senha.length < 6) {
      return NextResponse.json({ erro: "A senha precisa ter pelo menos 6 caracteres." }, { status: 400 });
    }
    try {
      const novo = adicionarUsuario({ nome: body.nome || "", email, senha: body.senha });
      return NextResponse.json({ ok: true, usuario: novo }, { status: 201 });
    } catch {
      return NextResponse.json({ erro: "Esse e-mail já tem acesso ao painel." }, { status: 400 });
    }
  }

  if (body.acao === "remover") {
    if (!body.id || body.id === u.id) {
      return NextResponse.json({ erro: "A conta dona não pode ser removida." }, { status: 400 });
    }
    if (!removerUsuario(body.id)) {
      return NextResponse.json({ erro: "Pessoa não encontrada." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.acao === "redefinir_senha") {
    if (!body.id || !body.senha || body.senha.length < 6) {
      return NextResponse.json({ erro: "A senha precisa ter pelo menos 6 caracteres." }, { status: 400 });
    }
    if (!redefinirSenhaMembro(body.id, body.senha)) {
      return NextResponse.json({ erro: "Pessoa não encontrada." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ erro: "Ação inválida." }, { status: 400 });
}
