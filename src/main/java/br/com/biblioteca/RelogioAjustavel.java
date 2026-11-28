package br.com.biblioteca;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;

/** Relógio de teste: permite simular a passagem dos dias. */
class RelogioAjustavel extends Clock {
    private Instant agora;

    RelogioAjustavel(LocalDate inicio) {
        agora = inicio.atStartOfDay(ZoneOffset.UTC).toInstant();
    }

    void avancarDias(int dias) {
        agora = agora.plusSeconds(dias * 86_400L);
    }

    @Override
    public Instant instant() { return agora; }

    @Override
    public ZoneId getZone() { return ZoneOffset.UTC; }

    @Override
    public Clock withZone(ZoneId zona) { return Clock.fixed(agora, zona); }
}
