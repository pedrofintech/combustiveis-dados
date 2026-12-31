/* ══════════════════════════════════════════════════════════════════════
   taxas-fiscais.mjs  -  repo pedrofintech/combustiveis-dados

   Constantes fiscais partilhadas pelo fiscalidade.mjs e pelo isp-overlay.mjs,
   para deixarem de estar copiadas nos dois ficheiros.

   - ispBase e csr: ver a explicacao no fiscalidade.mjs. So mudam se o
     Orcamento do Estado ou uma portaria alterar a base.

   - carbono: adicionamento sobre as emissoes de CO2 (artigo 92.º-A do CIEC),
     fixado para o ano inteiro. E a taxa que a AT publica ate 30 de novembro,
     em euros por tonelada de CO2, vezes o fator de cada combustivel
     (gasolina 2,271654 e gasoleo 2,474862 por 1000 litros).
       2026: 70,0405 €/t (Oficio Circulado n.º 25086) -> 159,11 e 173,34 €/1000 L
       2027: 78,2859 €/t (Oficio Circulado n.º 25126) -> 177,84 e 193,75 €/1000 L
     A tabela vai por data: o valor do ano novo pode ser acrescentado em
     dezembro e so entra a 1 de janeiro, sem ninguem ter de fazer merge nesse dia.
     ACRESCENTAR A LINHA DE 2028 QUANDO A AT PUBLICAR A TAXA (novembro de 2027).

   - estadoEmVigor: o isp-estado.json pode trazer um bloco "seguinte" com a
     portaria ja publicada que so entra em vigor numa data futura. A partir
     dessa data (hora de Lisboa) e esse bloco que vale.
   ══════════════════════════════════════════════════════════════════════ */

export const IVA = 0.23;

const BASE = {
  gasolina: { ispBase: 0.49752, csr: 0.087 },
  gasoleo:  { ispBase: 0.36160, csr: 0.111 }
};

const CARBONO = [
  { desde: "2026-01-01", gasolina: 0.15911, gasoleo: 0.17334 },
  { desde: "2027-01-01", gasolina: 0.17784, gasoleo: 0.19375 }
];

export function hojeLisboa() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" });
}

/* Taxas em vigor numa data (AAAA-MM-DD): { gasolina: { ispBase, csr, carbono }, gasoleo: {...} } */
export function taxasEm(data) {
  let c = CARBONO[0];
  for (const linha of CARBONO) if (linha.desde <= data) c = linha;
  return {
    gasolina: { ...BASE.gasolina, carbono: c.gasolina },
    gasoleo:  { ...BASE.gasoleo,  carbono: c.gasoleo }
  };
}

/* Estado do ISP em vigor numa data: o bloco "seguinte" substitui o atual a partir do seu "desde". */
export function estadoEmVigor(estado, data) {
  const s = estado && estado.seguinte;
  const valido = s && /^\d{4}-\d{2}-\d{2}$/.test(String(s.desde || "")) && Number.isFinite(s.gasoleo) && Number.isFinite(s.gasolina);
  if (valido && s.desde <= data && s.desde > (estado.desde || "")) return { ...s };
  return estado;
}
