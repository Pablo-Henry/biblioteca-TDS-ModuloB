package br.com.biblioteca.exception;

/** Violação de uma regra de negócio. A camada de interface decide como exibi-la. */
public class RegraNegocioException extends RuntimeException {
    public RegraNegocioException(String mensagem) {
        super(mensagem);
    }
}
