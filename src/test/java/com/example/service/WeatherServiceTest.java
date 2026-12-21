package com.example.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Map;

import org.junit.jupiter.api.Test;

import com.example.exception.BadRequestException;

class WeatherServiceTest {

    @Test
    void returnsUnavailableGracefullyWhenDisabledAndValidatesCoords() {
        WeatherService disabled = new WeatherService(false, "https://api.open-meteo.com", 1800, 30);
        Map<String, Object> resp = disabled.getCurrentWeather(18.5204, 73.8567, "127.0.0.1");
        assertFalse(Boolean.TRUE.equals(resp.get("available")));
        assertEquals("Weather service is not enabled.", resp.get("message"));

        assertThrows(BadRequestException.class, () -> disabled.getCurrentWeather(95.0, 73.8567, "127.0.0.1"));
    }
}
