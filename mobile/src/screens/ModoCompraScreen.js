import { useCallback, useLayoutEffect, useState } from 'react';
import {
  ScrollView, View, Text, Pressable, ActivityIndicator, Alert, RefreshControl, StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import {
  obterCompra, listarItens, apagarItem, fecharCompra,
} from '../api/compras';
import { obterOrcamentoDisponivel } from '../api/orcamentos';
import { mensagemDeErro } from '../api/client';
import ImagemArtigo from '../components/ImagemArtigo';
import { formatarDataHora, formatarEuro, nomeUtilizador } from '../utils/formatar';
import { cores } from '../tema';

// Subtotal em centimos, para somar sem erros de arredondamento
function centimos(item) {
  if (item.quantidadeAdquirida == null || item.precoUnitario == null) return 0;
  return Math.round(item.quantidadeAdquirida * Number(item.precoUnitario) * 100);
}

// Formulario h: fazer a compra, marcar os itens adquiridos e fechar (regras 13 a 18)
export default function ModoCompraScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { idCompra, detalhe } = route.params ?? {};

  const [compra, setCompra] = useState(null);
  const [itens, setItens] = useState([]);
  const [orcamento, setOrcamento] = useState(null);
  const [semOrcamento, setSemOrcamento] = useState(false);
  const [erroOrcamento, setErroOrcamento] = useState('');
  const [aCarregar, setACarregar] = useState(true);
  const [aAtualizar, setAAtualizar] = useState(false);
  const [erroCarregar, setErroCarregar] = useState('');
  const [erro, setErro] = useState('');
  const [aApagar, setAApagar] = useState(null); // id do item a apagar
  const [aFechar, setAFechar] = useState(false);

  const fechada = Boolean(compra?.fechada);

  useLayoutEffect(() => {
    navigation.setOptions({ title: fechada ? 'Compra fechada' : 'Modo Compra' });
  }, [navigation, fechada]);

  // O orcamento e pedido a parte: se falhar, a compra continua a poder ser feita
  const carregarOrcamento = useCallback(async () => {
    try {
      setOrcamento(await obterOrcamentoDisponivel());
      setSemOrcamento(false);
      setErroOrcamento('');
    } catch (e) {
      if (e?.response?.status === 404) {
        setOrcamento(null);
        setSemOrcamento(true);
        setErroOrcamento('');
      } else {
        setErroOrcamento(mensagemDeErro(e, 'Não foi possível carregar o orçamento.'));
      }
    }
  }, []);

  const carregar = useCallback(async () => {
    if (!idCompra) {
      setErroCarregar('Não foi indicada nenhuma compra.');
      setACarregar(false);
      return;
    }
    try {
      const [dadosCompra, dadosItens] = await Promise.all([
        obterCompra(idCompra), listarItens(idCompra), carregarOrcamento(),
      ]);
      setCompra(dadosCompra);
      setItens(dadosItens);
      setErroCarregar('');
    } catch (e) {
      setErroCarregar(mensagemDeErro(e, 'Não foi possível carregar a compra.'));
    } finally {
      setACarregar(false);
      setAAtualizar(false);
    }
  }, [idCompra, carregarOrcamento]);

  // Recarrega ao voltar dos formularios, para o disponivel ir diminuindo (regra 16)
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  // 409: a compra foi fechada entretanto, recarrega para mostrar o modo leitura
  function tratarErro(e, porDefeito) {
    const mensagem = mensagemDeErro(e, porDefeito);
    if (e?.response?.status === 409) carregar();
    return mensagem;
  }

  const previstos = itens.filter((i) => i.tipo === 'PREVISTO');
  const naoPrevistos = itens.filter((i) => i.tipo === 'NAO_PREVISTO');
  const porAdquirir = previstos.filter((i) => i.quantidadeAdquirida == null).length;
  const total = itens.reduce((soma, i) => soma + centimos(i), 0) / 100;

  function confirmarApagar(item) {
    Alert.alert(
      'Apagar artigo não previsto',
      `Tens a certeza que queres apagar "${item.artigo?.nome}" desta compra?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar',
          style: 'destructive',
          onPress: async () => {
            setErro('');
            setAApagar(item.id);
            try {
              await apagarItem(idCompra, item.id);
              setItens((lista) => lista.filter((i) => i.id !== item.id));
              carregarOrcamento();
            } catch (e) {
              Alert.alert('Erro', tratarErro(e, 'Não foi possível apagar o artigo.'));
            } finally {
              setAApagar(null);
            }
          },
        },
      ],
    );
  }

  function confirmarFechar() {
    const aviso = porAdquirir === 0
      ? 'Todos os itens previstos foram adquiridos.'
      : porAdquirir === 1
        ? 'Fica 1 item previsto por adquirir.'
        : `Ficam ${porAdquirir} itens previstos por adquirir.`;
    Alert.alert(
      'Fechar compra',
      `${aviso} Depois de fechada, a compra já não pode ser alterada. Queres fechar?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Fechar compra', style: 'destructive', onPress: fechar },
      ],
    );
  }

  async function fechar() {
    setErro('');
    setAFechar(true);
    try {
      await fecharCompra(idCompra);
      // Se o alerta for dispensado sem OK (Android), o ecra ja fica em modo leitura
      carregar();
      Alert.alert('Compra fechada', 'A compra foi fechada com sucesso.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      setErro(tratarErro(e, 'Não foi possível fechar a compra.'));
    } finally {
      setAFechar(false);
    }
  }

  if (aCarregar) {
    return (
      <View style={s.centro}>
        <ActivityIndicator size="large" color={cores.primaria} />
      </View>
    );
  }

  // Sem a compra nao ha nada para mostrar: so a mensagem e o botao para tentar outra vez
  if (!compra) {
    return (
      <View style={[s.ecra, { padding: 16 }]}>
        <CaixaErro
          mensagem={erroCarregar || 'Não foi possível carregar a compra.'}
          onTentarOutraVez={idCompra ? () => { setACarregar(true); carregar(); } : null}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={s.ecra}
      contentContainerStyle={[s.conteudo, { paddingBottom: insets.bottom + 32 }]}
      refreshControl={
        <RefreshControl refreshing={aAtualizar} onRefresh={() => { setAAtualizar(true); carregar(); }} colors={[cores.primaria]} />
      }
    >
      {erroCarregar ? <Text style={s.erro}>{erroCarregar}</Text> : null}

      {fechada ? null : (
        <CartaoOrcamento orcamento={orcamento} semOrcamento={semOrcamento} erro={erroOrcamento} />
      )}

      <View style={s.cartao}>
        <Text style={s.nomeCompra}>{compra.nome ?? detalhe}</Text>
        <Text style={s.rotulo}>Total desta compra</Text>
        <Text style={s.total}>{formatarEuro(total)}</Text>
        {fechada ? (
          <Text style={s.detalhe}>
            Fechada por {nomeUtilizador(compra.fechadaPor) ?? '—'} em {formatarDataHora(compra.dataFechada)}
          </Text>
        ) : null}
      </View>

      {fechada ? (
        <Text style={s.avisoFechada}>Esta compra está fechada. Os dados são só de leitura.</Text>
      ) : null}

      <Text style={s.seccao}>
        Itens previstos{previstos.length > 0 ? ` (${previstos.length - porAdquirir}/${previstos.length})` : ''}
      </Text>
      {previstos.length === 0 ? (
        <Text style={s.vazio}>Esta compra não tem itens previstos.</Text>
      ) : (
        previstos.map((item) => (
          <CartaoItem
            key={item.id}
            item={item}
            onAbrir={fechada ? null : () => navigation.navigate('AdquirirItem', { idCompra, item })}
          />
        ))
      )}

      <Text style={[s.seccao, { marginTop: 8 }]}>Artigos não previstos</Text>
      {fechada ? null : (
        <Pressable
          style={({ pressed }) => [s.botaoSecundario, pressed && s.premido]}
          onPress={() => navigation.navigate('ItemNaoPrevistoForm', { idCompra })}
          accessibilityRole="button"
        >
          <Text style={s.botaoSecundarioTexto}>+ Artigo não previsto</Text>
        </Pressable>
      )}
      {naoPrevistos.length === 0 ? (
        <Text style={s.vazio}>Não há artigos não previstos.</Text>
      ) : (
        naoPrevistos.map((item) => (
          <CartaoItem
            key={item.id}
            item={item}
            aApagar={aApagar === item.id}
            onAbrir={fechada ? null : () => navigation.navigate('ItemNaoPrevistoForm', { idCompra, item })}
            onApagar={fechada ? null : () => confirmarApagar(item)}
          />
        ))
      )}

      {erro ? <Text style={[s.erro, { marginTop: 8 }]}>{erro}</Text> : null}

      {fechada ? null : (
        <Pressable
          style={[s.botaoFechar, aFechar && { opacity: 0.6 }]}
          onPress={confirmarFechar}
          disabled={aFechar}
          accessibilityRole="button"
        >
          {aFechar ? <ActivityIndicator color="#fff" /> : <Text style={s.botaoFecharTexto}>Fechar compra</Text>}
        </Pressable>
      )}
    </ScrollView>
  );
}

// Orcamento do mes: disponivel em destaque e aviso se foi ultrapassado (regras 16 e 17)
function CartaoOrcamento({ orcamento, semOrcamento, erro }) {
  if (erro) {
    return <Text style={s.erro}>{erro}</Text>;
  }
  if (semOrcamento || !orcamento) {
    return (
      <View style={s.cartao}>
        <Text style={s.semOrcamento}>Sem orçamento definido para este mês</Text>
      </View>
    );
  }
  const { orcamento: valor, gasto, disponivel, ultrapassado } = orcamento;
  return (
    <View style={s.cartao}>
      <Text style={s.rotulo}>Disponível este mês</Text>
      <Text style={[s.disponivel, ultrapassado && s.textoErro]}>{formatarEuro(disponivel)}</Text>
      <Text style={s.detalhe}>Gastos {formatarEuro(gasto)} de {formatarEuro(valor)}</Text>
      {ultrapassado ? (
        <View style={s.avisoUltrapassado} accessibilityRole="alert">
          <Text style={s.avisoUltrapassadoTexto}>
            Orçamento ultrapassado em {formatarEuro(Math.abs(Number(disponivel)))}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

// Item da compra; so leitura quando nao ha onAbrir
function CartaoItem({ item, aApagar, onAbrir, onApagar }) {
  const adquirido = item.quantidadeAdquirida != null;
  const naoPrevisto = item.tipo === 'NAO_PREVISTO';

  const conteudo = (
    <>
      <ImagemArtigo url={item.artigo?.imagemUrl} tamanho={44} />
      <View style={s.textosItem}>
        <Text style={s.nome}>{item.artigo?.nome}</Text>
        {item.artigo?.tipo?.nome ? <Text style={s.detalhe}>{item.artigo.tipo.nome}</Text> : null}
        {naoPrevisto ? null : <Text style={s.detalhe}>Quantidade prevista: {item.quantidadePrevista}</Text>}
        {adquirido ? (
          <Text style={s.adquirido}>
            Adquirido: {item.quantidadeAdquirida} x {formatarEuro(item.precoUnitario)} = {formatarEuro(centimos(item) / 100)}
          </Text>
        ) : (
          <Text style={s.porAdquirir}>{onAbrir ? 'Por adquirir' : 'Não adquirido'}</Text>
        )}
        {item.observacoes ? <Text style={s.observacoes}>{item.observacoes}</Text> : null}
      </View>
    </>
  );

  return (
    <View style={[s.cartaoItem, adquirido && s.cartaoAdquirido]}>
      {onAbrir ? (
        <Pressable style={s.cartaoInfo} onPress={onAbrir} accessibilityLabel={`Abrir o item ${item.artigo?.nome}`}>
          {conteudo}
        </Pressable>
      ) : (
        <View style={s.cartaoInfo}>{conteudo}</View>
      )}
      {onApagar ? (
        <Pressable
          style={[s.botaoApagar, aApagar && { opacity: 0.6 }]}
          onPress={onApagar}
          disabled={aApagar}
          accessibilityLabel={`Apagar o item ${item.artigo?.nome}`}
        >
          {aApagar ? <ActivityIndicator color={cores.erro} /> : <Text style={s.botaoApagarTexto}>Apagar</Text>}
        </Pressable>
      ) : null}
    </View>
  );
}

function CaixaErro({ mensagem, onTentarOutraVez }) {
  return (
    <View style={s.caixaErro}>
      <Text style={s.erroTexto}>{mensagem}</Text>
      {onTentarOutraVez ? (
        <Pressable
          style={({ pressed }) => [s.botaoSecundario, pressed && s.premido]}
          onPress={onTentarOutraVez}
          accessibilityRole="button"
        >
          <Text style={s.botaoSecundarioTexto}>Tentar outra vez</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  ecra: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 16, paddingBottom: 32, gap: 12 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.fundo },
  cartao: {
    backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.bordaSuave, borderRadius: 14,
    padding: 16, gap: 6,
  },
  rotulo: { fontSize: 13, color: cores.textoSecundario, marginTop: 4 },
  disponivel: { fontSize: 32, fontWeight: '800', color: cores.texto },
  textoErro: { color: cores.erro },
  semOrcamento: { fontSize: 16, fontWeight: '600', color: cores.texto },
  avisoUltrapassado: { backgroundColor: cores.erro, borderRadius: 10, padding: 12, marginTop: 6 },
  avisoUltrapassadoTexto: { color: '#fff', fontSize: 15, fontWeight: '800' },
  nomeCompra: { fontSize: 18, fontWeight: '800', color: cores.texto },
  total: { fontSize: 24, fontWeight: '800', color: cores.primaria },
  avisoFechada: {
    color: cores.texto, backgroundColor: cores.bordaSuave, padding: 12, borderRadius: 10, fontWeight: '600',
  },
  seccao: { fontSize: 18, fontWeight: '800', color: cores.texto, marginTop: 4 },
  vazio: { fontSize: 15, color: cores.textoSecundario, paddingVertical: 8 },
  cartaoItem: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: cores.cartao,
    borderWidth: 1, borderColor: cores.bordaSuave, borderRadius: 14, paddingRight: 8,
  },
  cartaoAdquirido: { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  cartaoInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, gap: 12 },
  textosItem: { flex: 1, gap: 4 },
  nome: { fontSize: 16, fontWeight: '700', color: cores.texto },
  detalhe: { fontSize: 14, color: cores.textoSecundario },
  adquirido: { fontSize: 14, fontWeight: '700', color: cores.primaria },
  porAdquirir: { fontSize: 14, fontWeight: '700', color: cores.textoSecundario },
  observacoes: { fontSize: 14, color: cores.texto, fontStyle: 'italic' },
  botaoApagar: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  botaoApagarTexto: { color: cores.erro, fontWeight: '700', fontSize: 14 },
  botaoSecundario: {
    minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: cores.borda, backgroundColor: cores.cartao,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  botaoSecundarioTexto: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  botaoFechar: {
    height: 54, borderRadius: 14, backgroundColor: cores.primaria,
    alignItems: 'center', justifyContent: 'center', marginTop: 12,
  },
  botaoFecharTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
  premido: { opacity: 0.6 },
  erro: { color: cores.erro, backgroundColor: cores.erroSuave, padding: 12, borderRadius: 10 },
  caixaErro: { backgroundColor: cores.erroSuave, borderRadius: 12, padding: 14, gap: 12 },
  erroTexto: { color: cores.erro, fontSize: 15 },
});
