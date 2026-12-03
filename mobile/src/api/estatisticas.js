import api from './client';

// Pedidos ao controller de estatisticas do backend (docs/api.md, secao 10)
const BASE = '/estatisticas';

// Orcamento, total de compras e diferenca de cada um dos 12 meses do ano
export async function listarMeses(ano) {
  const res = await api.get(`${BASE}/meses`, { params: ano ? { ano } : {} });
  return res.data;
}

// Compras fechadas com a percentagem de itens previstos e nao previstos
export async function listarComprasFechadas() {
  const res = await api.get(`${BASE}/compras-fechadas`);
  return res.data;
}
