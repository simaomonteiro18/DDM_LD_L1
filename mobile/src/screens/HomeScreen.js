import { useCallback, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, RefreshControl, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api, { mensagemDeErro } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { nomeDoMes, formatarEuro, formatarDiaMesLisboa } from '../utils/formatar';
import { cores, sombra } from '../tema';

// Ecra Inicio: orcamento do mes e compras abertas
export default function HomeScreen({ navigation }) {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [orcamento, setOrcamento] = useState(null);
  const [semOrcamento, setSemOrcamento] = useState(false);
  const [erroOrcamento, setErroOrcamento] = useState('');
  const [compras, setCompras] = useState([]);
  const [erroCompras, setErroCompras] = useState('');
  const [aCarregar, setACarregar] = useState(true);
  const [aAtualizar, setAAtualizar] = useState(false);

  const carregar = useCallback(async () => {
    const [resOrcamento, resCompras] = await Promise.allSettled([
      api.get('/orcamentos/disponivel'),
      api.get('/compras', { params: { fechada: false } }),
    ]);

    if (resOrcamento.status === 'fulfilled') {
      setOrcamento(resOrcamento.value.data);
      setSemOrcamento(false);
      setErroOrcamento('');
    } else if (resOrcamento.reason?.response?.status === 404) {
      setOrcamento(null);
      setSemOrcamento(true);
      setErroOrcamento('');
    } else {
      setErroOrcamento(mensagemDeErro(resOrcamento.reason, 'Não foi possível carregar o orçamento.'));
    }

    if (resCompras.status === 'fulfilled') {
      setCompras(resCompras.value.data);
      setErroCompras('');
    } else {
      setErroCompras(mensagemDeErro(resCompras.reason, 'Não foi possível carregar as compras.'));
    }

    setACarregar(false);
    setAAtualizar(false);
  }, []);

  // Volta a carregar sempre que o ecra fica em foco (ex.: ao regressar de outro ecra)
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  function atualizar() {
    setAAtualizar(true);
    carregar();
  }

  function tentarOutraVez() {
    setACarregar(true);
    carregar();
  }

  const nome = user?.nome ?? user?.username ?? '';
  const primeiroNome = nome.trim().split(/\s+/)[0] || 'utilizador';
  const inicial = (primeiroNome[0] ?? '?').toUpperCase();

  const cabecalho = (
    <View style={[s.cabecalho, { paddingTop: insets.top + 24 }]}>
      <View style={s.cabecalhoTexto}>
        <Text style={s.ola}>Olá, {primeiroNome}</Text>
        <Text style={s.tituloApp}>iShopping</Text>
      </View>
      <Pressable
        style={({ pressed }) => [s.avatar, pressed && s.premido]}
        onPress={() => navigation.navigate('Mais')}
        accessibilityRole="button"
        accessibilityLabel="Abrir perfil"
      >
        <Text style={s.avatarTexto}>{inicial}</Text>
      </Pressable>
    </View>
  );

  if (aCarregar) {
    return (
      <View style={s.fundo}>
        {cabecalho}
        <View style={s.centro}>
          <ActivityIndicator size="large" color={cores.primaria} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={s.fundo}
      contentContainerStyle={s.conteudo}
      refreshControl={<RefreshControl refreshing={aAtualizar} onRefresh={atualizar} colors={[cores.primaria]} />}
    >
      {cabecalho}

      <CartaoOrcamento
        orcamento={orcamento}
        semOrcamento={semOrcamento}
        erro={erroOrcamento}
        onDefinir={() => navigation.navigate('Orcamentos')}
        onTentarOutraVez={tentarOutraVez}
      />

      <View style={s.atalhos}>
        <Pressable
          style={({ pressed }) => [s.atalho, pressed && s.premido]}
          onPress={() => navigation.navigate('EditarCompra')}
          accessibilityRole="button"
        >
          <Ionicons name="add-circle-outline" size={22} color={cores.primaria} />
          <Text style={s.atalhoTexto}>Nova compra</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [s.atalho, pressed && s.premido]}
          onPress={() => navigation.navigate('Estatisticas')}
          accessibilityRole="button"
        >
          <Ionicons name="stats-chart-outline" size={22} color={cores.primaria} />
          <Text style={s.atalhoTexto}>Estatísticas</Text>
        </Pressable>
      </View>

      <View style={s.cabecalhoSeccao}>
        <Text style={s.seccao}>Compras abertas</Text>
        <Pressable
          onPress={() => navigation.navigate('Compras')}
          hitSlop={12}
          style={s.verTodasToque}
          accessibilityRole="link"
        >
          <Text style={s.verTodas}>Ver todas</Text>
        </Pressable>
      </View>

      {erroCompras ? (
        <CaixaErro mensagem={erroCompras} onTentarOutraVez={tentarOutraVez} />
      ) : compras.length === 0 ? (
        <Text style={s.vazio}>Não há compras abertas.</Text>
      ) : (
        compras.map((compra) => (
          <CartaoCompra
            key={compra.id}
            compra={compra}
            onEditar={() => navigation.navigate('EditarCompra', { idCompra: compra.id, detalhe: compra.nome })}
            onIniciar={() => navigation.navigate('ModoCompra', { idCompra: compra.id, detalhe: compra.nome })}
          />
        ))
      )}
    </ScrollView>
  );
}

function CartaoOrcamento({ orcamento, semOrcamento, erro, onDefinir, onTentarOutraVez }) {
  if (erro) {
    return <CaixaErro mensagem={erro} onTentarOutraVez={onTentarOutraVez} />;
  }
  if (semOrcamento || !orcamento) {
    return (
      <View style={s.cartao}>
        <Text style={s.semOrcamento}>Sem orçamento definido para este mês</Text>
        <Pressable
          style={({ pressed }) => [s.botaoPrimario, pressed && s.premido]}
          onPress={onDefinir}
          accessibilityRole="button"
        >
          <Text style={s.botaoPrimarioTexto}>Definir orçamento</Text>
        </Pressable>
      </View>
    );
  }
  const { mes, orcamento: valor, gasto, disponivel, percentagemRestante, ultrapassado } = orcamento;
  // Percentagem gasta, entre 0 e 100, para a largura da barra
  const total = Number(valor);
  const gastoNum = Number(gasto);
  const percentagemGasta = total > 0
    ? Math.min(100, Math.max(0, (gastoNum / total) * 100))
    : (gastoNum > 0 ? 100 : 0);

  return (
    <View style={s.destaque}>
      <View style={s.linhaTitulo}>
        <Text style={s.destaqueTitulo}>Orçamento de {nomeDoMes(mes).toLowerCase()}</Text>
        {ultrapassado ? (
          <View style={[s.seloDestaque, s.seloUltrapassado]}>
            <Ionicons name="warning" size={14} color="#fff" />
            <Text style={s.seloDestaqueTexto}>Ultrapassado</Text>
          </View>
        ) : percentagemRestante != null ? (
          <View style={s.seloDestaque}>
            <Text style={s.seloDestaqueTexto}>Restam {percentagemRestante}%</Text>
          </View>
        ) : null}
      </View>

      <Text style={s.destaqueRotulo}>Disponível</Text>
      {ultrapassado ? (
        <View style={s.avisoForte} accessibilityRole="alert">
          <Ionicons name="warning" size={22} color="#fff" />
          <Text style={s.avisoForteValor}>{formatarEuro(disponivel)}</Text>
        </View>
      ) : (
        <Text style={s.destaqueValor}>{formatarEuro(disponivel)}</Text>
      )}

      <View style={s.barraTrilho}>
        <View style={[s.barraPreenchida, { width: `${percentagemGasta}%` }]} />
      </View>
      <Text style={s.destaqueRotulo}>Gastos {formatarEuro(gasto)} de {formatarEuro(valor)}</Text>
    </View>
  );
}

function CartaoCompra({ compra, onEditar, onIniciar }) {
  const total = compra.totalItensPrevistos ?? 0;
  const itens = total === 1 ? '1 item previsto' : `${total} itens previstos`;
  return (
    <View style={s.cartao}>
      <View style={s.linhaCompra}>
        <View style={s.iconeLista}>
          <Ionicons name="cart" size={22} color={cores.primaria} />
        </View>
        <View style={s.textoCompra}>
          <Text style={s.nomeCompra}>{compra.nome}</Text>
          <Text style={s.detalheCompra}>
            {itens} · criada a {formatarDiaMesLisboa(compra.dataCriacao)}
          </Text>
        </View>
      </View>
      <View style={s.botoes}>
        <Pressable
          style={({ pressed }) => [s.botaoSecundario, s.botaoFlex, pressed && s.premido]}
          onPress={onEditar}
          accessibilityRole="button"
          accessibilityLabel={`Editar a compra ${compra.nome}`}
        >
          <Text style={s.botaoSecundarioTexto}>Editar</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [s.botaoPrimario, s.botaoFlex, pressed && s.premido]}
          onPress={onIniciar}
          accessibilityRole="button"
          accessibilityLabel={`Iniciar a compra ${compra.nome}`}
        >
          <Text style={s.botaoPrimarioTexto}>Iniciar compra</Text>
        </Pressable>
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
  fundo: { flex: 1, backgroundColor: cores.fundo },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  conteudo: { paddingHorizontal: 20, paddingBottom: 32, gap: 16 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 0 },
  cabecalhoTexto: { flex: 1 },
  ola: { fontSize: 14, color: cores.textoSecundario },
  tituloApp: { fontSize: 26, fontWeight: '800', color: cores.texto },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: cores.primariaSuave,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarTexto: { fontSize: 18, fontWeight: '700', color: cores.primaria },

  destaque: { backgroundColor: cores.primaria, borderRadius: 24, padding: 20, gap: 8, ...sombra },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  destaqueTitulo: { flexShrink: 1, fontSize: 16, fontWeight: '700', color: '#fff' },
  destaqueRotulo: { fontSize: 13, color: cores.primariaSuave },
  destaqueValor: { fontSize: 40, fontWeight: '800', color: '#fff' },
  seloDestaque: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 3, paddingHorizontal: 8,
    borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.18)',
  },
  seloUltrapassado: { backgroundColor: cores.erro },
  seloDestaqueTexto: { fontSize: 12, fontWeight: '700', color: '#fff' },
  avisoForte: {
    flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start',
    backgroundColor: cores.erro, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 14,
  },
  avisoForteValor: { fontSize: 32, fontWeight: '800', color: '#fff' },
  barraTrilho: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden', marginTop: 4 },
  barraPreenchida: { height: 8, borderRadius: 4, backgroundColor: cores.fundo },

  atalhos: { flexDirection: 'row', gap: 12 },
  atalho: {
    flex: 1, minHeight: 52, borderRadius: 16, backgroundColor: cores.cartao, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8, ...sombra,
  },
  atalhoTexto: { fontSize: 15, fontWeight: '700', color: cores.primaria },

  cartao: { backgroundColor: cores.cartao, borderRadius: 20, padding: 16, gap: 12, ...sombra },
  semOrcamento: { fontSize: 16, fontWeight: '700', color: cores.texto },
  cabecalhoSeccao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seccao: { fontSize: 18, fontWeight: '700', color: cores.texto },
  verTodasToque: { minHeight: 44, justifyContent: 'center' },
  verTodas: { fontSize: 15, fontWeight: '700', color: cores.primaria },
  vazio: { fontSize: 15, color: cores.textoSecundario, paddingVertical: 8 },
  linhaCompra: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconeLista: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: cores.primariaSuave,
    alignItems: 'center', justifyContent: 'center',
  },
  textoCompra: { flex: 1, gap: 2 },
  nomeCompra: { fontSize: 16, fontWeight: '700', color: cores.texto },
  detalheCompra: { fontSize: 13, color: cores.textoSecundario },
  botoes: { flexDirection: 'row', gap: 10 },
  botaoPrimario: {
    minHeight: 52, borderRadius: 16, backgroundColor: cores.primaria,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  botaoFlex: { flex: 1 },
  botaoPrimarioTexto: { color: '#fff', fontSize: 15, fontWeight: '700' },
  botaoSecundario: {
    minHeight: 52, borderRadius: 16, backgroundColor: cores.primariaSuave,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  botaoSecundarioTexto: { color: cores.primaria, fontSize: 15, fontWeight: '700' },
  premido: { opacity: 0.6 },
  caixaErro: { backgroundColor: cores.erroSuave, borderRadius: 12, padding: 12, gap: 12 },
  erro: { color: cores.erro, fontSize: 15 },
});
