import { useLayoutEffect, useState } from 'react';
import {
  ScrollView, View, Text, TextInput, Pressable, ActivityIndicator, Alert, StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { atualizarItem } from '../api/compras';
import { mensagemDeErro } from '../api/client';
import {
  lerQuantidade, lerPreco, precoParaTexto, ERRO_QUANTIDADE_ADQUIRIDA, ERRO_PRECO,
} from '../utils/validar';
import { cores } from '../tema';

// Modo Compra: indicar a quantidade adquirida e o preco de um item previsto (regra 13)
export default function AdquirirItemScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { idCompra, item } = route.params ?? {};
  const adquirido = item?.quantidadeAdquirida != null;

  // Por defeito, a quantidade adquirida e a prevista
  const [quantidade, setQuantidade] = useState(String(item?.quantidadeAdquirida ?? item?.quantidadePrevista ?? ''));
  const [preco, setPreco] = useState(precoParaTexto(item?.precoUnitario));
  const [erro, setErro] = useState('');
  const [aGuardar, setAGuardar] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: item?.artigo?.nome ?? 'Item' });
  }, [navigation, item]);

  // Envia o PUT; sem aquisicao, o item volta a ficar por adquirir
  async function enviar(aquisicao) {
    setErro('');
    setAGuardar(true);
    try {
      await atualizarItem(idCompra, item.id, {
        idArtigo: item.artigo.id,
        quantidadePrevista: item.quantidadePrevista,
        ...aquisicao,
      });
      navigation.goBack();
    } catch (e) {
      const mensagem = mensagemDeErro(e, 'Não foi possível guardar o item.');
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

  function guardar() {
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
    enviar({ quantidadeAdquirida, precoUnitario });
  }

  if (!item) {
    return (
      <View style={[s.ecra, { padding: 20 }]}>
        <Text style={s.erro}>Não foi possível abrir o item.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={s.ecra} contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
      <View style={s.cartao}>
        <Text style={s.nome}>{item.artigo?.nome}</Text>
        {item.artigo?.tipo?.nome ? <Text style={s.detalhe}>{item.artigo.tipo.nome}</Text> : null}
        <Text style={s.detalhe}>Quantidade prevista: {item.quantidadePrevista}</Text>
      </View>

      <View>
        <Text style={s.label}>Quantidade adquirida</Text>
        <TextInput
          style={s.input}
          value={quantidade}
          onChangeText={setQuantidade}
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

      {erro ? <Text style={s.erro}>{erro}</Text> : null}

      <Pressable style={[s.botao, aGuardar && { opacity: 0.6 }]} onPress={guardar} disabled={aGuardar}>
        {aGuardar ? <ActivityIndicator color="#fff" /> : <Text style={s.botaoTexto}>Guardar</Text>}
      </Pressable>

      {adquirido ? (
        <Pressable
          style={[s.botaoSecundario, aGuardar && { opacity: 0.6 }]}
          onPress={() => enviar({})}
          disabled={aGuardar}
          accessibilityRole="button"
        >
          <Text style={s.botaoSecundarioTexto}>Desmarcar</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  ecra: { flex: 1, backgroundColor: cores.fundo },
  cartao: {
    backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.bordaSuave, borderRadius: 14,
    padding: 16, gap: 4,
  },
  nome: { fontSize: 18, fontWeight: '800', color: cores.texto },
  detalhe: { fontSize: 14, color: cores.textoSecundario },
  label: { fontSize: 14, fontWeight: '700', marginBottom: 8, color: cores.texto },
  input: {
    height: 52, borderWidth: 1.5, borderColor: cores.borda, borderRadius: 12,
    paddingHorizontal: 16, fontSize: 16, backgroundColor: cores.cartao,
  },
  erro: { color: cores.erro, backgroundColor: cores.erroSuave, padding: 12, borderRadius: 10 },
  botao: { height: 54, borderRadius: 14, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center' },
  botaoTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
  botaoSecundario: {
    height: 54, borderRadius: 14, borderWidth: 1.5, borderColor: cores.borda, backgroundColor: cores.cartao,
    alignItems: 'center', justifyContent: 'center',
  },
  botaoSecundarioTexto: { color: cores.texto, fontSize: 16, fontWeight: '700' },
});
