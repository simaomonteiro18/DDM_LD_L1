import { useEffect, useState } from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cores } from '../tema';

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

  return (
    <Image
      source={{ uri: url }}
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
