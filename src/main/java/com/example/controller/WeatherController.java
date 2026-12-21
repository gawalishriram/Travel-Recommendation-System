package com.example.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.service.WeatherService;
import com.example.util.GeoProxySupport;

import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping({"/weather", "/api/weather"})
public class WeatherController {

    private final WeatherService weatherService;

    public WeatherController(WeatherService weatherService) {
        this.weatherService = weatherService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getWeather(
            @RequestParam double lat,
            @RequestParam double lng,
            HttpServletRequest request) {
        return ResponseEntity.ok(weatherService.getCurrentWeather(lat, lng, GeoProxySupport.resolveClientIp(request)));
    }
}
