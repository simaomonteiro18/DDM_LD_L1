import { useEffect, useState } from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { obterServidor } from '../api/client';
import { cores } from '../tema';

// O Wikimedia recusa (403) o User-Agent generico do Android, por isso a app identifica-se
const USER_AGENT = 'iShopping/1.0 (projeto academico ISTEC)';

// Imagem quadrada de um artigo. Sem url, ou se a imagem falhar, mostra um icone no mesmo tamanho.
export default function ImagemArtigo({ url, tamanho = 44 }) {
  const [falhou, setFalhou] = useState(false);

  // Um url novo merece nova tentativa
  useEffect(() => {
    setFalhou(false);
  }, [url]);

  const dimensoes = { width: tamanho, height: tamanho, borderRadius: Math.round(tamanho / 4) };

  if (!url || falhou) {
    return (
      <View style={[s.semImagem, dimensoes]}>
        <Ionicons name="image-outline" size={Math.round(tamanho / 2)} color={cores.primaria} />
      </View>
    );
  }

  // Caminhos como /imagens/artigos/arroz.jpg vem do nosso backend, na raiz do servidor (sem /api)
  const fonte = url.startsWith('/')
    ? { uri: `${obterServidor()}${url}` }
    : { uri: url, headers: { 'User-Agent': USER_AGENT } };

  return (
    <Image
      source={fonte}
      style={[s.imagem, dimensoes]}
      resizeMode="cover"
      onError={() => setFalhou(true)}
    />
  );
}

const s = StyleSheet.create({
  semImagem: { backgroundColor: cores.primariaSuave, alignItems: 'center', justifyContent: 'center' },
  imagem: { backgroundColor: cores.primariaSuave },
});
