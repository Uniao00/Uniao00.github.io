// Peças de tela usadas tanto pelo chefe quanto pelo funcionário: o semáforo do dia e o calendário.
import { h, icone } from "./comum.js";
import { SEMANA_CURTA, SEMANA, TIPO_DE_DATA, conferirHorario, datasDoDia, dataCompleta, diaDe, diaDaSemana, diaVermelho, diasDoMes, duracao, hoje, mesComAno, mesDe, somaMeses } from "./datas.js";

export const TIPOS = { trabalho: "Trabalha", folga: "Folga", ferias: "Férias" };

/** Um círculo com as iniciais da pessoa, para achar cada um mais rápido na lista. */
export const iniciais = (nome, classe = "") => h("span", { class: "iniciais " + classe, "aria-hidden": "true" }, nome.split(" ").filter((p) => /^\p{Lu}/u.test(p)).slice(0, 2).map((p) => p[0]).join(""));

/** As faixas do dia: verde entra, amarelo almoça, vermelho sai. Folga é azul e férias é roxo. */
export function semaforo(dia) {
  if (!dia) return h("div", { class: "semaforo" }, faixa("vazio", "vazio", "Ainda sem horário", null, "O chefe ainda não marcou este dia."));
  if (dia.tipo === "folga") return h("div", { class: "semaforo" }, faixa("folga", "folga", "Folga", null, "Não trabalha neste dia."));
  if (dia.tipo === "ferias") return h("div", { class: "semaforo" }, faixa("ferias", "ferias", "Férias", null, "Não trabalha neste dia."));
  return h("div", { class: "semaforo" },
    faixa("entrada", "entrada", "Entrada", dia.entrada),
    dia.almoco && faixa("almoco", "almoco", "Almoço", [dia.almoco, h("small", {}, " até "), dia.volta]),
    faixa("saida", "saida", "Saída", dia.saida));
}
const faixa = (classe, ico, nome, hora, frase) => h("div", { class: "faixa " + classe },
  icone(ico), h("span", { class: "faixa-nome" }, nome), hora && h("strong", { class: "faixa-hora" }, hora), frase && h("span", { class: "faixa-frase" }, frase));

/** Frase curta de um dia: "08:00 às 17:00", "Folga"… */
export function resumo(dia) {
  if (!dia) return "Sem horário";
  return dia.tipo === "trabalho" ? `${dia.entrada} às ${dia.saida}` : TIPOS[dia.tipo];
}
export function totalDoDia(dia) {
  if (dia?.tipo !== "trabalho") return "";
  const c = conferirHorario(dia);
  return c.erro ? "" : `${duracao(c.trabalho)} de trabalho${c.almoco ? ` e ${duracao(c.almoco)} de almoço` : ", sem almoço"}`;
}

export const listaDeDatas = (iso, doMercado) => datasDoDia(iso, doMercado).map((d) =>
  h("p", { class: "data-especial " + d.tipo }, icone("estrela"), h("b", {}, d.nome), h("span", {}, TIPO_DE_DATA[d.tipo])));

/** Setas para trocar de mês, com o ano sempre à vista. */
export function trocaMes(mes, mudar) {
  const seta = (n, nome, ico) => h("button", { type: "button", class: "redondo", "aria-label": `${nome}: ${mesComAno(somaMeses(mes, n))}`, onclick: () => mudar(somaMeses(mes, n)) }, icone(ico));
  return h("div", { class: "troca-mes" },
    seta(-1, "Mês anterior", "antes"),
    h("h2", { "aria-live": "polite" }, mesComAno(mes)),
    seta(1, "Próximo mês", "depois"),
    mes !== mesDe(hoje()) && h("button", { type: "button", class: "botao pequeno", onclick: () => mudar(mesDe(hoje())) }, "Voltar para hoje"));
}

/** Conteúdo pequeno de um dia, para o calendário e o quadro. */
export function miolo(dia) {
  if (!dia) return h("span", { class: "sem" }, "–");
  if (dia.tipo !== "trabalho") return h("span", { class: "etiqueta" }, TIPOS[dia.tipo]);
  return [h("span", { class: "hora entra" }, dia.entrada), h("span", { class: "hora sai" }, dia.saida)];
}
export const falar = (iso, dia, doMercado) => [dataCompleta(iso), ...datasDoDia(iso, doMercado).map((d) => d.nome), resumo(dia)].join(", ");

export function calendario({ mes, dias, doMercado, aoTocar }) {
  const lista = diasDoMes(mes);
  return h("div", { class: "folhinha" },
    h("div", { class: "folhinha-semana", "aria-hidden": "true" }, SEMANA_CURTA.map((s, i) => h("span", { class: i === 0 ? "vermelho" : "", title: SEMANA[i] }, s))),
    h("div", { class: "folhinha-dias" }, lista.map((iso, i) => {
      const dia = dias[diaDe(iso)], datas = datasDoDia(iso, doMercado);
      return h("button", {
        type: "button", "aria-label": falar(iso, dia, doMercado), onclick: () => aoTocar(iso),
        class: ["dia", dia?.tipo ?? "nada", iso === hoje() && "hoje", iso < hoje() && "passado"].filter(Boolean).join(" "),
        style: i === 0 ? `grid-column:${diaDaSemana(iso) + 1}` : null,
      },
      h("span", { class: "numero" + (diaVermelho(iso, doMercado) ? " vermelho" : "") }, Number(diaDe(iso))),
      datas[0] && h("span", { class: "nome-data " + datas[0].tipo, title: datas.map((d) => d.nome).join(", ") }, datas[0].curto),
      h("span", { class: "miolo" }, miolo(dia)));
    })),
    legenda());
}

export const legenda = () => h("ul", { class: "legenda" },
  h("li", {}, h("i", { class: "entra" }), "Hora que entra"), h("li", {}, h("i", { class: "sai" }), "Hora que sai"),
  h("li", {}, h("i", { class: "folga" }), "Folga"), h("li", {}, h("i", { class: "ferias" }), "Férias"),
  h("li", {}, h("b", { class: "vermelho" }, "25"), "Domingo ou feriado"));

/** Feriados e datas do mês, por extenso. */
export function datasDoMes(mes, doMercado) {
  const linhas = diasDoMes(mes).flatMap((iso) => datasDoDia(iso, doMercado).map((d) => ({ iso, ...d })));
  return h("section", { class: "datas-mes" }, h("h3", {}, "Datas deste mês"),
    linhas.length ? h("ul", {}, linhas.map((d) => h("li", { class: d.tipo },
      h("b", { class: "quando" }, Number(diaDe(d.iso))), h("span", { class: "semana" }, SEMANA_CURTA[diaDaSemana(d.iso)]),
      h("span", { class: "qual" }, d.nome), h("small", {}, TIPO_DE_DATA[d.tipo]))))
      : h("p", { class: "nenhum" }, "Nenhum feriado neste mês."));
}
