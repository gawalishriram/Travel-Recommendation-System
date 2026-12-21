package com.example.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dto.ItineraryDTO;
import com.example.dto.ItineraryRequest;
import com.example.dto.ItineraryStopDTO;
import com.example.dto.RouteResponseDTO;
import com.example.enums.ApprovalStatus;
import com.example.enums.Role;
import com.example.exception.BadRequestException;
import com.example.exception.ForbiddenException;
import com.example.exception.ResourceNotFoundException;
import com.example.exception.UserNotFoundException;
import com.example.model.Destination;
import com.example.model.ItineraryDestination;
import com.example.model.TravelItinerary;
import com.example.model.User;
import com.example.repository.DestinationRepository;
import com.example.repository.TravelItineraryRepository;
import com.example.repository.UserRepository;

@Service
public class ItineraryServiceImpl implements ItineraryService {

    private final TravelItineraryRepository itineraryRepository;
    private final DestinationRepository destinationRepository;
    private final UserRepository userRepository;
    private final RoutingService routingService;

    public ItineraryServiceImpl(
            TravelItineraryRepository itineraryRepository,
            DestinationRepository destinationRepository,
            UserRepository userRepository,
            RoutingService routingService) {
        this.itineraryRepository = itineraryRepository;
        this.destinationRepository = destinationRepository;
        this.userRepository = userRepository;
        this.routingService = routingService;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ItineraryDTO> getMyItineraries(Integer userId) {
        return itineraryRepository.findByUser_UserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(this::toDTO)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ItineraryDTO getMyItinerary(Integer userId, Integer itineraryId) {
        TravelItinerary itinerary = itineraryRepository.findByItineraryId(itineraryId)
                .orElseThrow(() -> new ResourceNotFoundException("Trip itinerary not found."));
        if (!itinerary.getUser().getUserId().equals(userId)) {
            throw new ForbiddenException("You can only view your own trip itineraries.");
        }
        return toDTO(itinerary);
    }

    @Override
    @Transactional
    public ItineraryDTO createItinerary(Integer userId, ItineraryRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found."));
        if (user.getRole() != Role.ROLE_USER) {
            throw new ForbiddenException("Only traveler accounts can create trip itineraries.");
        }

        TravelItinerary itinerary = new TravelItinerary();
        itinerary.setUser(user);
        itinerary.setShareToken(UUID.randomUUID().toString());
        applyItinerary(itinerary, request);
        return toDTO(itineraryRepository.save(itinerary));
    }

    @Override
    @Transactional
    public ItineraryDTO updateItinerary(Integer userId, Integer itineraryId, ItineraryRequest request) {
        TravelItinerary itinerary = itineraryRepository.findByItineraryId(itineraryId)
                .orElseThrow(() -> new ResourceNotFoundException("Trip itinerary not found."));
        if (!itinerary.getUser().getUserId().equals(userId)) {
            throw new ForbiddenException("You can only modify your own trip itineraries.");
        }
        applyItinerary(itinerary, request);
        return toDTO(itineraryRepository.save(itinerary));
    }

    @Override
    @Transactional
    public void deleteItinerary(Integer userId, Integer itineraryId) {
        TravelItinerary itinerary = itineraryRepository.findByItineraryId(itineraryId)
                .orElseThrow(() -> new ResourceNotFoundException("Trip itinerary not found."));
        if (!itinerary.getUser().getUserId().equals(userId)) {
            throw new ForbiddenException("You can only delete your own trip itineraries.");
        }
        itineraryRepository.delete(itinerary);
    }

    @Override
    @Transactional(readOnly = true)
    public ItineraryDTO getPublicSharedItinerary(String shareToken) {
        if (shareToken == null || shareToken.isBlank()) {
            throw new ResourceNotFoundException("Shared trip not found.");
        }
        TravelItinerary itinerary = itineraryRepository.findByShareTokenAndIsPublicTrue(shareToken.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Shared trip not found or is private."));
        return toDTO(itinerary);
    }

    private void applyItinerary(TravelItinerary itinerary, ItineraryRequest request) {
        if (request.getStartDate() != null && request.getEndDate() != null
                && request.getEndDate().isBefore(request.getStartDate())) {
            throw new BadRequestException("Trip end date cannot be before start date.");
        }

        itinerary.setTitle(request.getTitle().trim());
        itinerary.setStartDate(request.getStartDate());
        itinerary.setEndDate(request.getEndDate());
        itinerary.setNotes(request.getNotes() != null && !request.getNotes().isBlank() ? request.getNotes().trim() : null);
        itinerary.setIsPublic(Boolean.TRUE.equals(request.getIsPublic()));

        itinerary.getStops().clear();

        List<ItineraryRequest.StopRequest> requestedStops = request.getStops();
        if (requestedStops == null || requestedStops.isEmpty()) {
            itinerary.setEstimatedBudget(BigDecimal.ZERO);
            itinerary.setEstimatedDistanceKm(0.0);
            return;
        }

        List<Integer> destIds = requestedStops.stream()
                .map(ItineraryRequest.StopRequest::getDestinationId)
                .distinct()
                .toList();
        Map<Integer, Destination> destMap = new HashMap<>();
        for (Destination d : destinationRepository.findAllById(destIds)) {
            destMap.put(d.getDestinationId(), d);
        }

        BigDecimal totalBudget = BigDecimal.ZERO;
        double totalDistanceKm = 0.0;
        Destination previousDest = null;

        for (int i = 0; i < requestedStops.size(); i++) {
            ItineraryRequest.StopRequest stopReq = requestedStops.get(i);
            Destination dest = destMap.get(stopReq.getDestinationId());
            if (dest == null || dest.getApprovalStatus() != ApprovalStatus.APPROVED || !dest.isActive()) {
                throw new BadRequestException("Destination ID " + stopReq.getDestinationId() + " is unavailable.");
            }

            if (dest.getBudget() != null) {
                totalBudget = totalBudget.add(dest.getBudget());
            }

            ItineraryDestination stop = new ItineraryDestination();
            stop.setItinerary(itinerary);
            stop.setDestination(dest);
            stop.setVisitOrder(i + 1);
            stop.setVisitDate(stopReq.getVisitDate());
            stop.setNotes(stopReq.getNotes() != null && !stopReq.getNotes().isBlank() ? stopReq.getNotes().trim() : null);

            if (previousDest != null
                    && previousDest.getLatitude() != null && previousDest.getLongitude() != null
                    && dest.getLatitude() != null && dest.getLongitude() != null) {
                try {
                    RouteResponseDTO legRoute = routingService.calculateRoute(
                            previousDest.getLatitude(),
                            previousDest.getLongitude(),
                            dest.getLatitude(),
                            dest.getLongitude(),
                            "driving",
                            false,
                            "itinerary-planner"
                    );
                    stop.setLegDistanceKm(legRoute.distanceKm());
                    stop.setLegDurationMinutes(legRoute.durationMinutes());
                    totalDistanceKm += legRoute.distanceKm();
                } catch (Exception ignored) {
                    // Leave leg distance null rather than disguising straight-line distance as road distance
                    stop.setLegDistanceKm(null);
                    stop.setLegDurationMinutes(null);
                }
            }

            itinerary.getStops().add(stop);
            previousDest = dest;
        }

        itinerary.setEstimatedBudget(totalBudget);
        itinerary.setEstimatedDistanceKm(Math.round(totalDistanceKm * 10.0) / 10.0);
    }

    private ItineraryDTO toDTO(TravelItinerary itinerary) {
        List<ItineraryStopDTO> stopDtos = new ArrayList<>();
        if (itinerary.getStops() != null) {
            for (ItineraryDestination s : itinerary.getStops()) {
                Destination d = s.getDestination();
                stopDtos.add(new ItineraryStopDTO(
                        s.getItemId(),
                        d.getDestinationId(),
                        d.getName(),
                        d.getLocation(),
                        d.getImageUrl(),
                        d.getBudget(),
                        d.getLatitude(),
                        d.getLongitude(),
                        s.getVisitOrder(),
                        s.getVisitDate(),
                        s.getNotes(),
                        s.getLegDistanceKm(),
                        s.getLegDurationMinutes()
                ));
            }
        }
        return new ItineraryDTO(
                itinerary.getItineraryId(),
                itinerary.getUser().getUserId(),
                itinerary.getUser().getName(),
                itinerary.getTitle(),
                itinerary.getStartDate(),
                itinerary.getEndDate(),
                itinerary.getNotes(),
                itinerary.getEstimatedBudget(),
                itinerary.getEstimatedDistanceKm(),
                itinerary.getShareToken(),
                itinerary.getIsPublic(),
                stopDtos,
                itinerary.getCreatedAt(),
                itinerary.getUpdatedAt()
        );
    }
}
