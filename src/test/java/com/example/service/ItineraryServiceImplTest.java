package com.example.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;

import com.example.dto.ItineraryDTO;
import com.example.dto.ItineraryRequest;
import com.example.dto.RouteResponseDTO;
import com.example.enums.ApprovalStatus;
import com.example.enums.Role;
import com.example.exception.ForbiddenException;
import com.example.exception.ResourceNotFoundException;
import com.example.model.Destination;
import com.example.model.TravelItinerary;
import com.example.model.User;
import com.example.repository.DestinationRepository;
import com.example.repository.TravelItineraryRepository;
import com.example.repository.UserRepository;

class ItineraryServiceImplTest {

    @Test
    void calculatesBudgetAndRoadLegsAndEnforcesOwnershipAndPublicShare() {
        User owner = new User();
        owner.setUserId(10);
        owner.setName("Trip Traveler");
        owner.setRole(Role.ROLE_USER);

        Destination d1 = new Destination();
        d1.setDestinationId(1);
        d1.setName("Pune");
        d1.setBudget(new BigDecimal("4000.00"));
        d1.setLatitude(18.5204);
        d1.setLongitude(73.8567);
        d1.setApprovalStatus(ApprovalStatus.APPROVED);
        d1.setActive(true);

        Destination d2 = new Destination();
        d2.setDestinationId(2);
        d2.setName("Mahabaleshwar");
        d2.setBudget(new BigDecimal("6500.00"));
        d2.setLatitude(17.9307);
        d2.setLongitude(73.6477);
        d2.setApprovalStatus(ApprovalStatus.APPROVED);
        d2.setActive(true);

        AtomicReference<TravelItinerary> savedRef = new AtomicReference<>();

        TravelItineraryRepository itinRepo = (TravelItineraryRepository) Proxy.newProxyInstance(
                TravelItineraryRepository.class.getClassLoader(),
                new Class<?>[]{TravelItineraryRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "save" -> {
                        TravelItinerary it = (TravelItinerary) args[0];
                        it.setItineraryId(55);
                        savedRef.set(it);
                        yield it;
                    }
                    case "findByItineraryId" -> Integer.valueOf(55).equals(args[0])
                            ? Optional.ofNullable(savedRef.get())
                            : Optional.empty();
                    case "findByShareTokenAndIsPublicTrue" -> {
                        TravelItinerary stored = savedRef.get();
                        if (stored != null && Boolean.TRUE.equals(stored.getIsPublic())
                                && stored.getShareToken().equals(args[0])) {
                            yield Optional.of(stored);
                        }
                        yield Optional.empty();
                    }
                    default -> null;
                }
        );

        DestinationRepository destRepo = (DestinationRepository) Proxy.newProxyInstance(
                DestinationRepository.class.getClassLoader(),
                new Class<?>[]{DestinationRepository.class},
                (proxy, method, args) -> "findAllById".equals(method.getName()) ? List.of(d1, d2) : null
        );

        UserRepository userRepo = (UserRepository) Proxy.newProxyInstance(
                UserRepository.class.getClassLoader(),
                new Class<?>[]{UserRepository.class},
                (proxy, method, args) -> "findById".equals(method.getName()) && Integer.valueOf(10).equals(args[0])
                        ? Optional.of(owner)
                        : Optional.empty()
        );

        RoutingService routingService = (oLat, oLng, dLat, dLng, mode, alt, ip) ->
                new RouteResponseDTO("driving", "osrm", 120.4, 150, List.of(), null);

        ItineraryServiceImpl service = new ItineraryServiceImpl(itinRepo, destRepo, userRepo, routingService);

        ItineraryRequest req = new ItineraryRequest();
        req.setTitle("Sahyadri Weekend");
        req.setIsPublic(true);
        ItineraryRequest.StopRequest s1 = new ItineraryRequest.StopRequest();
        s1.setDestinationId(1);
        ItineraryRequest.StopRequest s2 = new ItineraryRequest.StopRequest();
        s2.setDestinationId(2);
        req.setStops(List.of(s1, s2));

        ItineraryDTO created = service.createItinerary(10, req);
        assertEquals(new BigDecimal("10500.00"), created.estimatedBudget());
        assertEquals(120.4, created.estimatedDistanceKm());
        assertEquals(2, created.stops().size());
        assertNull(created.stops().get(0).legDistanceKm());
        assertEquals(120.4, created.stops().get(1).legDistanceKm());
        assertNotNull(created.shareToken());

        assertThrows(ForbiddenException.class, () -> service.getMyItinerary(99, 55));
        assertEquals("Sahyadri Weekend", service.getPublicSharedItinerary(created.shareToken()).title());
        assertThrows(ResourceNotFoundException.class, () -> service.getPublicSharedItinerary("invalid-token"));
    }
}
