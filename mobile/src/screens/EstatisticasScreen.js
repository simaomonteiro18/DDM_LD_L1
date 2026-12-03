import { useCallback, useRef, useState } from 'react';
import {
  View, Text, Pressable, ScrollView, ActivityIndicator, RefreshControl, StyleSheet,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { listarMeses, listarComprasFechadas } from '../api/estatisticas';
import { mensagemDeErro } from '../api/client';
import { nomeDoMes, formatarEuro, formatarDataHora } from '../utils/formatar';
import SugestoesSeparador from '../components/SugestoesSeparador';
import { cores, sombra } from '../tema';

const SEPARADORES = [
  { id: 'resumo', titulo: 'Resumo' },
  { id: 'sugestoes', titulo: 'Sugestões' },
];

// Limites aceites pelo backend para o ano
const ANO_MIN = 2000;
const ANO_MAX = 2100;

// Separador Estatisticas (formulario i, regra 20): Resumo (20a e 20b) e Sugestoes (20c)
export default function EstatisticasScreen() {
  const insets = useSafeAreaInsets();
  const [separador, setSeparador] = useState('resumo');

  return (
    <View style={s.ecra}>
      <View style={[s.cabecalho, { paddingTop: insets.top + 24 }]}>
        <Text style={s.titulo}>Estatísticas</Text>
      </View>

      <View style={s.filtro} accessibilityRole="tablist">
        {SEPARADORES.map((opcao) => {
          const ativo = opcao.id === separador;
          return (
            <Pressable
              key={opcao.id}
              style={[s.opcao, ativo && s.opcaoAtiva]}
              onPress={() => setSeparador(opcao.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: ativo }}
            >
              <Text style={[s.opcaoTexto, ativo && s.opcaoTextoAtiva]}>{opcao.titulo}</Text>
            </Pressable>
          );
        })}
      </View>

      {separador === 'resumo' ? (
        <Resumo />
      ) : (
        // O componente das sugestoes tem o seu proprio ScrollView
        <View style={s.sugestoes}>
          <SugestoesSeparador />
        </View>
      )}
    </View>
  );
}

// Separador Resumo: orcamento por mes e compras fechadas, cada um com o seu erro
function Resumo() {
  const [ano, setAno] = useState(() => new Date().getFullYear());
  const [meses, setMeses] = useState([]);
  const [erroMeses, setErroMeses] = useState('');
  const [aCarregarMeses, setACarregarMeses] = useState(true);

  const [compras, setCompras] = useState([]);
  const [erroCompras, setErroCompras] = useState('');
  const [aCarregarCompras, setACarregarCompras] = useState(true);

  const [aAtualizar, setAAtualizar] = useState(false);
  // Ignora respostas de um ano que ja nao esta escolhido
  const anoPedido = useRef(null);

  const carregarMeses = useCallback(async (anoEscolhido) => {
    anoPedido.current = anoEscolhido;
    try {
      const dados = await listarMeses(anoEscolhido);
      if (anoPedido.current !== anoEscolhido) return;
      setMeses(Array.isArray(dados) ? dados : []);
      setErroMeses('');
    } catch (e) {
      if (anoPedido.current !== anoEscolhido) return;
      setErroMeses(mensagemDeErro(e, 'Não foi possível carregar o orçamento por mês.'));
    } finally {
      if (anoPedido.current === anoEscolhido) setACarregarMeses(false);
    }
  }, []);

  const carregarCompras = useCallback(async () => {
    try {
      const dados = await listarComprasFechadas();
      setCompras(Array.isArray(dados) ? dados : []);
      setErroCompras('');
    } catch (e) {
      setErroCompras(mensagemDeErro(e, 'Não foi possível carregar as compras fechadas.'));
    } finally {
      setACarregarCompras(false);
    }
  }, []);

  const carregarTudo = useCallback(async (anoEscolhido) => {
    await Promise.all([carregarMeses(anoEscolhido), carregarCompras()]);
    setAAtualizar(false);
  }, [carregarMeses, carregarCompras]);

  // Recarrega sempre que se volta ao separador
  useFocusEffect(useCallback(() => { carregarTudo(ano); }, [carregarTudo, ano]));

  function mudarAno(delta) {
    const novo = Math.min(ANO_MAX, Math.max(ANO_MIN, ano + delta));
    if (novo === ano) return;
    setACarregarMeses(true);
    setAno(novo);
  }

  function atualizar() {
    setAAtualizar(true);
    carregarTudo(ano);
  }

  return (
    <ScrollView
      style={s.fundo}
      contentContainerStyle={s.conteudo}
      refreshControl={<RefreshControl refreshing={aAtualizar} onRefresh={atualizar} colors={[cores.primaria]} />}
    >
      {/* Regra 20a: orcamento, compras e diferenca de cada mes */}
      <View style={s.linhaSeccao}>
        <Text style={s.seccao}>Orçamento por mês</Text>
        <View style={s.seletorAno}>
          <Pressable
            style={({ pressed }) => [s.seta, pressed && s.premido]}
            onPress={() => mudarAno(-1)}
            disabled={ano <= ANO_MIN}
            accessibilityRole="button"
            accessibilityLabel="Ano anterior"
          >
            <Ionicons name="chevron-back" size={22} color={cores.primaria} />
          </Pressable>
          <Text style={s.ano}>{ano}</Text>
          <Pressable
            style={({ pressed }) => [s.seta, pressed && s.premido]}
            onPress={() => mudarAno(1)}
            disabled={ano >= ANO_MAX}
            accessibilityRole="button"
            accessibilityLabel="Ano seguinte"
          >
            <Ionicons name="chevron-forward" size={22} color={cores.primaria} />
          </Pressable>
        </View>
      </View>

      {aCarregarMeses ? (
        <View style={[s.cartao, s.centro]}>
          <ActivityIndicator color={cores.primaria} />
        </View>
      ) : erroMeses ? (
        <CaixaErro mensagem={erroMeses} onTentarOutraVez={() => { setACarregarMeses(true); carregarMeses(ano); }} />
      ) : (
        <View style={s.cartao}>
          {meses.map((linha, indice) => {
            const semOrcamento = linha.orcamento == null;
            const diferenca = linha.diferenca;
            const corDiferenca = diferenca == null
              ? cores.textoSecundario
              : (Number(diferenca) >= 0 ? cores.sucesso : cores.erro);
            return (
              <View key={linha.mes} style={[s.linhaMes, indice > 0 && s.linhaSeparada]}>
                <Text style={[s.celula, s.colunaMes]}>{nomeDoMes(linha.mes).slice(0, 3)}</Text>
                <Text style={[s.celula, s.colunaValor]}>
                  {semOrcamento ? '—' : formatarEuro(linha.orcamento)}
                </Text>
                <Text style={[s.celula, s.colunaValor]}>{formatarEuro(linha.totalCompras)}</Text>
                <Text style={[s.celula, s.colunaValor, s.diferenca, { color: corDiferenca }]}>
                  {diferenca == null ? '—' : formatarEuro(diferenca)}
                </Text>
              </View>
            );
          })}
          <View style={[s.linhaMes, s.legenda]}>
            <Text style={[s.legendaTexto, s.colunaMes]}>Mês</Text>
            <Text style={[s.legendaTexto, s.colunaValor]}>Orçamento</Text>
            <Text style={[s.legendaTexto, s.colunaValor]}>Compras</Text>
            <Text style={[s.legendaTexto, s.colunaValor]}>Diferença</Text>
          </View>
        </View>
      )}

      {/* Regra 20b: compras fechadas com a percentagem de previstos e nao previstos */}
      <Text style={[s.seccao, s.seccaoSeguinte]}>Compras fechadas</Text>

      {aCarregarCompras ? (
        <View style={[s.cartao, s.centro]}>
          <ActivityIndicator color={cores.primaria} />
        </View>
      ) : erroCompras ? (
        <CaixaErro mensagem={erroCompras} onTentarOutraVez={() => { setACarregarCompras(true); carregarCompras(); }} />
      ) : compras.length === 0 ? (
        <Text style={s.vazio}>Ainda não há compras fechadas.</Text>
      ) : (
        compras.map((compra) => <CartaoCompraFechada key={compra.id} compra={compra} />)
      )}
    </ScrollView>
  );
}

function CartaoCompraFechada({ compra }) {
  const previstos = Math.min(100, Math.max(0, Number(compra.percentagemPrevistos) || 0));
  const naoPrevistos = Math.min(100, Math.max(0, Number(compra.percentagemNaoPrevistos) || 0));
  return (
    <View style={s.cartaoCompra}>
      <View style={s.linhaCompra}>
        <View style={s.textoCompra}>
          <Text style={s.nomeCompra}>{compra.nome}</Text>
          <Text style={s.dataCompra}>Fechada a {formatarDataHora(compra.dataFechada)}</Text>
        </View>
        <Text style={s.totalCompra}>{formatarEuro(compra.totalGasto)}</Text>
      </View>
      <View
        style={s.barra}
        accessibilityLabel={`${previstos}% de itens previstos e ${naoPrevistos}% de não previstos`}
      >
        <View style={[s.barraPrevistos, { width: `${previstos}%` }]} />
      </View>
      <View style={s.linhaPercentagens}>
        <Text style={s.percentagem}>
          <Text style={s.percentagemNumero}>{previstos}%</Text> previstos
        </Text>
        <Text style={s.percentagem}>{naoPrevistos}% não previstos</Text>
      </View>
    </View>
  );
}

function CaixaErro({ mensagem, onTentarOutraVez }) {
  return (
    <View style={s.caixaErro}>
      <Text style={s.erro}>{mensagem}</Text>
      <Pressable
        style={({ pressed }) => [s.botaoSecundario, pressed && s.premido]}
        onPress={onTentarOutraVez}
        accessibilityRole="button"
      >
        <Text style={s.botaoSecundarioTexto}>Tentar outra vez</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  ecra: { flex: 1, backgroundColor: cores.fundo },
  fundo: { flex: 1 },
  cabecalho: { paddingHorizontal: 20 },
  titulo: { fontSize: 26, fontWeight: '800', color: cores.texto },

  filtro: {
    flexDirection: 'row', marginHorizontal: 20, marginTop: 16, marginBottom: 12, padding: 4,
    borderRadius: 14, backgroundColor: cores.primariaSuave,
  },
  opcao: { flex: 1, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  opcaoAtiva: { backgroundColor: cores.cartao, ...sombra },
  opcaoTexto: { fontSize: 14, fontWeight: '600', color: cores.textoSecundario },
  opcaoTextoAtiva: { color: cores.primaria, fontWeight: '700' },
  sugestoes: { flex: 1 },

  conteudo: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 32, gap: 12 },
  linhaSeccao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seccao: { fontSize: 18, fontWeight: '700', color: cores.texto },
  seccaoSeguinte: { marginTop: 8 },
  seletorAno: { flexDirection: 'row', alignItems: 'center' },
  seta: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  ano: { fontSize: 16, fontWeight: '700', color: cores.texto, minWidth: 48, textAlign: 'center' },

  cartao: { backgroundColor: cores.cartao, borderRadius: 20, padding: 16, ...sombra },
  centro: { alignItems: 'center', justifyContent: 'center', minHeight: 80 },
  linhaMes: { flexDirection: 'row', alignItems: 'center', minHeight: 36, gap: 6 },
  linhaSeparada: { borderTopWidth: 1, borderTopColor: cores.bordaSuave },
  celula: { fontSize: 13, color: cores.texto },
  colunaMes: { width: 40, fontWeight: '700' },
  colunaValor: { flex: 1, textAlign: 'right' },
  diferenca: { fontWeight: '700' },
  legenda: { minHeight: 24, borderTopWidth: 1, borderTopColor: cores.bordaSuave, paddingTop: 6, marginTop: 2 },
  legendaTexto: { fontSize: 11, color: cores.textoSecundario },

  vazio: { fontSize: 15, color: cores.textoSecundario, paddingVertical: 8 },
  cartaoCompra: { backgroundColor: cores.cartao, borderRadius: 20, padding: 16, gap: 10, ...sombra },
  linhaCompra: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  textoCompra: { flex: 1, gap: 2 },
  nomeCompra: { fontSize: 15, fontWeight: '700', color: cores.texto },
  dataCompra: { fontSize: 13, color: cores.textoSecundario },
  totalCompra: { fontSize: 15, fontWeight: '700', color: cores.texto },
  barra: { height: 10, borderRadius: 5, backgroundColor: cores.primariaSuave, overflow: 'hidden' },
  barraPrevistos: { height: 10, borderRadius: 5, backgroundColor: cores.primaria },
  linhaPercentagens: { flexDirection: 'row', justifyContent: 'space-between' },
  percentagem: { fontSize: 12, color: cores.textoSecundario },
  percentagemNumero: { color: cores.primaria, fontWeight: '700' },

  caixaErro: { backgroundColor: cores.erroSuave, borderRadius: 12, padding: 12, gap: 12 },
  erro: { color: cores.erro, fontSize: 15 },
  botaoSecundario: {
    minHeight: 48, borderRadius: 16, backgroundColor: cores.primariaSuave,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  botaoSecundarioTexto: { color: cores.primaria, fontSize: 15, fontWeight: '700' },
  premido: { opacity: 0.6 },
});
