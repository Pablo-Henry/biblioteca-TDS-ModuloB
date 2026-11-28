# biblioteca-core

Regras de negócio de um sistema de biblioteca, sem dependência de interface gráfica ou web,
preparadas para reutilização (Projeto Integrador, Etapa 6).

## Como executar
- NetBeans: *File > Open Project*, selecione esta pasta e use *Run Project* (F6).
- Terminal: `mvn compile` e depois `java -cp target/classes br.com.biblioteca.Main`

Requer JDK 17 ou superior. Os testes ficam no `main()` da classe `Main`.

## Pacotes
| Pacote | Responsabilidade |
|---|---|
| `model` | Entidades e suas invariantes |
| `politica` | Prazo, limite e multa por tipo de leitor (Strategy) |
| `repository` | Contratos de persistência e implementações em memória |
| `service` | Casos de uso |
| `exception` | Erros de regra de negócio |
