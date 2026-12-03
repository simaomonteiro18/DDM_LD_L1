import api from './client';

// Pedidos aos controllers de compras e de itens de compra (docs/api.md, secoes 8 e 9)
const BASE = '/compras';

// fechada: true (so fechadas), false (so abertas) ou undefined (todas)
export async function listarCompras(fechada) {
  const res = await api.get(BASE, { params: fechada === undefined ? {} : { fechada } });
  return res.data;
}

export async function obterCompra(id) {
  const res = await api.get(`${BASE}/${id}`);
  return res.data;
}

export async function criarCompra({ nome }) {
  const res = await api.post(BASE, { nome });
  return res.data;
}

export async function atualizarCompra(id, { nome }) {
  const res = await api.put(`${BASE}/${id}`, { nome });
  return res.data;
}

// So uma compra aberta pode ser apagada (409 numa fechada); apaga tambem os itens
export async function apagarCompra(id) {
  await api.delete(`${BASE}/${id}`);
}

export async function fecharCompra(id) {
  const res = await api.post(`${BASE}/${id}/fechar`);
  return res.data;
}

// Cria uma compra nova, aberta, com os artigos de uma compra fechada (devolve a compra nova)
export async function repetirCompra(id) {
  const res = await api.post(`${BASE}/${id}/repetir`);
  return res.data;
}

export async function listarItens(idCompra) {
  const res = await api.get(`${BASE}/${idCompra}/itens`);
  return res.data;
}

export async function adicionarItemPrevisto(idCompra, { idArtigo, quantidadePrevista }) {
  const res = await api.post(`${BASE}/${idCompra}/itens/previstos`, { idArtigo, quantidadePrevista });
  return res.data;
}

// Um nao previsto entra ja adquirido; observacoes e opcional
export async function adicionarItemNaoPrevisto(idCompra, { idArtigo, quantidadeAdquirida, precoUnitario, observacoes }) {
  const res = await api.post(`${BASE}/${idCompra}/itens/nao-previstos`, {
    idArtigo, quantidadeAdquirida, precoUnitario, observacoes,
  });
  return res.data;
}

// O PUT substitui o item todo: num previsto ja adquirido e preciso reenviar
// quantidadeAdquirida e precoUnitario, senao volta a ficar por adquirir
export async function atualizarItem(idCompra, idItem, dados) {
  const res = await api.put(`${BASE}/${idCompra}/itens/${idItem}`, dados);
  return res.data;
}

export async function apagarItem(idCompra, idItem) {
  await api.delete(`${BASE}/${idCompra}/itens/${idItem}`);
}
