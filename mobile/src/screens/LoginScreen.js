import { useCallback, useState } from 'react';
import {
  View, Text, TextInput, Pressable, ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api, { mensagemDeErro, obterServidor } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { cores } from '../tema';

export default function LoginScreen({ navigation }) {
  const { entrar } = useAuth();
  const insets = useSafeAreaInsets();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [erro, setErro] = useState('');
  const [aCarregar, setACarregar] = useState(false);
  const [servidor, setServidor] = useState(obterServidor());
  const [campoComFoco, setCampoComFoco] = useState(null);

  // Atualiza o endereço mostrado quando se volta do ecrã "Servidor"
  useFocusEffect(useCallback(() => { setServidor(obterServidor()); }, []));

  async function fazerLogin() {
    if (!username.trim() || !password) {
      setErro('Preenche o username e a palavra-passe.');
      return;
    }
    setErro('');
    setACarregar(true);
    try {
      const res = await api.post('/auth/login', { username: username.trim(), password });
      if (!res.data?.token) throw new Error('Resposta sem token');
      entrar(res.data);
    } catch (e) {
      setErro(mensagemDeErro(e, 'Username ou palavra-passe inválidos.'));
    } finally {
      setACarregar(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.ecra} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[s.conteudo, { paddingBottom: insets.bottom + 16 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[s.topo, { paddingTop: insets.top + 32 }]}>
          <View style={s.logo}>
            <Ionicons name="cart" size={34} color={cores.primaria} />
          </View>
          <Text style={s.titulo}>iShopping</Text>
          <Text style={s.frase}>
            As compras da casa, o orçamento do mês e o que falta comprar, tudo num só sítio.
          </Text>
        </View>

        <View style={s.formulario}>
          <Text style={s.entrar}>Entrar</Text>

          <View style={s.campo}>
            <Text style={s.label}>Username</Text>
            <TextInput
              style={[s.input, campoComFoco === 'username' && s.inputFoco]}
              value={username}
              onChangeText={setUsername}
              onFocus={() => setCampoComFoco('username')}
              onBlur={() => setCampoComFoco(null)}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
            />
          </View>

          <View style={s.campo}>
            <Text style={s.label}>Palavra-passe</Text>
            <TextInput
              style={[s.input, campoComFoco === 'password' && s.inputFoco]}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setCampoComFoco('password')}
              onBlur={() => setCampoComFoco(null)}
              secureTextEntry
              returnKeyType="go"
              onSubmitEditing={fazerLogin}
            />
          </View>

          {erro ? <Text style={s.erro}>{erro}</Text> : null}

          <Pressable
            style={({ pressed }) => [s.botao, (pressed || aCarregar) && s.premido]}
            onPress={fazerLogin}
            disabled={aCarregar}
            accessibilityRole="button"
            accessibilityState={{ disabled: aCarregar, busy: aCarregar }}
          >
            {aCarregar ? <ActivityIndicator color="#fff" /> : <Text style={s.botaoTexto}>Entrar</Text>}
          </Pressable>
        </View>

        <View style={s.rodape}>
          <Pressable
            style={({ pressed }) => [s.servidor, pressed && s.premido]}
            onPress={() => navigation.navigate('Servidor')}
            accessibilityRole="button"
          >
            <Ionicons name="settings-outline" size={18} color={cores.primaria} />
            <Text style={s.servidorTexto}>Configurar servidor</Text>
          </Pressable>
          <Text style={s.endereco}>{servidor}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  ecra: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flexGrow: 1 },
  topo: {
    backgroundColor: cores.primaria, paddingHorizontal: 24, paddingBottom: 32, gap: 12,
    borderBottomLeftRadius: 32, borderBottomRightRadius: 32,
  },
  logo: {
    width: 64, height: 64, borderRadius: 20, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
  },
  titulo: { fontSize: 32, fontWeight: '800', color: '#fff' },
  frase: { fontSize: 15, lineHeight: 21, color: cores.primariaSuave },
  formulario: { paddingHorizontal: 20, paddingTop: 24, gap: 16 },
  entrar: { fontSize: 22, fontWeight: '800', color: cores.texto },
  campo: { gap: 6 },
  label: { fontSize: 14, fontWeight: '700', color: cores.texto },
  input: {
    height: 52, borderWidth: 1.5, borderColor: cores.borda, borderRadius: 14,
    paddingHorizontal: 16, fontSize: 16, color: cores.texto, backgroundColor: cores.cartao,
  },
  inputFoco: { borderWidth: 2, borderColor: cores.destaque },
  erro: { color: cores.erro, backgroundColor: cores.erroSuave, padding: 12, borderRadius: 12, overflow: 'hidden' },
  botao: { height: 54, borderRadius: 16, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center' },
  botaoTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
  premido: { opacity: 0.6 },
  rodape: { marginTop: 'auto', alignItems: 'center', paddingTop: 24, gap: 2 },
  servidor: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12 },
  servidorTexto: { fontSize: 15, fontWeight: '700', color: cores.primaria },
  endereco: { fontSize: 12, color: cores.textoSecundario },
});
