// Rodar com: node --test testes/datas.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as D from "../docs/js/datas.js";

const nomes = (iso, extra) => D.datasDoDia(iso, extra).map((d) => d.nome);

test("feriados fixos", () => {
  assert.deepEqual(nomes("2026-12-25"), ["Natal"]);
  assert.deepEqual(nomes("2027-01-01"), ["Ano Novo"]);
  assert.deepEqual(nomes("2026-11-20"), ["Dia da Consciência Negra"]);
  assert.deepEqual(nomes("2026-12-26"), []);
});

test("Páscoa e as datas que dependem dela", () => {
  const conhecidas = { 2024: "2024-03-31", 2025: "2025-04-20", 2026: "2026-04-05", 2027: "2027-03-28", 2028: "2028-04-16", 2029: "2029-04-01", 2030: "2030-04-21", 2038: "2038-04-25" };
  for (const [ano, iso] of Object.entries(conhecidas)) assert.equal(D.pascoa(Number(ano)), iso);
  assert.deepEqual(nomes("2027-02-09"), ["Carnaval"]);
  assert.deepEqual(nomes("2027-03-26"), ["Sexta-feira Santa"]);
  assert.deepEqual(nomes("2027-05-27"), ["Corpus Christi"]);
});

test("datas que mudam de dia todo ano", () => {
  assert.deepEqual(nomes("2026-05-10"), ["Dia das Mães"]);
  assert.deepEqual(nomes("2027-05-09"), ["Dia das Mães"]);
  assert.deepEqual(nomes("2026-08-09"), ["Dia dos Pais"]);
  assert.deepEqual(nomes("2026-11-27"), ["Black Friday"]);
});

test("datas do mercado: todo ano ou só uma vez", () => {
  const extra = { "07-09": "9 de Julho", "2027-03-02": "Balanço" };
  assert.deepEqual(nomes("2027-07-09", extra), ["9 de Julho"]);
  assert.deepEqual(nomes("2031-07-09", extra), ["9 de Julho"]);
  assert.deepEqual(nomes("2027-03-02", extra), ["Balanço"]);
  assert.deepEqual(nomes("2028-03-02", extra), []);
  assert.equal(D.diaVermelho("2027-07-09", extra), true);
});

test("calendário: meses, anos e bissexto", () => {
  assert.equal(D.diasDoMes("2028-02").length, 29);
  assert.equal(D.diasDoMes("2027-02").length, 28);
  assert.equal(D.somaMeses("2026-12", 1), "2027-01");
  assert.equal(D.somaMeses("2027-01", -1), "2026-12");
  assert.equal(D.somaDias("2026-12-31", 1), "2027-01-01");
  assert.equal(D.dataCompleta("2026-12-25"), "Sexta-feira, 25 de dezembro de 2026");
  assert.equal(D.intervalo("2026-12-30", "2027-01-02").length, 4);
});

test("horários", () => {
  assert.deepEqual(D.conferirHorario({ entrada: "08:00", almoco: "12:00", volta: "13:00", saida: "17:00" }), { trabalho: 480, almoco: 60 });
  assert.deepEqual(D.conferirHorario({ entrada: "08:00", saida: "12:00" }), { trabalho: 240, almoco: 0 });
  assert.deepEqual(D.conferirHorario({ entrada: "22:00", almoco: "02:00", volta: "03:00", saida: "06:20" }), { trabalho: 440, almoco: 60 });
  assert.ok(D.conferirHorario({ entrada: "08:00", almoco: "18:00", volta: "19:00", saida: "17:00" }).erro);
  assert.ok(D.conferirHorario({ entrada: "08:00", almoco: "12:00", volta: "", saida: "17:00" }).erro);
  assert.ok(D.conferirHorario({ entrada: "17:00", saida: "16:00" }).erro);
  assert.ok(D.conferirHorario({ entrada: "", saida: "16:00" }).erro);
});

test("nomes: acento e maiúscula não criam outra pessoa", () => {
  assert.equal(D.chaveDoNome("João  Silva "), "joao-silva");
  assert.equal(D.chaveDoNome("joao silva"), "joao-silva");
  assert.equal(D.arrumarNome("  maria da  conceição"), "Maria da Conceição");
});
