import { useEffect, useLayoutEffect, useState } from 'react';
import {
  ScrollView, View, Text, TextInput, Pressable, ActivityIndicator, Alert, StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { adicionarItemNaoPrevisto, atualizarItem } from '../api/compras';
import { idDoTipo } from '../api/artigos';
import { mensagemDeErro } from '../api/client';
import SeletorArtigo, { carregarTiposEArtigos } from '../components/SeletorArtigo';
import {
  lerQuantidade, lerPreco, precoParaTexto, ERRO_QUANTIDADE_ADQUIRIDA, ERRO_PRECO,
} from '../utils/validar';
import { cores } from '../tema';

// Modo Compra: adicionar ou editar um artigo nao previsto, ja adquirido (regras 14 e 15)
export default function ItemNaoPrevistoFormScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { idCompra } = route.params ?? {};
  // Se vier um item nos parametros, estamos a editar; senao, a adicionar
  const existente = route.params?.item;

  const [tipos, setTipos] = useState([]);
  const [artigos, setArtigos] = useState([]);
  const [tipoId, setTipoId] = useState(existente ? idDoTipo(existente.artigo) : null);
  const [artigoId, setArtigoId] = useState(existente?.artigo?.id ?? null);
  const [quantidade, setQuantidade] = useState(existente ? String(existente.quantidadeAdquirida ?? '') : '1');
  const [preco, setPreco] = useState(precoParaTexto(existente?.precoUnitario));
  const [observacoes, setObservacoes] = useState(existente?.observacoes ?? '');
  const [aCarregar, setACarregar] = useState(true);
  const [erro, setErro] = useState('');
  const [aGuardar, setAGuardar] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: existente ? 'Editar não previsto' : 'Artigo não previsto' });
  }, [navigation, existente]);

  useEffect(() => {
    (async () => {
      try {
        const dados = await carregarTiposEArtigos();
        setTipos(dados.tipos);
        setArtigos(dados.artigos);
      } catch (e) {
        setErro(mensagemDeErro(e, 'Não foi possível carregar os tipos e os artigos.'));
      } finally {
        setACarregar(false);
      }
    })();
  }, []);

  async function guardar() {
    if (tipoId === null) {
      setErro('Escolhe o tipo de artigo.');
      return;
    }
    if (artigoId === null) {
      setErro('Escolhe o artigo.');
      return;
    }
    const quantidadeAdquirida = lerQuantidade(quantidade);
    if (quantidadeAdquirida === null) {
      setErro(ERRO_QUANTIDADE_ADQUIRIDA);
      return;
    }
    const precoUnitario = lerPreco(preco);
    if (precoUnitario === null) {
      setErro(ERRO_PRECO);
      return;
    }

    setErro('');
    setAGuardar(true);
    try {
      // Um nao previsto nunca leva quantidadePrevista
      const dados = {
        idArtigo: artigoId,
        quantidadeAdquirida,
        precoUnitario,
        observacoes: observacoes.trim() || null,
      };
      if (existente) {
        await atualizarItem(idCompra, existente.id, dados);
      } else {
        await adicionarItemNaoPrevisto(idCompra, dados);
      }
      navigation.goBack();
    } catch (e) {
      const mensagem = mensagemDeErro(e, 'Não foi possível guardar o artigo não previsto.');
      if (e?.response?.status === 409) {
        // A compra foi fechada entretanto: o Modo Compra recarrega em modo leitura ao voltar
        Alert.alert('Compra fechada', mensagem, [{ text: 'OK', onPress: () => navigation.goBack() }]);
      } else {
        setErro(mensagem);
      }
    } finally {
      setAGuardar(false);
    }
  }

  if (aCarregar) {
    return (
      <View style={s.centro}>
        <ActivityIndicator size="large" color={cores.primaria} />
      </View>
    );
  }

  return (
    <ScrollView style={s.ecra} contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
      <SeletorArtigo
        tipos={tipos}
        artigos={artigos}
        tipoId={tipoId}
        artigoId={artigoId}
        onChange={(novoTipo, novoArtigo) => { setTipoId(novoTipo); setArtigoId(novoArtigo); setErro(''); }}
      />

      <View>
        <Text style={s.label}>Quantidade adquirida</Text>
        <TextInput
          style={s.input}
          value={quantidade}
          onChangeText={setQuantidade}
          placeholder="1"
          keyboardType="number-pad"
          maxLength={6}
        />
      </View>

      <View>
        <Text style={s.label}>Preço unitário (€)</Text>
        <TextInput
          style={s.input}
          value={preco}
          onChangeText={setPreco}
          placeholder="1,99"
          keyboardType="decimal-pad"
          maxLength={11}
        />
      </View>

      <View>
        <Text style={s.label}>Observações (opcional)</Text>
        <TextInput
          style={[s.input, s.inputLongo]}
          value={observacoes}
          onChangeText={setObservacoes}
          placeholder="Estava em promoção"
          multiline
        />
      </View>

      {erro ? <Text style={s.erro}>{erro}</Text> : null}

      <Pressable style={[s.botao, aGuardar && { opacity: 0.6 }]} onPress={guardar} disabled={aGuardar}>
        {aGuardar ? <ActivityIndicator color="#fff" /> : <Text style={s.botaoTexto}>Guardar</Text>}
      </Pressable>
    </ScrollView>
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
  inputLongo: { height: 96, paddingTop: 12, textAlignVertical: 'top' },
  erro: { color: cores.erro, backgroundColor: cores.erroSuave, padding: 12, borderRadius: 10 },
  botao: { height: 54, borderRadius: 14, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center' },
  botaoTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
