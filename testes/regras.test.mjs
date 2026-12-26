import test, { before, after, beforeEach } from "node:test";
import fs from "node:fs";
import { initializeTestEnvironment, assertFails as nega, assertSucceeds as deixa } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, writeBatch } from "firebase/firestore";
let amb;
const google = (email, extra = {}) => amb.authenticatedContext("g-" + email, { email, email_verified: true, firebase: { sign_in_provider: "google.com" }, ...extra }).firestore();
const func = (uid, chave, versao = 1) => amb.authenticatedContext(uid, { email: `${chave}.${versao}@escala.invalid`, email_verified: false, firebase: { sign_in_provider: "password" } }).firestore();
const chefe = () => google("chefe@teste.test"), fora = () => amb.unauthenticatedContext().firestore();
const FOTO = "data:image/jpeg;base64,/9j/4AAQ";
const ficha = (uid, chave, mais = {}) => ({ nome: chave, chave, uid, versao: 1, meses: [], ...mais });
async function entrar(db, uid, id, chave, { f = {}, n = {} } = {}) { const l = writeBatch(db); l.set(doc(db, "funcionarios", id), ficha(uid, chave, f)); l.set(doc(db, "nomes", chave), { funcionarioId: id, versao: 1, usado: true, ...n }); await l.commit(); }
const semear = (fn) => amb.withSecurityRulesDisabled((c) => fn(c.firestore()));
before(async () => { amb = await initializeTestEnvironment({ projectId: "demo-regras", firestore: { host: "127.0.0.1", port: 8080, rules: fs.readFileSync(new URL("../firestore.rules", import.meta.url), "utf8").replace("[ADMINISTRADORES]", "['chefe@teste.test', 'dono@teste.test']") } }); });
after(() => amb.cleanup());
beforeEach(async () => {
  await amb.clearFirestore();
  await semear(async (db) => {
    for (const [id, chave, uid] of [["a", "ana-souza", "uA"], ["b", "beto-lima", "uB"], ["c", "cris-reis", null]]) {
      await setDoc(doc(db, "funcionarios", id), ficha(uid, chave)); await setDoc(doc(db, "nomes", chave), { funcionarioId: id, versao: 1, usado: !!uid });
      await setDoc(doc(db, "escalas/2026-12/pessoas", id), { dias: { "01": { tipo: "folga" } } });
    }
    await setDoc(doc(db, "config/mercado"), { nome: "M", datas: {} });
  });
});
test("quem não entrou só vê o nome do mercado e se um nome existe", async () => {
  const db = fora();
  await deixa(getDoc(doc(db, "config/mercado"))); await deixa(getDoc(doc(db, "nomes/ana-souza"))); await deixa(getDoc(doc(db, "nomes/ninguem-aqui")));
  await nega(getDocs(collection(db, "nomes"))); await nega(getDoc(doc(db, "funcionarios/a"))); await nega(getDocs(collection(db, "funcionarios")));
  await nega(getDoc(doc(db, "escalas/2026-12/pessoas/a"))); await nega(setDoc(doc(db, "config/mercado"), { nome: "X" })); await nega(getDoc(doc(db, "config/acesso")));
});
test("administrador vê e muda tudo", async () => {
  const db = chefe();
  await deixa(getDoc(doc(db, "config/acesso"))); await deixa(getDocs(collection(db, "funcionarios"))); await deixa(getDocs(collection(db, "escalas/2026-12/pessoas")));
  await deixa(setDoc(doc(db, "escalas/2027-01/pessoas/a"), { dias: { "01": { tipo: "folga" } } })); await deixa(setDoc(doc(db, "config/mercado"), { nome: "Novo", datas: {} })); await deixa(deleteDoc(doc(db, "funcionarios/a")));
  await deixa(getDoc(doc(google("dono@teste.test"), "config/acesso")));
});
test("ninguém se passa por administrador", async () => {
  const outros = [google("intruso@teste.test"), google("chefe@teste.test", { email_verified: false }), google("chefe@teste.test", { firebase: { sign_in_provider: "password" } })];
  for (const db of outros) { await nega(getDoc(doc(db, "config/acesso"))); await nega(getDocs(collection(db, "funcionarios"))); await nega(setDoc(doc(db, "escalas/2026-12/pessoas/a"), { dias: {} })); }
});
test("funcionário vê só o que é dele", async () => {
  const db = func("uA", "ana-souza");
  await deixa(getDoc(doc(db, "funcionarios/a"))); await deixa(getDocs(query(collection(db, "funcionarios"), where("uid", "==", "uA")))); await deixa(getDoc(doc(db, "escalas/2026-12/pessoas/a"))); await deixa(getDoc(doc(db, "escalas/2031-05/pessoas/a")));
  await nega(getDoc(doc(db, "funcionarios/b"))); await nega(getDoc(doc(db, "escalas/2026-12/pessoas/b"))); await nega(getDocs(collection(db, "funcionarios"))); await nega(getDocs(collection(db, "escalas/2026-12/pessoas"))); await nega(getDoc(doc(db, "config/acesso")));
});
test("funcionário não muda escala, nome nem nada além da foto", async () => {
  const db = func("uA", "ana-souza");
  await nega(setDoc(doc(db, "escalas/2026-12/pessoas/a"), { dias: {} })); await nega(updateDoc(doc(db, "escalas/2026-12/pessoas/a"), { "dias.01": { tipo: "ferias" } })); await nega(deleteDoc(doc(db, "escalas/2026-12/pessoas/a")));
  await nega(updateDoc(doc(db, "funcionarios/a"), { nome: "Chefe" })); await nega(updateDoc(doc(db, "funcionarios/a"), { uid: "x" })); await nega(deleteDoc(doc(db, "funcionarios/a"))); await nega(updateDoc(doc(db, "nomes/ana-souza"), { usado: false }));
  await deixa(updateDoc(doc(db, "funcionarios/a"), { foto: FOTO })); await nega(updateDoc(doc(db, "funcionarios/b"), { foto: FOTO }));
  await nega(updateDoc(doc(db, "funcionarios/a"), { foto: "javascript:alert(1)" })); await nega(updateDoc(doc(db, "funcionarios/a"), { foto: "data:image/jpeg;base64," + "A".repeat(90000) })); await nega(updateDoc(doc(db, "funcionarios/a"), { foto: FOTO, nome: "X" }));
});
test("primeira vez: cada um cria só a própria entrada", async () => {
  await deixa(entrar(func("uD", "davi-luz"), "uD", "d", "davi-luz")); await deixa(entrar(func("uE", "eva-paz"), "uE", "e", "eva-paz", { f: { foto: FOTO } }));
  await nega(entrar(func("uD", "davi-luz"), "uD", "d2", "davi-luz")); // não cria duas fichas
  await nega(entrar(func("uF", "fabio-sa"), "uF", "f", "outro-nome")); await nega(entrar(func("uF", "fabio-sa"), "uX", "f", "fabio-sa"));
  await nega(setDoc(doc(func("uF", "fabio-sa"), "funcionarios/f"), ficha("uF", "fabio-sa"))); // ficha sem o nome junto
  await nega(entrar(func("uF", "fabio-sa"), "uF", "f", "fabio-sa", { f: { chefe: true } })); await nega(entrar(func("uF", "fabio-sa"), "uF", "a", "fabio-sa")); await nega(entrar(fora(), "uF", "f", "fabio-sa"));
});
test("assumir um nome que o chefe já colocou", async () => {
  const assumir = (db, uid, id, chave, mais = {}) => { const l = writeBatch(db); l.update(doc(db, "funcionarios", id), { uid, ...mais }); l.set(doc(db, "nomes", chave), { funcionarioId: id, versao: 1, usado: true }); return l.commit(); };
  await nega(assumir(func("uZ", "outro-nome"), "uZ", "c", "cris-reis")); await nega(assumir(func("uC", "cris-reis"), "uC", "c", "cris-reis", { nome: "X" })); await nega(assumir(func("uC", "cris-reis", 2), "uC", "c", "cris-reis"));
  await nega(assumir(func("uC", "cris-reis"), "uC", "a", "ana-souza")); // nome que já tem dono
  await deixa(assumir(func("uC", "cris-reis"), "uC", "c", "cris-reis"));
  await nega(assumir(func("uC2", "cris-reis"), "uC2", "c", "cris-reis"));
});
test("depois da senha nova, a entrada antiga não vê mais nada", async () => {
  await semear(async (db) => { await updateDoc(doc(db, "funcionarios/a"), { uid: "uA2", versao: 2 }); await updateDoc(doc(db, "nomes/ana-souza"), { versao: 2 }); });
  await nega(getDoc(doc(func("uA", "ana-souza"), "escalas/2026-12/pessoas/a"))); await deixa(getDoc(doc(func("uA2", "ana-souza", 2), "escalas/2026-12/pessoas/a")));
});
