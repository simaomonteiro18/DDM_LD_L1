import { View, Text, Pressable, StyleSheet } from 'react-native';
import { listarArtigos, idDoTipo } from '../api/artigos';
import { listarTiposArtigo } from '../api/tiposArtigo';
import { cores } from '../tema';

// Carrega os tipos e os artigos, ordenados por nome, para usar no SeletorArtigo
export async function carregarTiposEArtigos() {
  const [tipos, artigos] = await Promise.all([listarTiposArtigo(), listarArtigos()]);
  tipos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
  artigos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
  return { tipos, artigos };
}

// Escolha do artigo: primeiro o tipo, depois o artigo filtrado por esse tipo (regra 11 do enunciado).
// onChange(tipoId, artigoId) recebe sempre os dois valores.
export default function SeletorArtigo({ tipos, artigos, tipoId, artigoId, onChange }) {
  const artigosDoTipo = tipoId === null ? [] : artigos.filter((a) => idDoTipo(a) === tipoId);

  function escolherTipo(id) {
    // O artigo escolhido deixa de valer se nao for do tipo novo
    const continua = artigos.some((a) => a.id === artigoId && idDoTipo(a) === id);
    onChange(id, continua ? artigoId : null);
  }

  return (
    <>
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
                onPress={() => onChange(tipoId, artigo.id)}
              />
            ))}
          </View>
        )}
      </View>
    </>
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
  label: { fontSize: 14, fontWeight: '700', marginBottom: 8, color: cores.texto },
  aviso: { fontSize: 14, color: cores.textoSecundario },
  grelha: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcao: {
    minHeight: 44, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1.5, borderColor: cores.borda,
    backgroundColor: cores.cartao, alignItems: 'center', justifyContent: 'center',
  },
  opcaoSelecionada: { backgroundColor: cores.texto, borderColor: cores.texto },
  opcaoTexto: { fontSize: 14, fontWeight: '700', color: cores.texto },
  opcaoTextoSelecionado: { color: '#fff' },
});
