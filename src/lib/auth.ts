import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { gerarId, getDb, salvarConfigOperacao } from "./db";

/** dono: quem instalou (gerencia pessoas e pode resetar). membro: opera o painel normalmente. */
export type Papel = "dono" | "membro";

export interface Usuario {
  id: string;
  nome: string;
  operacao: string;
  email: string;
  papel: Papel;
  criado_em: string;
}

const CAMPOS_USUARIO = "id, nome, operacao, email, papel, criado_em";

export const COOKIE_NOME = "po_sessao";
let authInit = false;

function getSecret(): string {
  const db = getDb();
  const row = db
    .prepare("SELECT valor FROM configuracoes WHERE chave = 'auth_secret'")
    .get() as { valor: string } | undefined;
  if (row?.valor) return row.valor;
  // Dois processos subindo juntos: quem grava primeiro vence e o outro adota o mesmo segredo
  // (sobrescrever invalidaria as sessoes ja assinadas com o primeiro).
  db.prepare("INSERT INTO configuracoes (chave, valor) VALUES ('auth_secret', ?) ON CONFLICT(chave) DO NOTHING").run(
    crypto.randomBytes(32).toString("hex")
  );
  return (db.prepare("SELECT valor FROM configuracoes WHERE chave = 'auth_secret'").get() as { valor: string }).valor;
}

export function getDbAuth() {
  const db = getDb();
  if (!authInit) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS usuarios (
        id TEXT PRIMARY KEY,
        nome TEXT NOT NULL,
        operacao TEXT NOT NULL DEFAULT 'Pega Oferta',
        email TEXT NOT NULL UNIQUE,
        senha_hash TEXT NOT NULL,
        criado_em TEXT NOT NULL
      );
    `);
    // Varios usuarios: coluna de papel (bancos antigos nao tinham). A conta mais antiga vira a dona.
    const colunas = db.prepare("PRAGMA table_info(usuarios)").all() as Array<{ name: string }>;
    if (!colunas.some((c) => c.name === "papel")) {
      db.exec("ALTER TABLE usuarios ADD COLUMN papel TEXT NOT NULL DEFAULT 'membro'");
    }
    const temDono = db.prepare("SELECT 1 FROM usuarios WHERE papel = 'dono' LIMIT 1").get();
    if (!temDono) {
      db.prepare(
        "UPDATE usuarios SET papel = 'dono' WHERE id = (SELECT id FROM usuarios ORDER BY criado_em ASC LIMIT 1)"
      ).run();
    }
    authInit = true;
  }
  return db;
}

function hashSenha(senha: string, salt?: string): string {
  const s = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(senha, s, 64).toString("hex");
  return `${s}:${hash}`;
}

function conferirSenha(senha: string, armazenado: string): boolean {
  const [salt, hash] = armazenado.split(":");
  if (!salt || !hash) return false;
  const tentativa = crypto.scryptSync(senha, salt, 64).toString("hex");
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(tentativa, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const SESSAO_MAX_MS = 30 * 24 * 3600 * 1000;

/** Marca da senha atual: trocou a senha, as sessoes antigas (ex.: de quem pegou o cookie) caem. */
function marcaDaSenha(userId: string): string {
  const row = getDbAuth().prepare("SELECT senha_hash FROM usuarios WHERE id = ? LIMIT 1").get(userId) as
    | { senha_hash: string }
    | undefined;
  if (!row) return "";
  return crypto.createHmac("sha256", getSecret()).update(row.senha_hash).digest("base64url").slice(0, 16);
}

function assinarSessao(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now(), sv: marcaDaSenha(userId) })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function lerTokenSessao(valor: string): string | null {
  const [payload, sig] = valor.split(".");
  if (!payload || !sig) return null;
  const esperado = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(esperado);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: string;
      iat?: number;
      sv?: string;
    };
    if (!parsed.uid) return null;
    // Sessao vale 30 dias no servidor tambem (antes so o cookie expirava)
    if (!(typeof parsed.iat === "number") || Date.now() - parsed.iat > SESSAO_MAX_MS) return null;
    // Cookie de antes da troca de senha nao vale mais
    if (parsed.sv !== marcaDaSenha(parsed.uid)) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

// Tentativas de senha erradas por e-mail: 8 erros seguidos travam esse e-mail por 15 minutos.
const MAX_ERROS = 8;
const TRAVA_MS = 15 * 60_000;
const errosLogin = new Map<string, { n: number; ate: number }>();

/** Segundos que faltam para poder tentar de novo (0 = pode tentar). */
export function loginTravado(email: string): number {
  const e = errosLogin.get(email.trim().toLowerCase());
  if (!e || e.ate <= Date.now()) return 0;
  return Math.ceil((e.ate - Date.now()) / 1000);
}

function registrarTentativa(email: string, ok: boolean) {
  const chave = email.trim().toLowerCase();
  if (ok) {
    errosLogin.delete(chave);
    return;
  }
  const e = errosLogin.get(chave) || { n: 0, ate: 0 };
  e.n = e.ate && e.ate <= Date.now() ? 1 : e.n + 1;
  e.ate = e.n >= MAX_ERROS ? Date.now() + TRAVA_MS : 0;
  if (e.ate) e.n = 0;
  errosLogin.set(chave, e);
  if (errosLogin.size > 5000) errosLogin.clear();
}

export function estaInstalado(): boolean {
  const db = getDbAuth();
  const row = db.prepare("SELECT COUNT(*) as total FROM usuarios").get() as { total: number };
  return row.total > 0;
}

export function criarContaInicial(dados: {
  nome: string;
  operacao: string;
  email: string;
  senha: string;
}): Usuario {
  const db = getDbAuth();
  const id = gerarId("usr");
  const email = dados.email.trim().toLowerCase();
  const operacao = dados.operacao.trim() || "Pega Oferta";
  const nome = dados.nome.trim() || "Dono";
  const criadoEm = new Date().toISOString();

  db.prepare(
    "INSERT INTO usuarios (id, nome, operacao, email, senha_hash, papel, criado_em) VALUES (?, ?, ?, ?, ?, 'dono', ?)"
  ).run(id, nome, operacao, email, hashSenha(dados.senha), criadoEm);

  salvarConfigOperacao({ nome_vitrine: operacao });
  return { id, nome, operacao, email, papel: "dono", criado_em: criadoEm };
}

/** Lista quem tem acesso ao painel (dono primeiro). */
export function listarUsuarios(): Usuario[] {
  return getDbAuth()
    .prepare(`SELECT ${CAMPOS_USUARIO} FROM usuarios ORDER BY papel = 'dono' DESC, criado_em ASC`)
    .all() as unknown as Usuario[];
}

/** Dono adiciona outra pessoa ao painel. Erro se o e-mail ja existe. */
export function adicionarUsuario(dados: { nome: string; email: string; senha: string }): Usuario {
  const db = getDbAuth();
  const email = dados.email.trim().toLowerCase();
  const existe = db.prepare("SELECT 1 FROM usuarios WHERE email = ? LIMIT 1").get(email);
  if (existe) throw new Error("E-mail já cadastrado.");
  const dono = db
    .prepare("SELECT operacao FROM usuarios WHERE papel = 'dono' LIMIT 1")
    .get() as { operacao: string } | undefined;
  const id = gerarId("usr");
  const nome = dados.nome.trim() || email.split("@")[0];
  const operacao = dono?.operacao || "Pega Oferta";
  const criadoEm = new Date().toISOString();
  db.prepare(
    "INSERT INTO usuarios (id, nome, operacao, email, senha_hash, papel, criado_em) VALUES (?, ?, ?, ?, ?, 'membro', ?)"
  ).run(id, nome, operacao, email, hashSenha(dados.senha), criadoEm);
  return { id, nome, operacao, email, papel: "membro", criado_em: criadoEm };
}

/** Remove um membro. A conta dona nao pode ser removida por aqui. A sessao dele cai na hora. */
export function removerUsuario(id: string): boolean {
  const r = getDbAuth().prepare("DELETE FROM usuarios WHERE id = ? AND papel = 'membro'").run(id);
  return Number(r.changes) > 0;
}

/** Dono define uma senha nova para um membro (ex.: ele esqueceu). As sessoes antigas dele caem. */
export function redefinirSenhaMembro(id: string, novaSenha: string): boolean {
  const r = getDbAuth()
    .prepare("UPDATE usuarios SET senha_hash = ? WHERE id = ? AND papel = 'membro'")
    .run(hashSenha(novaSenha), id);
  return Number(r.changes) > 0;
}

export function autenticarUsuario(email: string, senha: string): Usuario | null {
  const db = getDbAuth();
  const row = db
    .prepare("SELECT * FROM usuarios WHERE email = ? LIMIT 1")
    .get(email.trim().toLowerCase()) as
    | (Usuario & { senha_hash: string })
    | undefined;
  if (!row) {
    registrarTentativa(email, false);
    return null;
  }
  if (!conferirSenha(senha, row.senha_hash)) {
    registrarTentativa(email, false);
    return null;
  }
  registrarTentativa(email, true);
  return {
    id: row.id,
    nome: row.nome,
    operacao: row.operacao,
    email: row.email,
    papel: row.papel,
    criado_em: row.criado_em,
  };
}

export function atualizarPerfilUsuario(
  userId: string,
  dados: { nome?: string; operacao?: string; email?: string }
): Usuario | null {
  const db = getDbAuth();
  const atual = db
    .prepare(`SELECT ${CAMPOS_USUARIO} FROM usuarios WHERE id = ? LIMIT 1`)
    .get(userId) as Usuario | undefined;
  if (!atual) return null;

  const nome = dados.nome?.trim() || atual.nome;
  const operacao = dados.operacao?.trim() || atual.operacao;
  const email = dados.email?.trim().toLowerCase() || atual.email;

  db.prepare("UPDATE usuarios SET nome = ?, operacao = ?, email = ? WHERE id = ?").run(
    nome,
    operacao,
    email,
    userId
  );
  // O nome da operacao e da vitrine so muda pela conta dona (um membro editando o proprio perfil nao renomeia o canal)
  if (atual.papel === "dono") {
    getDbAuth().prepare("UPDATE usuarios SET operacao = ?").run(operacao);
    salvarConfigOperacao({ nome_vitrine: operacao });
  }
  return { ...atual, nome, operacao: atual.papel === "dono" ? operacao : atual.operacao, email };
}

export function atualizarSenhaUsuario(userId: string, senhaAtual: string, novaSenha: string): boolean {
  const db = getDbAuth();
  const row = db
    .prepare("SELECT senha_hash FROM usuarios WHERE id = ? LIMIT 1")
    .get(userId) as { senha_hash: string } | undefined;
  if (!row || !conferirSenha(senhaAtual, row.senha_hash)) return false;
  db.prepare("UPDATE usuarios SET senha_hash = ? WHERE id = ?").run(hashSenha(novaSenha), userId);
  return true;
}

export function resetarContaLocal() {
  const db = getDbAuth();
  db.prepare("DELETE FROM usuarios").run();
}

/**
 * O painel esta sendo aberto por HTTPS? (proxy na frente avisa por x-forwarded-proto;
 * sem proxy, vale o endereco publico configurado). Em http://localhost o cookie Secure
 * seria descartado pelo navegador, entao so liga quando e HTTPS de verdade.
 */
export function conexaoHttps(cab: { get(nome: string): string | null }): boolean {
  const proto = (cab.get("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
  if (proto) return proto === "https";
  if ((cab.get("x-forwarded-ssl") || "").toLowerCase() === "on") return true;
  return /^https:\/\//i.test(process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "");
}

export async function definirSessaoCookie(userId: string) {
  const jar = await cookies();
  jar.set(COOKIE_NOME, assinarSessao(userId), {
    httpOnly: true,
    secure: conexaoHttps(await headers()),
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function limparSessaoCookie() {
  const jar = await cookies();
  jar.delete(COOKIE_NOME);
}

/** Confere a senha do usuario (usado para acoes destrutivas, como resetar a conta). */
export function conferirSenhaUsuario(userId: string, senha: string): boolean {
  const db = getDbAuth();
  const row = db
    .prepare("SELECT senha_hash FROM usuarios WHERE id = ? LIMIT 1")
    .get(userId) as { senha_hash: string } | undefined;
  return Boolean(row && senha && conferirSenha(senha, row.senha_hash));
}

/** Usuario dono do valor do cookie de sessao (sincrono: serve para o middleware e a /api/v1). */
export function usuarioPorCookie(valor: string | null | undefined): Usuario | null {
  if (!valor) return null;
  const uid = lerTokenSessao(valor);
  if (!uid) return null;
  const db = getDbAuth();
  const row = db
    .prepare(`SELECT ${CAMPOS_USUARIO} FROM usuarios WHERE id = ? LIMIT 1`)
    .get(uid) as Usuario | undefined;
  return row || null;
}

export async function usuarioAtual(): Promise<Usuario | null> {
  const jar = await cookies();
  return usuarioPorCookie(jar.get(COOKIE_NOME)?.value);
}