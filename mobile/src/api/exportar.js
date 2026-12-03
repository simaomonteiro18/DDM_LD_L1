import api from './client';

const BOM = '﻿';

// CSV das compras fechadas do utilizador autenticado (docs/api.md, GET /api/compras/exportar).
// Devolve o texto tal como vem, com o BOM UTF-8 para o Excel mostrar bem os acentos.
export async function exportarComprasFechadas() {
  const res = await api.get('/compras/exportar', { responseType: 'text' });
  const texto = typeof res.data === 'string' ? res.data : String(res.data ?? '');
  // Se o BOM se perder pelo caminho, volta a ser posto
  return texto.startsWith(BOM) ? texto : BOM + texto;
}

// true se o CSV so tiver a linha do cabecalho (sem compras fechadas)
export function soTemCabecalho(texto) {
  const linhas = texto.replace(BOM, '').split(/\r?\n/).filter((linha) => linha.trim() !== '');
  return linhas.length <= 1;
}
