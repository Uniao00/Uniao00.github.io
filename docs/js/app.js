// Liga tudo: escolhe o banco, acompanha quem entrou e desenha a tela certa.
import { firebaseConfig } from "./firebase-config.js";
import { h, icone } from "./comum.js";
import { hoje, mesDe, somaDias, somaMeses } from "./datas.js";
import { criarInstalador, telaEntrada } from "./tela-entrada.js";
import { telaFuncionario } from "./tela-funcionario.js";
import { telaEquipe, telaEscala } from "./tela-chefe.js";
import { esquecerVisto } from "./novidades.js";

const params = new URLSearchParams(location.search);
const casa = document.getElementById("app");
const instalar = criarInstalador();
const LINK = location.origin + location.pathname.replace(/index\.html$/, "");

const E = { sessao: undefined, motivo: "", mercado: { datas: {} }, mes: mesDe(hoje()), aba: "escala", escolhida: "", equipe: null, escala: {}, meses: {} };
let dados;
let ouvindo = new Map(); // o que está sendo acompanhado no banco agora: nome → função de parar

/** Liga o que falta acompanhar e desliga o que não serve mais. */
function acompanhar(quero) {
  for (const [nome, parar] of ouvindo) if (!quero[nome]) { parar(); ouvindo.delete(nome); }
  for (const [nome, ligar] of Object.entries(quero)) if (!ouvindo.has(nome)) ouvindo.set(nome, ligar());
}
function reacompanhar() {
  const s = E.sessao, quero = {};
  if (s?.papel === "chefe") {
    quero.equipe = () => dados.observarEquipe((l) => { E.equipe = l.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")); desenhar(); });
    const mes = E.mes;
    quero["todos " + mes] = () => dados.observarMes(mes, (m) => { if (mes === E.mes) { E.escala = m; desenhar(); } });
  } else if (s?.papel === "funcionario") {
    // O mês na tela e também os próximos 45 dias, para achar a próxima folga.
    for (const mes of new Set([E.mes, mesDe(hoje()), somaMeses(mesDe(hoje()), 1), mesDe(somaDias(hoje(), 45))])) {
      quero[`${s.id} ${mes}`] = () => dados.observarMeuMes(mes, s.id, (dias) => { E.meses[mes] = dias; desenhar(); });
    }
  }
  acompanhar(quero);
}

function mudarMes(mes) { E.mes = mes; E.escala = {}; reacompanhar(); desenhar(); }
function irPara(aba, escolhida = E.escolhida) { E.aba = aba; E.escolhida = escolhida; desenhar(); scrollTo(0, 0); }

let marcado = false;
/** Junta vários avisos do banco em um desenho só. */
function desenhar() {
  if (marcado) return;
  marcado = true;
  queueMicrotask(() => { marcado = false; pintar(); });
}

let vistaAnterior = "";
function pintar() {
  const s = E.sessao;
  if (s === undefined) return;
  const foco = document.activeElement?.getAttribute?.("aria-label");
  const vista = [s?.papel, E.aba, E.mes, E.escolhida].join("|");
  const rolagem = vista === vistaAnterior ? casa.querySelector(".quadro")?.scrollLeft : null;
  const pessoas = casa.querySelector(".pessoas")?.scrollLeft;
  vistaAnterior = vista;

  if (!s) {
    // Enquanto a pessoa digita na entrada, um aviso do banco não pode apagar o que ela escreveu.
    const portao = casa.querySelector(".portao");
    if (portao && portao.motivo === E.motivo && [...portao.querySelectorAll("input")].some((i) => i.value)) return;
    const nova = telaEntrada({ dados, motivo: E.motivo, instalar });
    nova.motivo = E.motivo;
    casa.replaceChildren(nova);
    return;
  }
  const chefe = s.papel === "chefe";
  const botaoAba = (aba, nome) => h("button", { type: "button", "aria-current": E.aba === aba ? "page" : null, onclick: () => irPara(aba) }, icone(aba), nome);
  casa.replaceChildren(...[
    dados.demo && h("p", { class: "faixa-demo" }, "Demonstração: os nomes são inventados e nada sai deste aparelho."),
    h("header", { class: "topo" },
      h("div", { class: "logo" }, h("img", { src: "icones/logo-barra.svg", alt: "União", width: "110", height: "44" }), h("span", {}, chefe ? "Escala da equipe" : s.nome)),
      chefe && h("nav", { class: "abas", "aria-label": "Partes do aplicativo" }, botaoAba("escala", "Escala"), botaoAba("equipe", "Equipe")),
      h("button", { type: "button", class: "sair", onclick: () => { esquecerVisto(); dados.sair(); } }, icone("sair"), "Sair")),
    chefe
      ? E.aba === "equipe" ? telaEquipe({ dados, equipe: E.equipe, mercado: E.mercado, link: LINK, escolher: (id) => irPara("escala", id) })
        : telaEscala({ dados, mes: E.mes, equipe: E.equipe, escala: E.escala, mercado: E.mercado, escolhida: E.escolhida, mudarMes, escolher: (id) => irPara("escala", id), irParaEquipe: () => irPara("equipe") })
      : telaFuncionario({ dados, eu: s, mes: E.mes, meses: E.meses, mercado: E.mercado, mudarMes, instalar, redesenhar: desenhar }),
  ].filter(Boolean));

  const q = casa.querySelector(".quadro");
  if (q) {
    const h1 = q.querySelector("thead .hoje"), nome = q.querySelector(".canto");
    q.scrollLeft = rolagem ?? (h1 ? h1.offsetLeft - nome.offsetWidth - 8 : 0);
  }
  if (pessoas) casa.querySelector(".pessoas")?.scrollTo(pessoas, 0);
  if (foco) casa.querySelector(`[aria-label="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
}

async function comecar() {
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  const demo = params.has("demo") || (local && !firebaseConfig && !params.has("emulador"));
  if (!demo && !firebaseConfig && !params.has("emulador")) {
    casa.replaceChildren(h("main", { class: "falha" }, h("h1", {}, "Quase pronto"), h("p", {}, "O aplicativo ainda está sendo ligado ao banco de dados. Volte daqui a pouco."), h("a", { class: "botao forte", href: "?demo" }, "Ver a demonstração")));
    return;
  }
  try {
    dados = await (demo ? import("./dados-demo.js") : import("./dados-firebase.js")).then((m) => m.abrir());
  } catch (e) {
    console.error(e);
    casa.replaceChildren(h("main", { class: "falha" }, h("h1", {}, "Sem conexão"), h("p", {}, "Não deu para abrir o aplicativo. Confira a internet e tente de novo."), h("button", { type: "button", class: "botao forte", onclick: () => location.reload() }, "Tentar de novo")));
    return;
  }
  dados.observarMercado((m) => { E.mercado = m; desenhar(); });
  dados.observarSessao((s, motivo) => {
    if (s?.id !== E.sessao?.id || s?.papel !== E.sessao?.papel) Object.assign(E, { meses: {}, escala: {}, equipe: null, aba: "escala", escolhida: "", mes: mesDe(hoje()) });
    E.sessao = s;
    if (s) E.motivo = ""; else if (motivo) E.motivo = motivo;
    reacompanhar(); desenhar();
  });
  // Virou o dia com o app aberto: o "Hoje" precisa virar junto.
  let dia = hoje();
  const conferirDia = () => { if (hoje() !== dia) { dia = hoje(); reacompanhar(); desenhar(); } };
  setInterval(conferirDia, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) conferirDia(); });
}
comecar();

if ("serviceWorker" in navigator && !params.has("emulador")) navigator.serviceWorker.register("sw.js").catch(console.error);
