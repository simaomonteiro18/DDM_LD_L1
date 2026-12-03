import api from './client';

// Pedidos ao controller de sugestoes do backend (docs/api.md, secao 11)
const BASE = '/sugestoes';

// Orcamento sugerido para o proximo mes (404 se nao houver orcamentos anteriores)
export async function obterOrcamentoSugerido() {
  const res = await api.get(`${BASE}/orcamento`);
  return res.data;
}

// Artigos sugeridos para uma semana do mes (1 a 4)
export async function listarSugestoesCompras(semana) {
  const res = await api.get(`${BASE}/lista-compras`, { params: { semana } });
  return res.data;
}
