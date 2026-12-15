/** Um pedaço de documento oficial, com tudo que é preciso para citá-lo. */
export type Trecho = {
  id: string;
  fonteId: string;
  /** Nome do documento, ex.: "CLT (Decreto-Lei 5.452/1943)". */
  documento: string;
  /** Hierarquia: 1 Constituição > 2 Leis > 3 Decretos > 4 Portarias/IN > 5 Manuais eSocial. */
  nivel: number;
  /** Onde no documento: "Art. 130" ou "página 42". */
  local: string;
  texto: string;
  link: string;
  /** Data (AAAA-MM-DD) em que a versão foi baixada do site oficial. */
  baixadoEm: string;
  observacao?: string;
};
