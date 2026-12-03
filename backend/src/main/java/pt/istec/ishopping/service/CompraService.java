package pt.istec.ishopping.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import pt.istec.ishopping.dto.CompraAtualizarPedido;
import pt.istec.ishopping.dto.CompraCriarPedido;
import pt.istec.ishopping.dto.CompraResposta;
import pt.istec.ishopping.exception.ConflitoException;
import pt.istec.ishopping.exception.RecursoNaoEncontradoException;
import pt.istec.ishopping.model.Artigo;
import pt.istec.ishopping.model.Compra;
import pt.istec.ishopping.model.ItemCompra;
import pt.istec.ishopping.model.ItemCompraPrevisto;
import pt.istec.ishopping.model.Utilizador;
import pt.istec.ishopping.repository.CompraRepository;
import pt.istec.ishopping.repository.ItemCompraRepository;
import pt.istec.ishopping.repository.TotalItensCompra;
import pt.istec.ishopping.security.UtilizadorAutenticado;

@Service
public class CompraService {

    private static final String NAO_EXISTE = "A compra não existe.";
    private static final String SUFIXO_REPETIDA = " (repetida)";
    private static final int TAMANHO_MAXIMO_NOME = 100;

    private final CompraRepository compraRepository;
    private final ItemCompraRepository itemCompraRepository;
    private final UtilizadorAutenticado utilizadorAutenticado;

    public CompraService(CompraRepository compraRepository, ItemCompraRepository itemCompraRepository,
            UtilizadorAutenticado utilizadorAutenticado) {
        this.compraRepository = compraRepository;
        this.itemCompraRepository = itemCompraRepository;
        this.utilizadorAutenticado = utilizadorAutenticado;
    }

    @Transactional(readOnly = true)
    public List<CompraResposta> listar(Boolean fechada) {
        List<Compra> compras = fechada == null
                ? compraRepository.findAllByOrderByDataCriacaoDescIdDesc()
                : compraRepository.findByFechadaOrderByDataCriacaoDescIdDesc(fechada);
        if (compras.isEmpty()) {
            return List.of();
        }
        // Uma so consulta agregada para os totais de todas as compras da lista
        Map<Integer, Long> totais = itemCompraRepository
                .contarPrevistosPorCompra(compras.stream().map(Compra::getId).toList()).stream()
                .collect(Collectors.toMap(TotalItensCompra::idCompra, TotalItensCompra::total));
        return compras.stream()
                .map(compra -> CompraResposta.de(compra, totais.getOrDefault(compra.getId(), 0L)))
                .toList();
    }

    @Transactional(readOnly = true)
    public CompraResposta obter(Integer id) {
        Compra compra = compraRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException(NAO_EXISTE));
        return responder(compra);
    }

    @Transactional
    public CompraResposta criar(CompraCriarPedido pedido) {
        Compra compra = new Compra();
        compra.setNome(pedido.nome());
        compra.setCriadoPor(utilizadorAutenticado.obter());
        return CompraResposta.de(compraRepository.saveAndFlush(compra), 0);
    }

    @Transactional
    public CompraResposta atualizar(Integer id, CompraAtualizarPedido pedido) {
        Compra compra = procurarAberta(id, "Não é possível alterar uma compra fechada.");
        compra.setNome(pedido.nome());
        compra.registarAlteracao(utilizadorAutenticado.obter());
        return responder(compraRepository.saveAndFlush(compra));
    }

    @Transactional
    public CompraResposta fechar(Integer id) {
        Compra compra = procurarAberta(id, "A compra já está fechada.");
        compra.fechar(utilizadorAutenticado.obter());
        return responder(compraRepository.saveAndFlush(compra));
    }

    @Transactional
    public CompraResposta repetir(Integer id) {
        Compra original = compraRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException(NAO_EXISTE));
        if (!original.isFechada()) {
            throw new ConflitoException("Só é possível repetir uma compra fechada.");
        }

        // Um item previsto por artigo, pela ordem da compra original, com as quantidades somadas
        Map<Integer, Artigo> artigos = new LinkedHashMap<>();
        Map<Integer, Integer> quantidades = new LinkedHashMap<>();
        for (ItemCompra item : itemCompraRepository.findByCompraIdOrderByIdAsc(id)) {
            Integer quantidade = item instanceof ItemCompraPrevisto previsto
                    ? previsto.getQuantidadePrevista()
                    : item.getQuantidadeAdquirida();
            if (quantidade == null || quantidade <= 0) {
                continue;
            }
            Artigo artigo = item.getArtigo();
            artigos.putIfAbsent(artigo.getId(), artigo);
            quantidades.merge(artigo.getId(), quantidade, Integer::sum);
        }

        Utilizador utilizador = utilizadorAutenticado.obter();
        Compra nova = new Compra();
        nova.setNome(nomeRepetida(original.getNome()));
        nova.setCriadoPor(utilizador);
        nova.registarAlteracao(utilizador);
        artigos.forEach((idArtigo, artigo) -> {
            ItemCompraPrevisto item = new ItemCompraPrevisto();
            item.setArtigo(artigo);
            item.setQuantidadePrevista(quantidades.get(idArtigo));
            nova.adicionarItem(item);
        });
        return CompraResposta.de(compraRepository.saveAndFlush(nova), artigos.size());
    }

    @Transactional
    public void apagar(Integer id) {
        Compra compra = procurarAberta(id, "Não é possível apagar uma compra fechada.");
        compraRepository.delete(compra);
        compraRepository.flush();
    }

    // "<nome> (repetida)", cortando o nome original para caber no campo
    private static String nomeRepetida(String nome) {
        int maximo = TAMANHO_MAXIMO_NOME - SUFIXO_REPETIDA.length();
        String base = nome.length() > maximo ? nome.substring(0, maximo).stripTrailing() : nome;
        return base + SUFIXO_REPETIDA;
    }

    private CompraResposta responder(Compra compra) {
        return CompraResposta.de(compra, itemCompraRepository.contarPrevistos(compra.getId()));
    }

    private Compra procurarAberta(Integer id, String mensagemSeFechada) {
        Compra compra = compraRepository.findByIdParaAlterar(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException(NAO_EXISTE));
        if (compra.isFechada()) {
            throw new ConflitoException(mensagemSeFechada);
        }
        return compra;
    }
}
