import { useEffect, useLayoutEffect, useState } from 'react';
import {
  ScrollView, View, Text, TextInput, Pressable, ActivityIndicator, Alert, StyleSheet,
} from 'react-native';
import { adicionarItemPrevisto, atualizarItem } from '../api/compras';
import { listarArtigos, idDoTipo } from '../api/artigos';
import { listarTiposArtigo } from '../api/tiposArtigo';
import { mensagemDeErro } from '../api/client';
import { cores } from '../tema';

// Adicionar ou editar um item previsto de uma compra aberta
export default function ItemPrevistoFormScreen({ navigation, route }) {
  const { idCompra } = route.params ?? {};
  // Se vier um item nos parametros, estamos a editar; senao, a adicionar
  const existente = route.params?.item;

  const [tipos, setTipos] = useState([]);
  const [artigos, setArtigos] = useState([]);
  const [tipoId, setTipoId] = useState(existente ? idDoTipo(existente.artigo) : null);
  const [artigoId, setArtigoId] = useState(existente?.artigo?.id ?? null);
  const [quantidade, setQuantidade] = useState(existente ? String(existente.quantidadePrevista ?? '') : '1');
  const [aCarregar, setACarregar] = useState(true);
  const [erro, setErro] = useState('');
  const [aGuardar, setAGuardar] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: existente ? 'Editar item' : 'Novo item' });
  }, [navigation, existente]);

  useEffect(() => {
    (async () => {
      try {
        const [listaTipos, listaArtigos] = await Promise.all([listarTiposArtigo(), listarArtigos()]);
        listaTipos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
        listaArtigos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
        setTipos(listaTipos);
        setArtigos(listaArtigos);
      } catch (e) {
        setErro(mensagemDeErro(e, 'Não foi possível carregar os tipos e os artigos.'));
      } finally {
        setACarregar(false);
      }
    })();
  }, []);

  // A escolha do tipo filtra os artigos (regra 11 do enunciado)
  const artigosDoTipo = tipoId === null ? [] : artigos.filter((a) => idDoTipo(a) === tipoId);

  function escolherTipo(id) {
    setTipoId(id);
    // O artigo escolhido deixa de valer se nao for do tipo novo
    if (!artigos.some((a) => a.id === artigoId && idDoTipo(a) === id)) setArtigoId(null);
    setErro('');
  }

  async function guardar() {
    if (tipoId === null) {
      setErro('Escolhe o tipo de artigo.');
      return;
    }
    if (artigoId === null) {
      setErro('Escolhe o artigo.');
      return;
    }
    const texto = quantidade.trim();
    if (!/^\d+$/.test(texto) || Number(texto) <= 0) {
      setErro('A quantidade prevista tem de ser um número inteiro maior que zero.');
      return;
    }

    setErro('');
    setAGuardar(true);
    try {
      const quantidadePrevista = Number(texto);
      if (existente) {
        // O PUT substitui o item todo: manter a aquisicao se o item ja foi adquirido
        const dados = { idArtigo: artigoId, quantidadePrevista };
        if (existente.quantidadeAdquirida != null) {
          dados.quantidadeAdquirida = existente.quantidadeAdquirida;
          dados.precoUnitario = existente.precoUnitario;
        }
        await atualizarItem(idCompra, existente.id, dados);
      } else {
        await adicionarItemPrevisto(idCompra, { idArtigo: artigoId, quantidadePrevista });
      }
      navigation.goBack();
    } catch (e) {
      const mensagem = mensagemDeErro(e, 'Não foi possível guardar o item.');
      if (e?.response?.status === 409) {
        // A compra foi fechada entretanto: o ecra da compra recarrega em modo leitura ao voltar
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
    <ScrollView style={s.ecra} contentContainerStyle={{ padding: 20, gap: 18 }} keyboardShouldPersistTaps="handled">
      <View>
        <Text style={s.label}>Tipo de artigo</Text>
        {tipos.length === 0 ? (
          <Text style={s.aviso}>Ainda não há tipos de artigo. Cria primeiro um tipo em Mais › Tipos de artigo.</Text>
        ) : (
          <View style={s.grelha}>
            {tipos.map((tipo) => (
              <Opcao
                key={tipo.id}
                texto={tipo.nome}
                selecionado={tipo.id === tipoId}
                onPress={() => escolherTipo(tipo.id)}
              />
            ))}
          </View>
        )}
      </View>

      <View>
        <Text style={s.label}>Artigo</Text>
        {tipoId === null ? (
          <Text style={s.aviso}>Escolhe primeiro o tipo de artigo.</Text>
        ) : artigosDoTipo.length === 0 ? (
          <Text style={s.aviso}>Não há artigos deste tipo. Cria-os em Mais › Artigos.</Text>
        ) : (
          <View style={s.grelha}>
            {artigosDoTipo.map((artigo) => (
              <Opcao
                key={artigo.id}
                texto={artigo.nome}
                selecionado={artigo.id === artigoId}
                onPress={() => { setArtigoId(artigo.id); setErro(''); }}
              />
            ))}
          </View>
        )}
      </View>

      <View>
        <Text style={s.label}>Quantidade prevista</Text>
        <TextInput
          style={s.input}
          value={quantidade}
          onChangeText={setQuantidade}
          placeholder="1"
          keyboardType="number-pad"
          maxLength={6}
        />
      </View>

      {erro ? <Text style={s.erro}>{erro}</Text> : null}

      <Pressable style={[s.botao, aGuardar && { opacity: 0.6 }]} onPress={guardar} disabled={aGuardar}>
        {aGuardar ? <ActivityIndicator color="#fff" /> : <Text style={s.botaoTexto}>Guardar</Text>}
      </Pressable>
    </ScrollView>
  );
}

function Opcao({ texto, selecionado, onPress }) {
  return (
    <Pressable
      style={[s.opcao, selecionado && s.opcaoSelecionada]}
      onPress={onPress}
      accessibilityState={{ selected: selecionado }}
    >
      <Text style={[s.opcaoTexto, selecionado && s.opcaoTextoSelecionado]}>{texto}</Text>
    </Pressable>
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
  aviso: { fontSize: 14, color: cores.textoSecundario },
  grelha: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcao: {
    minHeight: 44, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1.5, borderColor: cores.borda,
    backgroundColor: cores.cartao, alignItems: 'center', justifyContent: 'center',
  },
  opcaoSelecionada: { backgroundColor: cores.texto, borderColor: cores.texto },
  opcaoTexto: { fontSize: 14, fontWeight: '700', color: cores.texto },
  opcaoTextoSelecionado: { color: '#fff' },
  erro: { color: cores.erro, backgroundColor: cores.erroSuave, padding: 12, borderRadius: 10 },
  botao: { height: 54, borderRadius: 14, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center' },
  botaoTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
