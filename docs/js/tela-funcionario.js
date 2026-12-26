// O que o funcionário vê: só a própria escala, sem nenhum botão de mudar.
import { formulario, h, icone, janela, recado } from "./comum.js";
import { SEMANA_CURTA, dataCompleta, dataLonga, diaDaSemana, datasDoDia, diaDe, diaVermelho, hoje, mesDe, somaDias } from "./datas.js";
import { escolhaDeFoto, rosto } from "./foto.js";
import { calendario, datasDoMes, listaDeDatas, resumo, semaforo, totalDoDia, trocaMes } from "./pecas.js";

const mudarFoto = (dados, eu) => janela("Minha foto", (fechar) => {
  const foto = escolhaDeFoto(eu);
  return formulario({}, [h("p", { class: "dica" }, "Só você e os administradores veem."), foto.el, h("i", { "data-erro": "" }), h("div", { class: "botoes" }, h("button", { class: "botao forte" }, "Salvar"))],
    async () => { await dados.salvarFoto(eu.id, foto.ler()); fechar(); recado("Foto salva."); });
});

export function telaFuncionario({ dados, eu, mes, meses, mercado, mudarMes, instalar }) {
  const h0 = hoje(), datas = mercado.datas;
  const diaDa = (iso) => meses[mesDe(iso)]?.[diaDe(iso)];
  const pronto = meses[mesDe(h0)] !== undefined;
  const proximos = Array.from({ length: 6 }, (_, i) => somaDias(h0, i + 1));
  const folga = Array.from({ length: 45 }, (_, i) => somaDias(h0, i + 1)).find((iso) => ["folga", "ferias"].includes(diaDa(iso)?.tipo));
  const quando = (iso) => (iso === somaDias(h0, 1) ? "Amanhã" : dataLonga(iso));

  const ver = (iso) => janela(dataLonga(iso), () => [listaDeDatas(iso, datas), semaforo(diaDa(iso)), h("p", { class: "total" }, totalDoDia(diaDa(iso)))], { subtitulo: iso.slice(0, 4) });

  return h("main", { class: "minha" },
    h("section", { class: "agora" },
      h("div", { class: "placa" },
        h("header", {}, h("div", {}, h("h1", {}, "Hoje"), h("p", {}, dataCompleta(h0))), h("button", { type: "button", class: "abrir-foto", "aria-label": eu.foto ? "Mudar minha foto" : "Colocar minha foto", onclick: () => mudarFoto(dados, eu) }, rosto(eu, "medio"), h("span", {}, icone("camera")))),
        listaDeDatas(h0, datas),
        pronto ? semaforo(diaDa(h0)) : h("p", { class: "carregando" }, "Abrindo sua escala…"),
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
      h("p", { class: "dica" }, `${eu.nome.split(" ")[0]}, toque em um dia para ver o horário do almoço.`),
      datasDoMes(mes, datas)));
}
