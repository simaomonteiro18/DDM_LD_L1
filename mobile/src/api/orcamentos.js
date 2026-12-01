import api from './client';

// Pedidos ao OrcamentoController do backend (/api/orcamentos)
const BASE = '/orcamentos';

export async function listarOrcamentos() {
  const res = await api.get(BASE);
  return res.data;
}

// Orcamento do mes atual, quanto ja foi gasto e quanto resta (404 se nao houver orcamento)
export async function obterOrcamentoDisponivel() {
  const res = await api.get(`${BASE}/disponivel`);
  return res.data;
}

export async function criarOrcamento(dados) {
  const res = await api.post(BASE, dados);
  return res.data;
}

export async function atualizarOrcamento(id, dados) {
  const res = await api.put(`${BASE}/${id}`, dados);
  return res.data;
}

export async function apagarOrcamento(id) {
  await api.delete(`${BASE}/${id}`);
}
