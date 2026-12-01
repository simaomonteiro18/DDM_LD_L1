import { useCallback, useRef, useState } from 'react';
import {
  ScrollView, View, Text, Pressable, ActivityIndicator, Alert, RefreshControl, StyleSheet,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { obterOrcamentoSugerido, listarSugestoesCompras } from '../api/sugestoes';
import { criarOrcamento } from '../api/orcamentos';
import { criarCompra, adicionarItemPrevisto } from '../api/compras';
import { mensagemDeErro } from '../api/client';
import { nomeDoMes, formatarEuro, formatarDiaMesLisboa } from '../utils/formatar';
import { cores } from '../tema';

const SEMANAS = [1, 2, 3, 4];

// Semana do mes de hoje em Lisboa, como no backend: 1-7 = 1, 8-14 = 2, 15-21 = 3, 22 ate ao fim = 4
function semanaDeHoje() {
  const dia = Number(formatarDiaMesLisboa(new Date().toISOString()).slice(0, 2));
  if (!dia) return 1;
  return Math.min(4, Math.ceil(dia / 7));
}

// Separador Sugestoes do ecra Estatisticas (regra 20c): orcamento e lista de compras sugeridos
export default function SugestoesSeparador() {
  const navigation = useNavigation();

  const [sugestao, setSugestao] = useState(null);
  const [semHistorico, setSemHistorico] = useState(false);
  const [erroSugestao, setErroSugestao] = useState('');
  const [aCarregarSugestao, setACarregarSugestao] = useState(true);

  const [semana, setSemana] = useState(semanaDeHoje);
  const [lista, setLista] = useState([]);
  const [erroLista, setErroLista] = useState('');
  const [aCarregarLista, setACarregarLista] = useState(true);
  const semanaPedida = useRef(null);

  const [aAtualizar, setAAtualizar] = useState(false);
  const [aCriarOrcamento, setACriarOrcamento] = useState(false);
  const [aCriarCompra, setACriarCompra] = useState(false);

  // Cada pedido falha sozinho: o cartao do orcamento e a lista nao dependem um do outro
  const carregarSugestao = useCallback(async () => {
    try {
      setSugestao(await obterOrcamentoSugerido());
      setSemHistorico(false);
      setErroSugestao('');
    } catch (e) {
      if (e?.response?.status === 404) {
        setSugestao(null);
        setSemHistorico(true);
        setErroSugestao('');
      } else {
        setErroSugestao(mensagemDeErro(e, 'Não foi possível carregar o orçamento sugerido.'));
      }
    } finally {
      setACarregarSugestao(false);
    }
  }, []);

  const carregarLista = useCallback(async () => {
    semanaPedida.current = semana;
    try {
      const dados = await listarSugestoesCompras(semana);
      // Ignora a resposta se entretanto se escolheu outra semana
      if (semanaPedida.current !== semana) return;
      setLista(dados);
      setErroLista('');
    } catch (e) {
      if (semanaPedida.current !== semana) return;
      setErroLista(mensagemDeErro(e, 'Não foi possível carregar a lista sugerida.'));
    } finally {
      if (semanaPedida.current === semana) setACarregarLista(false);
    }
  }, [semana]);

  // Volta a carregar ao abrir o separador e quando muda a semana
  useFocusEffect(useCallback(() => { carregarSugestao(); }, [carregarSugestao]));
  useFocusEffect(useCallback(() => { carregarLista(); }, [carregarLista]));

  async function atualizar() {
    setAAtualizar(true);
    await Promise.all([carregarSugestao(), carregarLista()]);
    setAAtualizar(false);
  }

  function escolherSemana(n) {
    if (n === semana) return;
    setACarregarLista(true);
    setSemana(n);
  }

  function confirmarUsarValor() {
    const { ano, mes, valorSugerido } = sugestao;
    Alert.alert(
      'Usar este valor',
      `Criar o orçamento de ${nomeDoMes(mes).toLowerCase()} com ${formatarEuro(valorSugerido)}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Criar', onPress: () => usarValor(ano, mes, valorSugerido) },
      ],
    );
  }

  async function usarValor(ano, mes, valor) {
    setACriarOrcamento(true);
    try {
      await criarOrcamento({ ano, mes, valor });
      Alert.alert('Orçamento', 'Orçamento criado.');
    } catch (e) {
      const mensagem = mensagemDeErro(e, 'Não foi possível criar o orçamento.');
      if (e?.response?.status === 409) {
        // Ja existe orcamento para esse mes
        Alert.alert('Orçamento', mensagem, [
          { text: 'OK', style: 'cancel' },
          { text: 'Ver orçamentos', onPress: () => navigation.navigate('Orcamentos') },
        ]);
      } else {
        Alert.alert('Erro', mensagem);
      }
    } finally {
      setACriarOrcamento(false);
    }
  }

  async function criarCompraComLista() {
    setACriarCompra(true);
    let compra;
    try {
      compra = await criarCompra({ nome: `Lista sugerida da ${semana}.ª semana` });
    } catch (e) {
      Alert.alert('Erro', mensagemDeErro(e, 'Não foi possível criar a compra.'));
      setACriarCompra(false);
      return;
    }

    // Um item de cada vez; se um falhar, a compra abre na mesma com os que ja entraram
    let falha = null;
    for (const artigo of lista) {
      try {
        await adicionarItemPrevisto(compra.id, {
          idArtigo: artigo.idArtigo,
          quantidadePrevista: artigo.quantidadeSugerida,
        });
      } catch (e) {
        falha = mensagemDeErro(e, `Não foi possível adicionar "${artigo.nomeArtigo}".`);
        break;
      }
    }

    setACriarCompra(false);
    navigation.navigate('EditarCompra', { idCompra: compra.id, detalhe: compra.nome });
    if (falha) {
      Alert.alert(
        'Compra criada com erros',
        `${falha} A compra foi criada só com os artigos que entraram antes do erro.`,
      );
    }
  }

  return (
    <ScrollView
      style={s.fundo}
      contentContainerStyle={s.conteudo}
      refreshControl={<RefreshControl refreshing={aAtualizar} onRefresh={atualizar} colors={[cores.primaria]} />}
    >
      {aCarregarSugestao ? (
        <View style={[s.cartao, s.centro]}>
          <ActivityIndicator color={cores.primaria} />
        </View>
      ) : erroSugestao ? (
        <CaixaErro
          mensagem={erroSugestao}
          onTentarOutraVez={() => { setACarregarSugestao(true); carregarSugestao(); }}
        />
      ) : semHistorico || !sugestao ? (
        <View style={s.cartao}>
          <Text style={s.vazio}>Ainda não há orçamentos anteriores para sugerir um valor.</Text>
        </View>
      ) : (
        <View style={s.destaque}>
          <Text style={s.destaqueTitulo}>
            Orçamento sugerido para {nomeDoMes(sugestao.mes).toLowerCase()} de {sugestao.ano}
          </Text>
          <Text style={s.destaqueValor}>{formatarEuro(sugestao.valorSugerido)}</Text>
          <Text style={s.destaqueTexto}>
            {sugestao.baseadoEm === 1
              ? 'Calculado a partir de 1 orçamento anterior'
              : `Calculado a partir de ${sugestao.baseadoEm} orçamentos anteriores`}
          </Text>
          <Pressable
            style={({ pressed }) => [s.botaoBranco, (pressed || aCriarOrcamento) && s.premido]}
            onPress={confirmarUsarValor}
            disabled={aCriarOrcamento}
            accessibilityRole="button"
          >
            {aCriarOrcamento ? (
              <ActivityIndicator color={cores.primaria} />
            ) : (
              <Text style={s.botaoBrancoTexto}>Usar este valor</Text>
            )}
          </Pressable>
        </View>
      )}

      <Text style={s.seccao}>Lista sugerida</Text>
      <View style={s.filtro}>
        {SEMANAS.map((n) => {
          const ativa = n === semana;
          return (
            <Pressable
              key={n}
              style={[s.opcao, ativa && s.opcaoAtiva]}
              onPress={() => escolherSemana(n)}
              accessibilityRole="button"
              accessibilityState={{ selected: ativa }}
              accessibilityLabel={`${n}.ª semana`}
            >
              <Text style={[s.opcaoTexto, ativa && s.opcaoTextoAtivo]}>{n}.ª semana</Text>
            </Pressable>
          );
        })}
      </View>

      {aCarregarLista ? (
        <View style={[s.cartao, s.centro]}>
          <ActivityIndicator color={cores.primaria} />
        </View>
      ) : erroLista ? (
        <CaixaErro
          mensagem={erroLista}
          onTentarOutraVez={() => { setACarregarLista(true); carregarLista(); }}
        />
      ) : lista.length === 0 ? (
        <View style={s.cartao}>
          <Text style={s.vazio}>Não há compras fechadas nesta semana dos meses anteriores.</Text>
        </View>
      ) : (
        <>
          <View style={[s.cartao, { paddingVertical: 4 }]}>
            {lista.map((artigo, indice) => (
              <View key={artigo.idArtigo} style={[s.linha, indice > 0 && s.linhaSeparada]}>
                <View style={s.linhaInfo}>
                  <Text style={s.nomeArtigo}>{artigo.nomeArtigo}</Text>
                  <Text style={s.detalhe}>
                    {artigo.tipoArtigo?.nome ? `${artigo.tipoArtigo.nome} · ` : ''}
                    {artigo.vezes === 1 ? 'comprado em 1 compra' : `comprado em ${artigo.vezes} compras`}
                  </Text>
                </View>
                <Text style={s.quantidade}>x{artigo.quantidadeSugerida}</Text>
              </View>
            ))}
          </View>

          <Pressable
            style={({ pressed }) => [s.botaoPrimario, (pressed || aCriarCompra) && s.premido]}
            onPress={criarCompraComLista}
            disabled={aCriarCompra}
            accessibilityRole="button"
          >
            {aCriarCompra ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={s.botaoPrimarioTexto}>Criar compra com esta lista</Text>
            )}
          </Pressable>
        </>
      )}
    </ScrollView>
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
  fundo: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 16, paddingBottom: 32, gap: 12 },
  centro: { alignItems: 'center', justifyContent: 'center', minHeight: 96 },
  cartao: {
    backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.bordaSuave, borderRadius: 20, padding: 16,
  },
  vazio: { fontSize: 15, color: cores.textoSecundario },
  destaque: { backgroundColor: cores.primaria, borderRadius: 24, padding: 20, gap: 6 },
  destaqueTitulo: { color: '#fff', fontSize: 15, fontWeight: '600' },
  destaqueValor: { color: '#fff', fontSize: 34, fontWeight: '800' },
  destaqueTexto: { color: '#fff', fontSize: 13, opacity: 0.85 },
  botaoBranco: {
    minHeight: 48, borderRadius: 14, backgroundColor: cores.cartao, marginTop: 10,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  botaoBrancoTexto: { color: cores.primaria, fontSize: 15, fontWeight: '700' },
  seccao: { fontSize: 18, fontWeight: '800', color: cores.texto, marginTop: 12 },
  filtro: { flexDirection: 'row', backgroundColor: cores.primariaSuave, borderRadius: 16, padding: 4, gap: 4 },
  opcao: { flex: 1, minHeight: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  opcaoAtiva: { backgroundColor: cores.primaria },
  opcaoTexto: { fontSize: 13, fontWeight: '700', color: cores.primaria },
  opcaoTextoAtivo: { color: '#fff' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  linhaSeparada: { borderTopWidth: 1, borderTopColor: cores.bordaSuave },
  linhaInfo: { flex: 1, gap: 2 },
  nomeArtigo: { fontSize: 15, fontWeight: '600', color: cores.texto },
  detalhe: { fontSize: 12, color: cores.textoSecundario },
  quantidade: { fontSize: 15, fontWeight: '700', color: cores.primaria },
  botaoPrimario: {
    minHeight: 52, borderRadius: 16, backgroundColor: cores.primaria,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  botaoPrimarioTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
  botaoSecundario: {
    minHeight: 48, borderRadius: 14, borderWidth: 1.5, borderColor: cores.borda, backgroundColor: cores.cartao,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  botaoSecundarioTexto: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  premido: { opacity: 0.6 },
  caixaErro: { backgroundColor: cores.erroSuave, borderRadius: 20, padding: 14, gap: 12 },
  erro: { color: cores.erro, fontSize: 15 },
});
