// O que o funcionário vê: só a própria escala, sem nenhum botão de mudar.
import { h, icone, janela } from "./comum.js";
import { marcarVisto, novidades } from "./novidades.js";
import { SEMANA_CURTA, dataCompleta, dataLonga, diaDaSemana, datasDoDia, diaDe, diaVermelho, hoje, mesDe, nomeDoMes, somaDias } from "./datas.js";
import { calendario, datasDoMes, listaDeDatas, resumo, semaforo, totalDoDia, trocaMes } from "./pecas.js";

export function telaFuncionario({ dados, eu, mes, meses, mercado, mudarMes, instalar, redesenhar }) {
  const h0 = hoje(), datas = mercado.datas;
  const diaDa = (iso) => meses[mesDe(iso)]?.[diaDe(iso)];
  const pronto = meses[mesDe(h0)] !== undefined;
  const proximos = Array.from({ length: 6 }, (_, i) => somaDias(h0, i + 1));
  const folga = Array.from({ length: 45 }, (_, i) => somaDias(h0, i + 1)).find((iso) => ["folga", "ferias"].includes(diaDa(iso)?.tipo));
  // A escala do mês que vem já saiu e hoje ainda não tem nada: mostra onde ela começa.
  const comeca = !diaDa(h0) && Array.from({ length: 45 }, (_, i) => somaDias(h0, i + 1)).find((iso) => diaDa(iso));
  const quando = (iso) => (iso === somaDias(h0, 1) ? "Amanhã" : dataLonga(iso));

  const ver = (iso) => janela(dataLonga(iso), () => [listaDeDatas(iso, datas), semaforo(diaDa(iso)), h("p", { class: "total" }, totalDoDia(diaDa(iso)))], { subtitulo: iso.slice(0, 4) });

  const n = novidades(eu.id, meses, h0), dizer = (d) => (d ? resumo(d) + (d.almoco ? `, intervalo ${d.almoco} às ${d.volta}` : "") : "sem horário");
  const mudou = n.novos.length + n.dias.length > 0 && h("section", { class: "mudou", role: "status" },
    h("h2", {}, icone("sino"), n.dias.length ? "Sua escala mudou" : "Saiu escala nova"),
    n.novos.map((m) => h("p", {}, "A escala de ", h("b", {}, nomeDoMes(m).toLowerCase()), " está pronta.")),
    n.dias.length > 0 && h("ul", {}, n.dias.slice(0, 5).map((d) => h("li", {}, h("b", {}, quando(d.iso)), h("span", {}, "Agora: ", h("b", {}, dizer(d.agora))), h("span", { class: "era" }, "Antes: " + dizer(d.antes))))),
    n.dias.length > 5 && h("p", {}, `E mais ${n.dias.length - 5} ${n.dias.length === 6 ? "dia" : "dias"}. Veja no calendário.`),
    h("button", { type: "button", class: "botao", onclick: () => { marcarVisto(eu.id, meses); redesenhar(); } }, "Entendi"));

  return h("main", { class: "minha" },
    h("section", { class: "agora" },
      mudou,
      h("div", { class: "placa" },
        h("header", {}, h("div", {}, h("h1", {}, "Hoje"), h("p", {}, dataCompleta(h0)))),
        listaDeDatas(h0, datas),
        pronto ? semaforo(diaDa(h0)) : h("p", { class: "carregando" }, "Abrindo sua escala…"),
        comeca && mesDe(comeca) !== mesDe(h0) && h("div", { class: "comeca" }, h("p", {}, "A sua escala de ", h("b", {}, nomeDoMes(mesDe(comeca)).toLowerCase()), " já está pronta."),
          mes !== mesDe(comeca) && h("button", { type: "button", class: "botao forte", onclick: () => { mudarMes(mesDe(comeca)); document.querySelector(".mes")?.scrollIntoView(); } }, icone("escala"), "Ver " + nomeDoMes(mesDe(comeca)).toLowerCase())),
        totalDoDia(diaDa(h0)) && h("p", { class: "total" }, totalDoDia(diaDa(h0)))),
      folga && h("p", { class: "proxima-folga" }, icone(diaDa(folga).tipo), h("span", {}, diaDa(folga).tipo === "ferias" ? "Suas férias" : "Sua próxima folga"), h("b", {}, quando(folga))),
      h("section", { class: "proximos" }, h("h2", {}, "Próximos dias"),
        h("ul", {}, proximos.map((iso) => {
          const d = diaDa(iso), especiais = datasDoDia(iso, datas);
          return h("li", {}, h("button", { type: "button", onclick: () => ver(iso) },
            h("span", { class: "quando" + (diaVermelho(iso, datas) ? " vermelho" : "") }, h("b", {}, Number(diaDe(iso))), SEMANA_CURTA[diaDaSemana(iso)]),
            h("span", { class: "oque" }, especiais.map((e) => h("small", {}, e.nome)),
              d?.tipo === "trabalho" ? h("span", { class: "vai" }, h("span", { class: "entra" }, d.entrada), " às ", h("span", { class: "sai" }, d.saida)) : h("span", { class: "etiqueta " + (d?.tipo ?? "nada") }, resumo(d)))));
        }))),
      instalar()),
    h("section", { class: "mes" },
      trocaMes(mes, mudarMes),
      calendario({ mes, dias: meses[mes] ?? {}, doMercado: datas, aoTocar: ver }),
      h("p", { class: "dica" }, `${eu.nome.split(" ")[0]}, toque em um dia para ver o horário do intervalo.`),
      datasDoMes(mes, datas)));
}
