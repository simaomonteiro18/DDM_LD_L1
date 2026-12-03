import { useCallback, useRef, useState } from 'react';
import {
  View, Text, Pressable, FlatList, ActivityIndicator, RefreshControl, Alert, StyleSheet,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { listarCompras, apagarCompra } from '../api/compras';
import { mensagemDeErro } from '../api/client';
import { nomeUtilizador, formatarDiaMesLisboa } from '../utils/formatar';
import { cores, sombra } from '../tema';

// Opcoes do filtro: valor enviado em ?fechada= (undefined = todas)
const FILTROS = [
  { id: 'todas', titulo: 'Todas', fechada: undefined, vazio: 'Ainda não há compras. Cria a primeira.' },
  { id: 'abertas', titulo: 'Abertas', fechada: false, vazio: 'Não há compras abertas.' },
  { id: 'fechadas', titulo: 'Fechadas', fechada: true, vazio: 'Não há compras fechadas.' },
];

// Separador Compras (formulario f): todas as compras ou filtradas pelo estado
export default function ComprasScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [filtro, setFiltro] = useState(FILTROS[0]);
  const [compras, setCompras] = useState([]);
  const [erro, setErro] = useState('');
  const [aCarregar, setACarregar] = useState(true);
  const [aAtualizar, setAAtualizar] = useState(false);
  const [aApagar, setAApagar] = useState(null);
  // Guarda o ultimo filtro pedido, para ignorar respostas antigas
  const pedido = useRef(0);

  const carregar = useCallback(async (opcao) => {
    const numero = ++pedido.current;
    try {
      const dados = await listarCompras(opcao.fechada);
      if (numero !== pedido.current) return;
      setCompras(Array.isArray(dados) ? dados : []);
      setErro('');
    } catch (e) {
      if (numero !== pedido.current) return;
      setErro(mensagemDeErro(e, 'Não foi possível carregar as compras.'));
    } finally {
      if (numero === pedido.current) {
        setACarregar(false);
        setAAtualizar(false);
      }
    }
  }, []);

  // Recarrega sempre que se volta a este separador
  useFocusEffect(useCallback(() => { carregar(filtro); }, [carregar, filtro]));

  function escolherFiltro(opcao) {
    if (opcao.id === filtro.id) return;
    setFiltro(opcao);
    setACarregar(true);
    setCompras([]);
  }

  function atualizar() {
    setAAtualizar(true);
    carregar(filtro);
  }

  function tentarOutraVez() {
    setACarregar(true);
    carregar(filtro);
  }

  function confirmarApagar(compra) {
    Alert.alert(
      'Apagar compra',
      `Tens a certeza que queres apagar a compra "${compra.nome}"? Os itens também são apagados.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Apagar', style: 'destructive', onPress: () => apagar(compra) },
      ],
    );
  }

  async function apagar(compra) {
    setAApagar(compra.id);
    try {
      await apagarCompra(compra.id);
      setCompras((lista) => lista.filter((c) => c.id !== compra.id));
    } catch (e) {
      Alert.alert('Erro', mensagemDeErro(e, 'Não foi possível apagar a compra.'));
      // Ex.: 409 se a compra entretanto foi fechada
      carregar(filtro);
    } finally {
      setAApagar(null);
    }
  }

  return (
    <View style={s.ecra}>
      <View style={[s.cabecalho, { paddingTop: insets.top + 24 }]}>
        <Text style={s.titulo}>Compras</Text>
        <Pressable
          style={({ pressed }) => [s.botaoNova, pressed && s.premido]}
          onPress={() => navigation.navigate('EditarCompra')}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={s.botaoNovaTexto}>Nova compra</Text>
        </Pressable>
      </View>

      <View style={s.filtro} accessibilityRole="tablist">
        {FILTROS.map((opcao) => {
          const ativo = opcao.id === filtro.id;
          return (
            <Pressable
              key={opcao.id}
              style={[s.opcao, ativo && s.opcaoAtiva]}
              onPress={() => escolherFiltro(opcao)}
              accessibilityRole="tab"
              accessibilityState={{ selected: ativo }}
            >
              <Text style={[s.opcaoTexto, ativo && s.opcaoTextoAtiva]}>{opcao.titulo}</Text>
            </Pressable>
          );
        })}
      </View>

      {aCarregar ? (
        <View style={s.centro}>
          <ActivityIndicator size="large" color={cores.primaria} />
        </View>
      ) : (
        <FlatList
          data={erro ? [] : compras}
          keyExtractor={(compra) => String(compra.id)}
          contentContainerStyle={s.lista}
          refreshControl={<RefreshControl refreshing={aAtualizar} onRefresh={atualizar} colors={[cores.primaria]} />}
          ListHeaderComponent={erro ? (
            <View style={s.caixaErro}>
              <Text style={s.erro}>{erro}</Text>
              <Pressable
                style={({ pressed }) => [s.botaoSecundario, pressed && s.premido]}
                onPress={tentarOutraVez}
                accessibilityRole="button"
              >
                <Text style={s.botaoSecundarioTexto}>Tentar outra vez</Text>
              </Pressable>
            </View>
          ) : null}
          ListEmptyComponent={erro ? null : <Text style={s.vazio}>{filtro.vazio}</Text>}
          renderItem={({ item }) => (
            <CartaoCompra
              compra={item}
              aApagar={aApagar === item.id}
              bloqueado={aApagar !== null}
              onAbrir={() => navigation.navigate('EditarCompra', { idCompra: item.id, detalhe: item.nome })}
              onIniciar={() => navigation.navigate('ModoCompra', { idCompra: item.id, detalhe: item.nome })}
              onApagar={() => confirmarApagar(item)}
            />
          )}
        />
      )}
    </View>
  );
}

function CartaoCompra({ compra, aApagar, bloqueado, onAbrir, onIniciar, onApagar }) {
  const total = compra.totalItensPrevistos ?? 0;
  const itens = total === 1 ? '1 item previsto' : `${total} itens previstos`;
  const autoria = compra.fechada
    ? `Fechada por ${nomeUtilizador(compra.fechadaPor) ?? '—'} a ${formatarDiaMesLisboa(compra.dataFechada)}`
    : `Criada por ${nomeUtilizador(compra.criadoPor) ?? '—'} a ${formatarDiaMesLisboa(compra.dataCriacao)}`;

  return (
    <View style={s.cartao}>
      <Pressable
        style={({ pressed }) => [s.cartaoToque, pressed && s.premido]}
        onPress={onAbrir}
        disabled={bloqueado}
        accessibilityRole="button"
        accessibilityLabel={`Abrir a compra ${compra.nome}`}
      >
        <View style={s.cartaoTexto}>
          <View style={s.linhaNome}>
            <Text style={s.nome} numberOfLines={2}>{compra.nome}</Text>
            <View style={[s.selo, compra.fechada ? s.seloFechada : s.seloAberta]}>
              <Text style={[s.seloTexto, compra.fechada ? s.seloTextoFechada : s.seloTextoAberta]}>
                {compra.fechada ? 'Fechada' : 'Aberta'}
              </Text>
            </View>
          </View>
          <Text style={s.detalhe}>{itens}</Text>
          <Text style={s.detalhe}>{autoria}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={cores.textoSecundario} />
      </Pressable>

      {!compra.fechada ? (
        <View style={s.botoes}>
          <Pressable
            style={({ pressed }) => [s.botaoPrimario, s.botaoFlex, (pressed || bloqueado) && s.premido]}
            onPress={onIniciar}
            disabled={bloqueado}
            accessibilityRole="button"
            accessibilityLabel={`Iniciar a compra ${compra.nome}`}
          >
            <Text style={s.botaoPrimarioTexto}>Iniciar compra</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [s.botaoApagar, (pressed || bloqueado) && s.premido]}
            onPress={onApagar}
            disabled={bloqueado}
            accessibilityRole="button"
            accessibilityLabel={`Apagar a compra ${compra.nome}`}
            accessibilityState={{ disabled: bloqueado, busy: aApagar }}
          >
            {aApagar ? (
              <ActivityIndicator color={cores.erro} />
            ) : (
              <Text style={s.botaoApagarTexto}>Apagar</Text>
            )}
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  ecra: { flex: 1, backgroundColor: cores.fundo },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  cabecalho: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20,
  },
  titulo: { fontSize: 26, fontWeight: '800', color: cores.texto },
  botaoNova: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 14,
    borderRadius: 14, backgroundColor: cores.primaria,
  },
  botaoNovaTexto: { color: '#fff', fontSize: 15, fontWeight: '700' },

  filtro: {
    flexDirection: 'row', marginHorizontal: 20, marginTop: 16, marginBottom: 12, padding: 4,
    borderRadius: 14, backgroundColor: cores.primariaSuave,
  },
  opcao: { flex: 1, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  opcaoAtiva: { backgroundColor: cores.cartao, ...sombra },
  opcaoTexto: { fontSize: 14, fontWeight: '600', color: cores.textoSecundario },
  opcaoTextoAtiva: { color: cores.primaria, fontWeight: '700' },

  lista: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 24, gap: 12 },
  vazio: { textAlign: 'center', color: cores.textoSecundario, marginTop: 40, fontSize: 15 },

  cartao: { backgroundColor: cores.cartao, borderRadius: 20, padding: 16, gap: 12, ...sombra },
  cartaoToque: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  cartaoTexto: { flex: 1, gap: 4 },
  linhaNome: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  nome: { flexShrink: 1, fontSize: 16, fontWeight: '700', color: cores.texto },
  selo: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999 },
  seloAberta: { backgroundColor: cores.primariaSuave },
  seloFechada: { backgroundColor: cores.bordaSuave },
  seloTexto: { fontSize: 12, fontWeight: '700' },
  seloTextoAberta: { color: cores.primaria },
  seloTextoFechada: { color: '#334155' },
  detalhe: { fontSize: 13, color: cores.textoSecundario },

  botoes: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  botaoFlex: { flex: 1 },
  botaoPrimario: {
    minHeight: 52, borderRadius: 16, backgroundColor: cores.primaria,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  botaoPrimarioTexto: { color: '#fff', fontSize: 15, fontWeight: '700' },
  botaoApagar: { minHeight: 52, minWidth: 88, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  botaoApagarTexto: { color: cores.erro, fontSize: 15, fontWeight: '700' },
  botaoSecundario: {
    minHeight: 48, borderRadius: 16, backgroundColor: cores.primariaSuave,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  botaoSecundarioTexto: { color: cores.primaria, fontSize: 15, fontWeight: '700' },
  caixaErro: { backgroundColor: cores.erroSuave, borderRadius: 12, padding: 12, gap: 12 },
  erro: { color: cores.erro, fontSize: 15 },
  premido: { opacity: 0.6 },
});
