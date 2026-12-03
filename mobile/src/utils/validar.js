// Validacoes dos campos dos itens de compra, iguais as regras do backend

// "3" -> 3; null se nao for um inteiro maior que zero
export function lerQuantidade(texto) {
  const limpo = String(texto ?? '').trim();
  if (!/^\d+$/.test(limpo) || Number(limpo) <= 0) return null;
  return Number(limpo);
}

// "1,99" ou "1.99" -> 1.99; null se for negativo, tiver mais de 8 algarismos inteiros ou mais de 2 casas
export function lerPreco(texto) {
  const limpo = String(texto ?? '').trim();
  if (!/^\d{1,8}([.,]\d{1,2})?$/.test(limpo)) return null;
  return Number(limpo.replace(',', '.'));
}

// 1.5 -> "1,50", para preencher o campo do preco
export function precoParaTexto(valor) {
  if (valor === null || valor === undefined) return '';
  return Number(valor).toFixed(2).replace('.', ',');
}

export const ERRO_QUANTIDADE_ADQUIRIDA = 'A quantidade adquirida tem de ser um número inteiro maior que zero.';
// URL da imagem de um artigo: vazio, http(s)://... ou /imagens/... (servida pelo backend), sem espacos (igual ao backend)
export function urlImagemValido(texto) {
  return /^(https?:\/\/\S+|\/imagens\/\S+)?$/i.test(String(texto ?? '').trim());
}

export const ERRO_URL_IMAGEM = 'O URL da imagem tem de começar por http://, https:// ou /imagens/.';
export const ERRO_PRECO = 'Indica um preço unitário válido, não negativo, com no máximo 8 algarismos inteiros e 2 casas decimais (ex.: 1,99).';
