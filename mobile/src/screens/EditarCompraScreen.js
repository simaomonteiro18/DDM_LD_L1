import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
  ScrollView, View, Text, TextInput, Pressable, ActivityIndicator, Alert, RefreshControl, StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import {
  obterCompra, criarCompra, atualizarCompra, listarItens, apagarItem, repetirCompra,
} from '../api/compras';
import { mensagemDeErro } from '../api/client';
import { formatarDataHora, formatarEuro, nomeUtilizador } from '../utils/formatar';
import { cores } from '../tema';

// Formulario g: criar e alterar uma compra planeada e os seus itens previstos.
// Modos: sem idCompra cria; compra aberta edita; compra fechada so mostra.
export default function EditarCompraScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { idCompra, detalhe } = route.params ?? {};

  const [compra, setCompra] = useState(null);
  const [itens, setItens] = useState([]);
  const [nome, setNome] = useState(detalhe ?? '');
  const [aCarregar, setACarregar] = useState(Boolean(idCompra));
  const [aAtualizar, setAAtualizar] = useState(false);
  const [erroCarregar, setErroCarregar] = useState('');
  const [erro, setErro] = useState('');
  const [aGuardar, setAGuardar] = useState(false);
  const [aApagar, setAApagar] = useState(null); // id do item a apagar
  const [aRepetir, setARepetir] = useState(false);
  // Nome vindo do servidor, para nao apagar o que o utilizador esta a escrever ao recarregar
  const nomeServidor = useRef(null);

  const fechada = Boolean(compra?.fechada);

  useLayoutEffect(() => {
    const titulo = !idCompra ? 'Nova compra' : fechada ? 'Compra fechada' : 'Editar compra';
    navigation.setOptions({ title: titulo });
  }, [navigation, idCompra, fechada]);

  const carregar = useCallback(async () => {
    if (!idCompra) return;
    try {
      const [dadosCompra, dadosItens] = await Promise.all([obterCompra(idCompra), listarItens(idCompra)]);
      setCompra(dadosCompra);
      setItens(dadosItens);
      setNome((atual) => (nomeServidor.current !== null && atual !== nomeServidor.current ? atual : dadosCompra.nome));
      nomeServidor.current = dadosCompra.nome;
      setErroCarregar('');
    } catch (e) {
      setErroCarregar(mensagemDeErro(e, 'Não foi possível carregar a compra.'));
    } finally {
      setACarregar(false);
      setAAtualizar(false);
    }
  }, [idCompra]);

  // Recarrega sempre que se volta a este ecra (ex.: depois de adicionar ou editar um item)
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  // 409: a compra foi fechada entretanto, recarrega para mostrar o modo leitura
  function tratarErro(e, porDefeito) {
    const mensagem = mensagemDeErro(e, porDefeito);
    if (e?.response?.status === 409) carregar();
    return mensagem;
  }

  async function guardarNome() {
    const nomeLimpo = nome.trim();
    if (!nomeLimpo) {
      setErro('Indica o nome da compra (ex.: Compras da semana).');
      return;
    }

    setErro('');
    setAGuardar(true);
    try {
      if (idCompra) {
        const atualizada = await atualizarCompra(idCompra, { nome: nomeLimpo });
        setCompra(atualizada);
        setNome(atualizada.nome);
        nomeServidor.current = atualizada.nome;
      } else {
        const nova = await criarCompra({ nome: nomeLimpo });
        // Passa para o modo editar desta compra, para se poderem adicionar itens logo
        nomeServidor.current = nova.nome;
        setCompra(nova);
        setItens([]);
        setNome(nova.nome);
        navigation.setParams({ idCompra: nova.id, detalhe: nova.nome });
      }
    } catch (e) {
      setErro(tratarErro(e, 'Não foi possível guardar a compra.'));
    } finally {
      setAGuardar(false);
    }
  }

  function confirmarRepetir() {
    Alert.alert(
      'Repetir compra',
      'Criar uma compra nova com os mesmos artigos?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Repetir', onPress: repetir },
      ],
    );
  }

  // A compra fechada fica igual; abre-se a compra nova em modo editar
  async function repetir() {
    setErro('');
    setARepetir(true);
    try {
      const novaCompra = await repetirCompra(idCompra);
      navigation.replace('EditarCompra', { idCompra: novaCompra.id, detalhe: novaCompra.nome });
    } catch (e) {
      setErro(tratarErro(e, 'Não foi possível repetir a compra.'));
      setARepetir(false);
    }
  }

  function confirmarApagar(item) {
    Alert.alert(
      'Apagar item',
      `Tens a certeza que queres apagar "${item.artigo?.nome}" desta compra?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar',
          style: 'destructive',
          onPress: async () => {
            setAApagar(item.id);
            try {
              await apagarItem(idCompra, item.id);
              setItens((lista) => lista.filter((i) => i.id !== item.id));
            } catch (e) {
              Alert.alert('Erro', tratarErro(e, 'Não foi possível apagar o item.'));
            } finally {
              setAApagar(null);
            }
          },
        },
      ],
    );
  }

  if (aCarregar) {
    return (
      <View style={s.centro}>
        <ActivityIndicator size="large" color={cores.primaria} />
      </View>
    );
  }

  // Sem a compra nao ha nada para mostrar: so a mensagem e o botao para tentar outra vez
  if (idCompra && !compra) {
    return (
      <View style={[s.ecra, { padding: 20 }]}>
        <View style={s.caixaErro}>
          <Text style={s.erroTexto}>{erroCarregar || 'Não foi possível carregar a compra.'}</Text>
          <Pressable
            style={s.botaoSecundario}
            onPress={() => { setACarregar(true); carregar(); }}
            accessibilityRole="button"
          >
            <Text style={s.botaoSecundarioTexto}>Tentar outra vez</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const previstos = itens.filter((i) => i.tipo === 'PREVISTO');
  const naoPrevistos = itens.filter((i) => i.tipo === 'NAO_PREVISTO');

  return (
    <ScrollView
      style={s.ecra}
      contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: insets.bottom + 24 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={idCompra ? (
        <RefreshControl refreshing={aAtualizar} onRefresh={() => { setAAtualizar(true); carregar(); }} />
      ) : undefined}
    >
      {erroCarregar ? <Text style={s.erro}>{erroCarregar}</Text> : null}

      {fechada ? (
        <Text style={s.nomeCompra}>{compra.nome}</Text>
      ) : (
        <View style={{ gap: 12 }}>
          <View>
            <Text style={s.label}>Nome</Text>
            <TextInput
              style={s.input}
              value={nome}
              onChangeText={setNome}
              placeholder="Compras da semana"
              maxLength={100}
            />
          </View>
          {erro ? <Text style={s.erro}>{erro}</Text> : null}
          <Pressable style={[s.botao, aGuardar && { opacity: 0.6 }]} onPress={guardarNome} disabled={aGuardar}>
            {aGuardar ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={s.botaoTexto}>{idCompra ? 'Guardar nome' : 'Guardar'}</Text>
            )}
          </Pressable>
        </View>
      )}

      {fechada ? (
        <Pressable
          style={[s.botaoSecundario, aRepetir && { opacity: 0.6 }]}
          onPress={confirmarRepetir}
          disabled={aRepetir}
          accessibilityRole="button"
          accessibilityState={{ disabled: aRepetir, busy: aRepetir }}
        >
          {aRepetir ? (
            <ActivityIndicator color={cores.texto} />
          ) : (
            <Text style={s.botaoSecundarioTexto}>Repetir compra</Text>
          )}
        </Pressable>
      ) : null}

      {fechada && erro ? <Text style={s.erro}>{erro}</Text> : null}

      {compra ? <Auditoria compra={compra} /> : null}

      {idCompra ? (
        <View style={{ gap: 10 }}>
          <Text style={s.seccao}>Itens previstos</Text>
          {fechada ? null : (
            <Pressable
              style={s.botaoNovo}
              onPress={() => navigation.navigate('ItemPrevistoForm', { idCompra })}
            >
              <Text style={s.botaoNovoTexto}>+ Adicionar item</Text>
            </Pressable>
          )}
          {previstos.length === 0 ? (
            <Text style={s.vazio}>
              {fechada ? 'Esta compra não tinha itens previstos.' : 'Ainda não há itens. Adiciona o primeiro.'}
            </Text>
          ) : (
            previstos.map((item) => (
              <CartaoItem
                key={item.id}
                item={item}
                fechada={fechada}
                aApagar={aApagar === item.id}
                onEditar={() => navigation.navigate('ItemPrevistoForm', { idCompra, item })}
                onApagar={() => confirmarApagar(item)}
              />
            ))
          )}

          {naoPrevistos.length > 0 ? (
            <>
              <Text style={[s.seccao, { marginTop: 8 }]}>Itens não previstos</Text>
              {naoPrevistos.map((item) => (
                <CartaoItem key={item.id} item={item} fechada />
              ))}
            </>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

// Quem criou, alterou e fechou a compra, e quando
function Auditoria({ compra }) {
  return (
    <View style={s.cartaoAuditoria}>
      <Text style={s.auditoria}>
        Criada por {nomeUtilizador(compra.criadoPor) ?? '—'} em {formatarDataHora(compra.dataCriacao)}
      </Text>
      {compra.alteradoPor ? (
        <Text style={s.auditoria}>
          Alterada por {nomeUtilizador(compra.alteradoPor)} em {formatarDataHora(compra.dataAlterado)}
        </Text>
      ) : null}
      {compra.fechada ? (
        <Text style={s.auditoria}>
          Fechada por {nomeUtilizador(compra.fechadaPor) ?? '—'} em {formatarDataHora(compra.dataFechada)}
        </Text>
      ) : null}
    </View>
  );
}

// Um item da compra. So leitura quando a compra esta fechada ou o item nao e previsto.
function CartaoItem({ item, fechada, aApagar, onEditar, onApagar }) {
  const naoPrevisto = item.tipo === 'NAO_PREVISTO';
  const adquirido = item.quantidadeAdquirida != null;

  const conteudo = (
    <>
      <View style={s.linhaNome}>
        <Text style={s.nome}>{item.artigo?.nome}</Text>
        {naoPrevisto ? <Text style={s.selo}>Não previsto</Text> : null}
      </View>
      {item.artigo?.tipo?.nome ? <Text style={s.detalhe}>{item.artigo.tipo.nome}</Text> : null}
      {naoPrevisto ? null : <Text style={s.detalhe}>Quantidade prevista: {item.quantidadePrevista}</Text>}
      {adquirido ? (
        <Text style={s.detalhe}>
          Quantidade adquirida: {item.quantidadeAdquirida} · Preço unitário: {formatarEuro(item.precoUnitario)}
        </Text>
      ) : fechada ? (
        <Text style={s.detalhe}>Não adquirido</Text>
      ) : null}
      {item.observacoes ? <Text style={s.observacoes}>{item.observacoes}</Text> : null}
    </>
  );

  if (fechada) {
    return (
      <View style={s.cartao}>
        <View style={s.cartaoInfo}>{conteudo}</View>
      </View>
    );
  }

  return (
    <View style={s.cartao}>
      <Pressable style={s.cartaoInfo} onPress={onEditar} accessibilityLabel={`Editar o item ${item.artigo?.nome}`}>
        {conteudo}
      </Pressable>
      <Pressable
        style={[s.botaoApagar, aApagar && { opacity: 0.6 }]}
        onPress={onApagar}
        disabled={aApagar}
        accessibilityLabel={`Apagar o item ${item.artigo?.nome}`}
      >
        {aApagar ? <ActivityIndicator color={cores.erro} /> : <Text style={s.botaoApagarTexto}>Apagar</Text>}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  ecra: { flex: 1, backgroundColor: cores.fundo },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.fundo },
  label: { fontSize: 14, fontWeight: '700', marginBottom: 8, color: cores.texto },
  input: {
    height: 52, borderWidth: 1.5, borderColor: cores.borda, borderRadius: 12,
    paddingHorizontal: 16, fontSize: 16, backgroundColor: cores.cartao,
  },
  nomeCompra: { fontSize: 22, fontWeight: '800', color: cores.texto },
  erro: { color: cores.erro, backgroundColor: cores.erroSuave, padding: 12, borderRadius: 10 },
  caixaErro: { backgroundColor: cores.erroSuave, borderRadius: 12, padding: 14, gap: 12 },
  erroTexto: { color: cores.erro, fontSize: 15 },
  botao: { height: 54, borderRadius: 14, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center' },
  botaoTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
  botaoSecundario: {
    minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: cores.borda, backgroundColor: cores.cartao,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  botaoSecundarioTexto: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  cartaoAuditoria: {
    backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.bordaSuave, borderRadius: 14,
    padding: 14, gap: 4,
  },
  auditoria: { fontSize: 14, color: cores.textoSecundario },
  seccao: { fontSize: 18, fontWeight: '800', color: cores.texto },
  botaoNovo: {
    height: 52, borderRadius: 14, backgroundColor: cores.primaria,
    alignItems: 'center', justifyContent: 'center',
  },
  botaoNovoTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
  vazio: { textAlign: 'center', color: cores.textoSecundario, marginTop: 12, fontSize: 15 },
  cartao: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: cores.cartao,
    borderWidth: 1, borderColor: cores.bordaSuave, borderRadius: 14, paddingRight: 8,
  },
  cartaoInfo: { flex: 1, paddingVertical: 14, paddingHorizontal: 16, gap: 4 },
  linhaNome: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  nome: { fontSize: 16, fontWeight: '700', color: cores.texto },
  selo: {
    fontSize: 12, fontWeight: '700', color: cores.texto, backgroundColor: cores.bordaSuave,
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden',
  },
  detalhe: { fontSize: 14, color: cores.textoSecundario },
  observacoes: { fontSize: 14, color: cores.texto, fontStyle: 'italic' },
  botaoApagar: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  botaoApagarTexto: { color: cores.erro, fontWeight: '700', fontSize: 14 },
});
