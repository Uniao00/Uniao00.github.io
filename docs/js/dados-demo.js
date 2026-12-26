// Banco de demonstração: fica só neste navegador e não usa internet. Serve para mostrar e testar o app.
// Os nomes são inventados. Todos entram com a senha 1234.
import { arrumarNome, chaveDoNome, diaDaSemana, diasDoMes, diaDe, hoje, mesDe, somaMeses } from "./datas.js";
import { Aviso, SENHA_MINIMA } from "./comum.js";

const CHAVE = "uniao-demo-2";

function exemplo() {
  const turnos = [
    ["Ana Souza", ["07:00", "11:00", "12:00", "15:20"], 1],
    ["Carlos Lima", ["08:00", "12:00", "13:00", "16:20"], 2],
    ["João Pedro", ["13:40", "17:00", "18:00", "22:00"], 3],
    ["Marina Alves", ["09:00", "13:00", "14:00", "17:20"], 4],
    ["Paulo Nunes", ["13:40", "18:00", "19:00", "22:00"], 5],
  ];
  const bd = { mercado: { datas: {} }, equipe: [], senhas: {}, escalas: {} };
  const meses = [mesDe(hoje()), somaMeses(mesDe(hoje()), 1)];
  turnos.forEach(([nome, [entrada, almoco, volta, saida], folga], i) => {
    const id = "p" + (i + 1), chave = chaveDoNome(nome);
    bd.equipe.push({ id, nome, chave, versao: 1, uid: i < 4 ? "u" + id : null, entrouEm: i < 4 ? new Date().toISOString() : null, meses, horario: { entrada, almoco, volta, saida } });
    if (i < 4) bd.senhas[chave] = "1234";
    for (const mes of meses) {
      const dias = {};
      diasDoMes(mes).forEach((iso, n) => {
        const domingoLivre = diaDaSemana(iso) === 0 && Math.floor(n / 7) % 2 === i % 2;
        dias[diaDe(iso)] = diaDaSemana(iso) === folga || domingoLivre || iso.endsWith("-12-25") || iso.endsWith("-01-01") ? { tipo: "folga" } : { tipo: "trabalho", entrada, almoco, volta, saida };
      });
      (bd.escalas[mes] ??= {})[id] = dias;
    }
  });
  return bd;
}

export async function abrir() {
  const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } };
  let bd = ler() ?? exemplo();
  const ouvintes = new Set();
  const avisar = () => ouvintes.forEach((f) => f());
  const gravar = () => { localStorage.setItem(CHAVE, JSON.stringify(bd)); avisar(); };
  localStorage.setItem(CHAVE, JSON.stringify(bd));
  // Duas abas abertas, uma de chefe e outra de funcionário, se atualizam sozinhas.
  addEventListener("storage", (e) => { if (e.key === CHAVE) { bd = ler() ?? exemplo(); avisar(); } });

  const observar = (olhar) => (cb) => { const f = () => cb(structuredClone(olhar())); ouvintes.add(f); queueMicrotask(f); return () => ouvintes.delete(f); };
  const pessoa = (chave) => bd.equipe.find((p) => p.chave === chave);
  const comData = (p) => ({ ...p, entrouEm: p.entrouEm ? new Date(p.entrouEm) : null });

  let sessao = null, avisarSessao = () => {};
  const lerSessao = () => JSON.parse(sessionStorage.getItem(CHAVE) ?? "null");
  function mudarSessao(nova, motivo) {
    sessao = nova;
    if (nova) sessionStorage.setItem(CHAVE, JSON.stringify(nova)); else sessionStorage.removeItem(CHAVE);
    if (!nova) return avisarSessao(null, motivo);
    if (nova.papel === "chefe") return avisarSessao({ papel: "chefe", nome: "Chefe" });
    const p = bd.equipe.find((x) => x.id === nova.id && x.versao === nova.versao);
    if (p) avisarSessao({ papel: "funcionario", ...comData(p) });
    else mudarSessao(null, "Sua entrada mudou. Entre de novo com seu nome e a senha nova, ou fale com o chefe.");
  }
  ouvintes.add(() => { if (sessao?.papel === "funcionario") mudarSessao(sessao); });

  return {
    demo: true,
    observarSessao(cb) { avisarSessao = cb; mudarSessao(lerSessao()); },
    async entrarComGoogle() { mudarSessao({ papel: "chefe" }); },
    async sair() { mudarSessao(null); },
    async situacaoDoNome(nome) { const chave = chaveDoNome(nome); return bd.senhas[chave] ? "usado" : pessoa(chave) ? "esperando" : "livre"; },
    async entrarComNome(nome, senha) {
      const chave = chaveDoNome(nome), p = pessoa(chave);
      if (!p) throw new Aviso("Não achei esse nome. Confira se escreveu igual ao da primeira vez.");
      if (bd.senhas[chave] !== senha) throw new Aviso("Senha errada. Se esqueceu, peça ao chefe uma senha nova.");
      mudarSessao({ papel: "funcionario", id: p.id, versao: p.versao });
    },
    async primeiraVez(nomeDigitado, senha) {
      const nome = arrumarNome(nomeDigitado), chave = chaveDoNome(nome);
      if (senha.length < SENHA_MINIMA) throw new Aviso(`A senha precisa ter pelo menos ${SENHA_MINIMA} letras ou números.`);
      if (bd.senhas[chave]) throw new Aviso("Esse nome já tem dono. Se é você, entre com a sua senha.");
      let p = pessoa(chave);
      if (!p) bd.equipe.push((p = { id: "p" + Date.now(), nome, chave, versao: 1, meses: [] }));
      p.uid = "u" + p.id; p.entrouEm = new Date().toISOString();
      bd.senhas[chave] = senha;
      gravar();
      mudarSessao({ papel: "funcionario", id: p.id, versao: p.versao });
    },
    observarMercado: observar(() => bd.mercado),
    async salvarData(chave, nome) { if (nome) bd.mercado.datas[chave] = nome; else delete bd.mercado.datas[chave]; gravar(); },
    observarEquipe: (cb) => observar(() => bd.equipe)((l) => cb(l.map(comData))),
    async adicionar(nomeDigitado, horario = null) {
      const nome = arrumarNome(nomeDigitado), chave = chaveDoNome(nome);
      if (pessoa(chave)) throw new Aviso(`${nome} já está na equipe.`);
      bd.equipe.push({ id: "p" + Date.now(), nome, chave, versao: 1, uid: null, entrouEm: null, meses: [], horario });
      gravar();
    },
    async editar(f, { nome: digitado, horario }) {
      const nome = arrumarNome(digitado), chave = chaveDoNome(nome), p = bd.equipe.find((x) => x.id === f.id);
      if (!p.uid && chave !== p.chave) {
        if (pessoa(chave)) throw new Aviso(`Já existe ${nome} na equipe.`);
        p.chave = chave;
      }
      Object.assign(p, { nome, horario: horario ?? null });
      gravar();
    },
    async remover(f) {
      bd.equipe = bd.equipe.filter((p) => p.id !== f.id);
      delete bd.senhas[f.chave];
      for (const mes of Object.values(bd.escalas)) delete mes[f.id];
      gravar();
    },
    async trocarSenha(f, senha) {
      const p = pessoa(f.chave);
      p.versao += 1; p.uid = "u" + p.id; bd.senhas[f.chave] = senha;
      gravar();
    },
    observarMes: (mes, cb) => observar(() => bd.escalas[mes] ?? {})(cb),
    observarMeuMes: (mes, id, cb) => observar(() => bd.escalas[mes]?.[id] ?? {})(cb),
    async lerMes(mes, id) { return structuredClone(bd.escalas[mes]?.[id] ?? {}); },
    async salvarDias(mudancas) {
      for (const { id, dias } of mudancas) for (const [iso, dia] of Object.entries(dias)) {
        const doMes = ((bd.escalas[mesDe(iso)] ??= {})[id] ??= {});
        if (dia) doMes[diaDe(iso)] = dia; else delete doMes[diaDe(iso)];
        const p = bd.equipe.find((x) => x.id === id);
        if (p && !p.meses.includes(mesDe(iso))) p.meses.push(mesDe(iso));
      }
      gravar();
    },
  };
}
