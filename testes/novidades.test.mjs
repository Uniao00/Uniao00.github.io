import test from "node:test";
import assert from "node:assert/strict";
import { comparar } from "../docs/js/novidades.js";

const T = (entrada, saida) => ({ tipo: "trabalho", entrada, saida }), F = { tipo: "folga" };

test("mês que saiu agora é novidade; mês nunca visto fica quieto", () => {
  assert.deepEqual(comparar({ "2027-01": {} }, { "2027-01": { "02": F } }, "2026-12-26"), { novos: ["2027-01"], dias: [] });
  assert.deepEqual(comparar({}, { "2027-01": { "02": F } }, "2026-12-26"), { novos: [], dias: [] });
});
test("mostra o antes e o agora, só de hoje em diante", () => {
  const visto = { "2027-01": { "04": F, "05": F, "06": T("08:00", "17:00"), "07": F } };
  const agora = { "2027-01": { "04": T("08:00", "17:00"), "05": F, "06": T("09:00", "17:00") } };
  assert.deepEqual(comparar(visto, agora, "2027-01-05").dias, [
    { iso: "2027-01-06", antes: T("08:00", "17:00"), agora: T("09:00", "17:00") },
    { iso: "2027-01-07", antes: F, agora: undefined },
  ]);
});
