package com.example.service;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Built-in coordinate lookup for major travel cities so manual city selection
 * and distance calculations work reliably even when a destination row omits lat/lng.
 */
public final class CityCoordinatesLookup {

    public record Coordinates(double latitude, double longitude, String displayName) {
    }

    private static final Map<String, Coordinates> CITY_COORDS;

    static {
        Map<String, Coordinates> m = new LinkedHashMap<>();
        m.put("pune", new Coordinates(18.5204, 73.8567, "Pune, Maharashtra"));
        m.put("mumbai", new Coordinates(19.0760, 72.8777, "Mumbai, Maharashtra"));
        m.put("shirdi", new Coordinates(19.7645, 74.4762, "Shirdi, Maharashtra"));
        m.put("nashik", new Coordinates(19.9975, 73.7898, "Nashik, Maharashtra"));
        m.put("lonavala", new Coordinates(18.7557, 73.4091, "Lonavala, Maharashtra"));
        m.put("mahabaleshwar", new Coordinates(17.9307, 73.6477, "Mahabaleshwar, Maharashtra"));
        m.put("aurangabad", new Coordinates(19.8762, 75.3433, "Aurangabad, Maharashtra"));
        m.put("delhi", new Coordinates(28.6139, 77.2090, "New Delhi, Delhi"));
        m.put("new delhi", new Coordinates(28.6139, 77.2090, "New Delhi, Delhi"));
        m.put("bengaluru", new Coordinates(12.9716, 77.5946, "Bengaluru, Karnataka"));
        m.put("bangalore", new Coordinates(12.9716, 77.5946, "Bengaluru, Karnataka"));
        m.put("mysuru", new Coordinates(12.2958, 76.6394, "Mysuru, Karnataka"));
        m.put("coorg", new Coordinates(12.3375, 75.8069, "Coorg, Karnataka"));
        m.put("hampi", new Coordinates(15.3350, 76.4600, "Hampi, Karnataka"));
        m.put("goa", new Coordinates(15.2993, 74.1240, "Goa"));
        m.put("panaji", new Coordinates(15.4909, 73.8278, "Panaji, Goa"));
        m.put("jaipur", new Coordinates(26.9124, 75.7873, "Jaipur, Rajasthan"));
        m.put("udaipur", new Coordinates(24.5854, 73.7125, "Udaipur, Rajasthan"));
        m.put("jodhpur", new Coordinates(26.2389, 73.0243, "Jodhpur, Rajasthan"));
        m.put("manali", new Coordinates(32.2432, 77.1892, "Manali, Himachal Pradesh"));
        m.put("shimla", new Coordinates(31.1048, 77.1734, "Shimla, Himachal Pradesh"));
        m.put("dharamshala", new Coordinates(32.2190, 76.3234, "Dharamshala, Himachal Pradesh"));
        m.put("spiti", new Coordinates(32.2461, 78.0349, "Spiti Valley, Himachal Pradesh"));
        m.put("leh", new Coordinates(34.1526, 77.5771, "Leh, Ladakh"));
        m.put("srinagar", new Coordinates(34.0837, 74.7973, "Srinagar, Jammu & Kashmir"));
        m.put("rishikesh", new Coordinates(30.0869, 78.2676, "Rishikesh, Uttarakhand"));
        m.put("nainital", new Coordinates(29.3919, 79.4542, "Nainital, Uttarakhand"));
        m.put("mussoorie", new Coordinates(30.4598, 78.0644, "Mussoorie, Uttarakhand"));
        m.put("agra", new Coordinates(27.1767, 78.0081, "Agra, Uttar Pradesh"));
        m.put("varanasi", new Coordinates(25.3176, 82.9739, "Varanasi, Uttar Pradesh"));
        m.put("kochi", new Coordinates(9.9312, 76.2673, "Kochi, Kerala"));
        m.put("munnar", new Coordinates(10.0889, 77.0595, "Munnar, Kerala"));
        m.put("alleppey", new Coordinates(9.4981, 76.3388, "Alleppey, Kerala"));
        m.put("ooty", new Coordinates(11.4102, 76.6950, "Ooty, Tamil Nadu"));
        m.put("chennai", new Coordinates(13.0827, 80.2707, "Chennai, Tamil Nadu"));
        m.put("hyderabad", new Coordinates(17.3850, 78.4867, "Hyderabad, Telangana"));
        m.put("kolkata", new Coordinates(22.5726, 88.3639, "Kolkata, West Bengal"));
        m.put("darjeeling", new Coordinates(27.0410, 88.2663, "Darjeeling, West Bengal"));
        m.put("gangtok", new Coordinates(27.3314, 88.6138, "Gangtok, Sikkim"));
        m.put("amritsar", new Coordinates(31.6340, 74.8723, "Amritsar, Punjab"));
        m.put("chandigarh", new Coordinates(30.7333, 76.7794, "Chandigarh"));
        m.put("pondicherry", new Coordinates(11.9416, 79.8083, "Puducherry"));
        m.put("andaman", new Coordinates(11.7401, 92.6586, "Port Blair, Andaman"));
        CITY_COORDS = Collections.unmodifiableMap(m);
    }

    private CityCoordinatesLookup() {
    }

    public static Coordinates findCoordinates(String cityOrPlace) {
        if (cityOrPlace == null || cityOrPlace.isBlank()) {
            return null;
        }
        String normalized = cityOrPlace.trim().toLowerCase();
        if (CITY_COORDS.containsKey(normalized)) {
            return CITY_COORDS.get(normalized);
        }
        for (Map.Entry<String, Coordinates> entry : CITY_COORDS.entrySet()) {
            if (normalized.contains(entry.getKey())) {
                return entry.getValue();
            }
        }
        return null;
    }

    public static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        final double R = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return Math.round(R * c * 10.0) / 10.0;
    }

    public static Map<String, Coordinates> allKnownCities() {
        return CITY_COORDS;
    }
}
