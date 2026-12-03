import { View, Text, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import HomeScreen from '../screens/HomeScreen';
import ComprasScreen from '../screens/ComprasScreen';
import EstatisticasScreen from '../screens/EstatisticasScreen';
import MaisScreen from '../screens/MaisScreen';
import { cores } from '../tema';

// Separadores da barra inferior, pela ordem em que aparecem (icones de Ionicons).
// semCabecalho: o ecra tem o seu proprio cabecalho e esconde o da navegacao.
const SEPARADORES = [
  { nome: 'Inicio', titulo: 'Início', icone: 'home', componente: HomeScreen, semCabecalho: true },
  { nome: 'Compras', titulo: 'Compras', icone: 'cart', componente: ComprasScreen, semCabecalho: true },
  { nome: 'Estatisticas', titulo: 'Estatísticas', icone: 'stats-chart', componente: EstatisticasScreen, semCabecalho: true },
  { nome: 'Mais', titulo: 'Mais', icone: 'menu', componente: MaisScreen },
];

const Tab = createBottomTabNavigator();

// Icone do separador: no ativo fica dentro de uma pilula
function IconeSeparador({ icone, focused }) {
  return (
    <View style={[s.pilula, focused && s.pilulaAtiva]}>
      <Ionicons
        name={focused ? icone : `${icone}-outline`}
        size={22}
        color={focused ? cores.primaria : cores.textoSecundario}
      />
    </View>
  );
}

export default function Separadores() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: cores.primaria,
        tabBarInactiveTintColor: cores.textoSecundario,
        tabBarStyle: {
          backgroundColor: cores.cartao,
          borderTopColor: cores.bordaSuave,
          height: 64 + insets.bottom,
          paddingBottom: insets.bottom + 6,
        },
        tabBarItemStyle: { paddingTop: 6 },
        headerStyle: { backgroundColor: cores.cartao },
        headerTitleStyle: { color: cores.texto, fontWeight: '700' },
        headerShadowVisible: false,
      }}
    >
      {SEPARADORES.map((separador) => (
        <Tab.Screen
          key={separador.nome}
          name={separador.nome}
          component={separador.componente}
          initialParams={{ titulo: separador.titulo }}
          options={{
            title: separador.titulo,
            headerShown: !separador.semCabecalho,
            tabBarAccessibilityLabel: separador.titulo,
            tabBarIcon: ({ focused }) => <IconeSeparador icone={separador.icone} focused={focused} />,
            tabBarLabel: ({ focused }) => (
              <Text style={[s.rotulo, focused && s.rotuloAtivo]}>{separador.titulo}</Text>
            ),
          }}
        />
      ))}
    </Tab.Navigator>
  );
}

const s = StyleSheet.create({
  pilula: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pilulaAtiva: { backgroundColor: cores.primariaSuave },
  rotulo: { fontSize: 12, fontWeight: '600', color: cores.textoSecundario, marginTop: 2 },
  rotuloAtivo: { color: cores.primaria, fontWeight: '700' },
});
