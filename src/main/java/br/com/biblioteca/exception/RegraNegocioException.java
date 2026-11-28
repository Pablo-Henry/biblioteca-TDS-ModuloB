package br.com.biblioteca.exception;

/** Violação de uma regra de negócio. A camada de interface decide como exibi-la. */
public class RegraNegocioException extends RuntimeException {
    private static final long serialVersionUID = 1L;

    public RegraNegocioException(String mensagem) {
        super(mensagem);
    }
}
