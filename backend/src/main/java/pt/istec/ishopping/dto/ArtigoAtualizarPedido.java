package pt.istec.ishopping.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ArtigoAtualizarPedido(
        @NotBlank(message = "O nome é obrigatório.")
        @Size(max = 100, message = "O nome não pode ter mais de 100 caracteres.")
        String nome,

        @NotNull(message = "O tipo de artigo é obrigatório.")
        Integer idTipoArtigo,

        @Size(max = 500, message = "O URL da imagem não pode ter mais de 500 caracteres.")
        @Pattern(regexp = "(?i)(https?://\\S+|/imagens/\\S+)?",
                message = "O URL da imagem tem de começar por http://, https:// ou /imagens/.")
        String imagemUrl) {

    public ArtigoAtualizarPedido {
        nome = nome == null ? null : nome.strip();
        imagemUrl = imagemUrl == null ? null : imagemUrl.strip();
    }
}
