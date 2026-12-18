package com.example.service;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dto.ContributorDashboardResponse;
import com.example.dto.DestinationImageDTO;
import com.example.dto.PackageDepartureDTO;
import com.example.dto.PackageItineraryDTO;
import com.example.dto.TravelPackageDTO;
import com.example.dto.TravelPackageRequest;
import com.example.enums.ApprovalStatus;
import com.example.enums.NotificationType;
import com.example.enums.Role;
import com.example.exception.BadRequestException;
import com.example.exception.DestinationNotFoundException;
import com.example.exception.ForbiddenException;
import com.example.exception.ResourceNotFoundException;
import com.example.exception.UserNotFoundException;
import com.example.model.Destination;
import com.example.model.PackageDeparture;
import com.example.model.PackageImage;
import com.example.model.PackageItinerary;
import com.example.model.TravelPackage;
import com.example.model.User;
import com.example.repository.DestinationRepository;
import com.example.repository.PackageDepartureRepository;
import com.example.repository.PackageImageRepository;
import com.example.repository.PackageItineraryRepository;
import com.example.repository.TravelPackageRepository;
import com.example.repository.UserRepository;
import tools.jackson.databind.ObjectMapper;

@Service
public class TravelPackageServiceImpl implements TravelPackageService {

    private final TravelPackageRepository packageRepository;
    private final DestinationRepository destinationRepository;
    private final PackageImageRepository imageRepository;
    private final PackageItineraryRepository itineraryRepository;
    private final PackageDepartureRepository departureRepository;
    private final UserRepository userRepository;
    private final DestinationService destinationService;
    private final NotificationService notificationService;
    private final ObjectMapper objectMapper;

    public TravelPackageServiceImpl(
            TravelPackageRepository packageRepository,
            DestinationRepository destinationRepository,
            PackageImageRepository imageRepository,
            PackageItineraryRepository itineraryRepository,
            PackageDepartureRepository departureRepository,
            UserRepository userRepository,
            DestinationService destinationService,
            NotificationService notificationService,
            ObjectMapper objectMapper) {
        this.packageRepository = packageRepository;
        this.destinationRepository = destinationRepository;
        this.imageRepository = imageRepository;
        this.itineraryRepository = itineraryRepository;
        this.departureRepository = departureRepository;
        this.userRepository = userRepository;
        this.destinationService = destinationService;
        this.notificationService = notificationService;
        this.objectMapper = objectMapper;
    }

    @Override
    public List<TravelPackageDTO> getPublicPackages(
            Integer destinationId, String keyword, BigDecimal maxPrice, Integer maxDays) {
        return getPublicPackages(destinationId, keyword, null, null, maxPrice, null, maxDays, false, "price_asc");
    }

    @Override
    public List<TravelPackageDTO> getPublicPackages(
            Integer destinationId,
            String keyword,
            String category,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Integer minDays,
            Integer maxDays,
            boolean availableOnly,
            String sortBy) {
        return getPublicPackagesPaginated(
                destinationId, keyword, category, minPrice, maxPrice, minDays, maxDays, availableOnly, sortBy, 0, 50
        ).getContent();
    }

    @Override
    @Transactional(readOnly = true)
    public Page<TravelPackageDTO> getPublicPackagesPaginated(
            Integer destinationId, String keyword, BigDecimal maxPrice, Integer maxDays, int page, int size) {
        return getPublicPackagesPaginated(
                destinationId, keyword, null, null, maxPrice, null, maxDays, false, "price_asc", page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<TravelPackageDTO> getPublicPackagesPaginated(
            Integer destinationId,
            String keyword,
            String category,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Integer minDays,
            Integer maxDays,
            boolean availableOnly,
            String sortBy,
            int page,
            int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        Sort sort = switch (sortBy != null ? sortBy.toLowerCase() : "price_asc") {
            case "price_desc" -> Sort.by(Sort.Direction.DESC, "pricePerPerson");
            case "duration_asc" -> Sort.by(Sort.Direction.ASC, "days").and(Sort.by(Sort.Direction.ASC, "pricePerPerson"));
            case "duration_desc" -> Sort.by(Sort.Direction.DESC, "days").and(Sort.by(Sort.Direction.ASC, "pricePerPerson"));
            case "newest" -> Sort.by(Sort.Direction.DESC, "packageId");
            default -> Sort.by(Sort.Direction.ASC, "pricePerPerson");
        };
        Pageable pageable = PageRequest.of(safePage, safeSize, sort);
        String kw = (keyword != null && !keyword.isBlank()) ? keyword.trim() : null;
        String cat = normalizePackageCategory(category);
        Page<TravelPackage> pageResult = packageRepository.searchPublicPackages(
                destinationId, kw, cat, minPrice, maxPrice, minDays, maxDays, availableOnly, pageable);
        List<TravelPackageDTO> dtos = toDTOs(pageResult.getContent(), true);
        return new PageImpl<>(dtos, pageable, pageResult.getTotalElements());
    }

    private String normalizePackageCategory(String category) {
        if (category == null || category.isBlank()) return null;
        String lower = category.trim().toLowerCase();
        if (lower.startsWith("mountain")) return "mountain";
        if (lower.startsWith("beach")) return "beach";
        if (lower.startsWith("histor")) return "histor";
        return category.trim();
    }

    @Override
    public TravelPackageDTO getPackageByIdForViewer(Integer packageId, Integer viewerUserId, boolean isAdmin) {
        TravelPackage pkg = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("Travel package not found"));
        boolean isOwner = viewerUserId != null
                && pkg.getCreatedBy() != null
                && pkg.getCreatedBy().getUserId().equals(viewerUserId);
        if (!isAdmin && !isOwner) {
            if (pkg.getApprovalStatus() != ApprovalStatus.APPROVED
                    || !pkg.isActive()
                    || pkg.getDestination().getApprovalStatus() != ApprovalStatus.APPROVED
                    || !pkg.getDestination().isActive()) {
                throw new ResourceNotFoundException("Travel package is not available");
            }
        }
        return toDTO(pkg, !isAdmin && !isOwner);
    }

    @Override
    @Transactional(readOnly = true)
    public List<TravelPackageDTO> getContributorPackages(Integer contributorUserId) {
        return toDTOs(packageRepository.findByCreatedBy_UserIdOrderByCreatedAtDesc(contributorUserId), false);
    }

    @Override
    @Transactional(readOnly = true)
    public List<TravelPackageDTO> getAllPackagesAdmin() {
        return toDTOs(packageRepository.findAll(Sort.by(Sort.Direction.DESC, "packageId")), false);
    }

    @Override
    @Transactional(readOnly = true)
    public List<TravelPackageDTO> getPackagesByStatusAdmin(String status) {
        if ("PENDING_UPDATES".equalsIgnoreCase(status)) {
            return toDTOs(packageRepository.findByHasPendingUpdateTrueOrderByUpdatedAtDesc(), false);
        }
        ApprovalStatus parsed = ApprovalStatus.valueOf(status.trim().toUpperCase());
        return toDTOs(packageRepository.findByApprovalStatusOrderByCreatedAtDesc(parsed), false);
    }

    @Override
    @Transactional
    public TravelPackageDTO createPackage(TravelPackageRequest request, Integer actorUserId, boolean isAdmin) {
        Destination dest = destinationRepository.findById(request.getDestinationId())
                .orElseThrow(() -> new DestinationNotFoundException("Destination not found"));

        if (dest.getApprovalStatus() != ApprovalStatus.APPROVED) {
            throw new BadRequestException("Packages can only be created for approved destinations.");
        }

        TravelPackage pkg = new TravelPackage();
        pkg.setDestination(dest);

        if (isAdmin) {
            pkg.setApprovalStatus(ApprovalStatus.APPROVED);
            pkg.setActive(Boolean.TRUE);
            pkg.setApprovedByAdminId(actorUserId);
            pkg.setApprovedAt(new Timestamp(System.currentTimeMillis()));
        } else {
            User contributor = userRepository.findById(actorUserId)
                    .orElseThrow(() -> new UserNotFoundException("Contributor account not found"));
            if (contributor.getRole() != Role.ROLE_CONTRIBUTOR) {
                throw new ForbiddenException("Only contributors or admins can create packages.");
            }
            if (dest.getCreatedBy() == null || !dest.getCreatedBy().getUserId().equals(actorUserId)) {
                throw new ForbiddenException("Contributors can only create packages for approved destinations they submitted.");
            }
            pkg.setCreatedBy(contributor);
            pkg.setApprovalStatus(ApprovalStatus.PENDING);
            pkg.setActive(Boolean.TRUE);
        }

        applyPackageFields(pkg, request);
        TravelPackage saved = packageRepository.save(pkg);
        syncImages(saved, request.getImageUrls());
        syncItineraries(saved, request.getItineraries());
        syncDepartures(saved, request.getDepartures());

        if (!isAdmin && saved.getCreatedBy() != null) {
            notificationService.notifyUser(
                    saved.getCreatedBy(),
                    NotificationType.SUBMISSION_RECEIVED,
                    "Travel Package Submitted: " + saved.getName(),
                    "Your travel package '" + saved.getName() + "' has been submitted for administrator approval.",
                    saved.getPackageId(),
                    "PACKAGE",
                    true
            );
            notificationService.notifyAdmins(
                    NotificationType.SUBMISSION_RECEIVED,
                    "New Travel Package Pending Review",
                    "Contributor " + saved.getCreatedBy().getName() + " submitted package '" + saved.getName() + "'.",
                    saved.getPackageId(),
                    "PACKAGE"
            );
        }

        return toDTO(packageRepository.findById(saved.getPackageId()).orElse(saved), false);
    }

    @Override
    @Transactional
    public TravelPackageDTO updatePackage(
            Integer packageId, TravelPackageRequest request, Integer actorUserId, boolean isAdmin) {
        TravelPackage existing = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("Travel package not found"));

        if (!isAdmin) {
            if (existing.getCreatedBy() == null || !existing.getCreatedBy().getUserId().equals(actorUserId)) {
                throw new ForbiddenException("You can only modify your own travel packages.");
            }
            if (existing.getApprovalStatus() == ApprovalStatus.APPROVED) {
                // Stage important changes for reapproval without disrupting the live package
                try {
                    existing.setPendingUpdateJson(objectMapper.writeValueAsString(request));
                    existing.setHasPendingUpdate(Boolean.TRUE);
                    packageRepository.save(existing);
                    notificationService.notifyAdmins(
                            NotificationType.SUBMISSION_RECEIVED,
                            "Package Update Pending Approval",
                            "Contributor proposed updates to published package '" + existing.getName() + "'.",
                            existing.getPackageId(),
                            "PACKAGE"
                    );
                    return toDTO(existing, false);
                } catch (Exception e) {
                    throw new BadRequestException("Unable to stage package update for review.");
                }
            } else {
                applyPackageFields(existing, request);
                existing.setApprovalStatus(ApprovalStatus.PENDING);
                existing.setRejectionReason(null);
                TravelPackage saved = packageRepository.save(existing);
                syncImages(saved, request.getImageUrls());
                syncItineraries(saved, request.getItineraries());
                syncDepartures(saved, request.getDepartures());
                notificationService.notifyAdmins(
                        NotificationType.SUBMISSION_RECEIVED,
                        "Package Resubmitted: " + saved.getName(),
                        "Contributor updated and resubmitted package '" + saved.getName() + "'.",
                        saved.getPackageId(),
                        "PACKAGE"
                );
                return toDTO(packageRepository.findById(saved.getPackageId()).orElse(saved), false);
            }
        }

        if (request.getDestinationId() != null
                && !request.getDestinationId().equals(existing.getDestination().getDestinationId())) {
            Destination dest = destinationRepository.findById(request.getDestinationId())
                    .orElseThrow(() -> new DestinationNotFoundException("Destination not found"));
            if (dest.getApprovalStatus() != ApprovalStatus.APPROVED) {
                throw new BadRequestException("Destination must be approved before attaching a package.");
            }
            existing.setDestination(dest);
        }

        applyPackageFields(existing, request);
        TravelPackage saved = packageRepository.save(existing);
        syncImages(saved, request.getImageUrls());
        syncItineraries(saved, request.getItineraries());
        syncDepartures(saved, request.getDepartures());
        return toDTO(packageRepository.findById(saved.getPackageId()).orElse(saved), false);
    }

    @Override
    @Transactional
    public void deletePackage(Integer packageId, Integer actorUserId, boolean isAdmin) {
        TravelPackage existing = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("Travel package not found"));
        if (!isAdmin) {
            if (existing.getCreatedBy() == null || !existing.getCreatedBy().getUserId().equals(actorUserId)) {
                throw new ForbiddenException("You can only delete your own packages.");
            }
            if (existing.getApprovalStatus() == ApprovalStatus.APPROVED) {
                throw new ForbiddenException("Approved packages cannot be deleted by contributors.");
            }
        }
        packageRepository.delete(existing);
    }

    @Override
    @Transactional
    public TravelPackageDTO approvePackage(Integer packageId, Integer adminId) {
        TravelPackage pkg = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("Travel package not found"));

        if (pkg.getDestination().getApprovalStatus() != ApprovalStatus.APPROVED) {
            throw new BadRequestException("Cannot approve package because its destination is not approved yet.");
        }

        if (pkg.getHasPendingUpdate() && pkg.getPendingUpdateJson() != null) {
            try {
                TravelPackageRequest pending = objectMapper.readValue(
                        pkg.getPendingUpdateJson(), TravelPackageRequest.class);
                applyPackageFields(pkg, pending);
                syncImages(pkg, pending.getImageUrls());
                syncItineraries(pkg, pending.getItineraries());
                syncDepartures(pkg, pending.getDepartures());
            } catch (Exception e) {
                throw new BadRequestException("Failed to apply pending package update.");
            }
            pkg.setHasPendingUpdate(Boolean.FALSE);
            pkg.setPendingUpdateJson(null);
        }

        pkg.setApprovalStatus(ApprovalStatus.APPROVED);
        pkg.setRejectionReason(null);
        pkg.setActive(Boolean.TRUE);
        pkg.setApprovedByAdminId(adminId);
        pkg.setApprovedAt(new Timestamp(System.currentTimeMillis()));
        TravelPackage saved = packageRepository.save(pkg);

        if (saved.getCreatedBy() != null) {
            notificationService.notifyUser(
                    saved.getCreatedBy(),
                    NotificationType.PACKAGE_APPROVED,
                    "Travel Package Approved: " + saved.getName(),
                    "Your travel package '" + saved.getName() + "' has been approved and is now available for booking.",
                    saved.getPackageId(),
                    "PACKAGE",
                    true
            );
        }
        return toDTO(saved, false);
    }

    @Override
    @Transactional
    public TravelPackageDTO rejectPackage(Integer packageId, Integer adminId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new BadRequestException("Rejection reason is required.");
        }
        TravelPackage pkg = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("Travel package not found"));

        if (pkg.getHasPendingUpdate()) {
            pkg.setHasPendingUpdate(Boolean.FALSE);
            pkg.setPendingUpdateJson(null);
            pkg.setRejectionReason("Update rejected: " + reason.trim());
        } else {
            pkg.setApprovalStatus(ApprovalStatus.REJECTED);
            pkg.setRejectionReason(reason.trim());
        }
        TravelPackage saved = packageRepository.save(pkg);

        if (saved.getCreatedBy() != null) {
            notificationService.notifyUser(
                    saved.getCreatedBy(),
                    NotificationType.PACKAGE_REJECTED,
                    "Travel Package Needs Changes: " + saved.getName(),
                    "Your package '" + saved.getName() + "' was rejected. Reason: " + reason.trim(),
                    saved.getPackageId(),
                    "PACKAGE",
                    true
            );
        }
        return toDTO(saved, false);
    }

    @Override
    @Transactional
    public TravelPackageDTO togglePackageActive(Integer packageId, boolean active) {
        TravelPackage pkg = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("Travel package not found"));
        pkg.setActive(active);
        return toDTO(packageRepository.save(pkg), false);
    }

    @Override
    @Transactional(readOnly = true)
    public ContributorDashboardResponse getContributorDashboard(Integer contributorUserId) {
        var destinations = destinationService.getContributorDestinations(contributorUserId);
        var packages = getContributorPackages(contributorUserId);

        ContributorDashboardResponse resp = new ContributorDashboardResponse();
        resp.setTotalDestinations(destinations.size());
        resp.setApprovedDestinations(destinations.stream().filter(d -> "APPROVED".equals(d.getApprovalStatus())).count());
        resp.setPendingDestinations(destinations.stream().filter(d -> "PENDING".equals(d.getApprovalStatus())).count());
        resp.setRejectedDestinations(destinations.stream().filter(d -> "REJECTED".equals(d.getApprovalStatus())).count());

        resp.setTotalPackages(packages.size());
        resp.setApprovedPackages(packages.stream().filter(p -> "APPROVED".equals(p.getApprovalStatus())).count());
        resp.setPendingPackages(packages.stream().filter(p -> "PENDING".equals(p.getApprovalStatus())).count());
        resp.setRejectedPackages(packages.stream().filter(p -> "REJECTED".equals(p.getApprovalStatus())).count());

        resp.setDestinations(destinations);
        resp.setPackages(packages);
        return resp;
    }

    private void applyPackageFields(TravelPackage pkg, TravelPackageRequest req) {
        pkg.setName(req.getName().trim());
        pkg.setDescription(req.getDescription().trim());
        pkg.setPricePerPerson(req.getPricePerPerson());
        pkg.setDays(req.getDays());
        pkg.setNights(req.getNights());
        pkg.setMaxTravelers(req.getMaxTravelers());
        pkg.setAccommodationDetails(trimOrNull(req.getAccommodationDetails()));
        pkg.setIncludedServices(trimOrNull(req.getIncludedServices()));
        pkg.setExcludedServices(trimOrNull(req.getExcludedServices()));
        pkg.setCancellationPolicy(trimOrNull(req.getCancellationPolicy()));
    }

    private void syncImages(TravelPackage pkg, List<String> rawUrls) {
        if (rawUrls == null || rawUrls.isEmpty()) {
            return;
        }
        List<String> urls = rawUrls.stream()
                .filter(u -> u != null && !u.isBlank())
                .map(String::trim)
                .distinct()
                .toList();
        if (urls.isEmpty()) return;

        imageRepository.deleteByTravelPackage_PackageId(pkg.getPackageId());
        for (int i = 0; i < urls.size(); i++) {
            PackageImage img = new PackageImage();
            img.setTravelPackage(pkg);
            img.setImageUrl(urls.get(i));
            img.setFileName("pkg-img-" + (i + 1));
            img.setIsPrimary(i == 0);
            img.setDisplayOrder(i);
            imageRepository.save(img);
        }
    }

    private void syncItineraries(TravelPackage pkg, List<PackageItineraryDTO> items) {
        if (items == null) return;
        itineraryRepository.deleteByTravelPackage_PackageId(pkg.getPackageId());
        int idx = 1;
        for (PackageItineraryDTO item : items) {
            if (item.getTitle() == null || item.getTitle().isBlank()) continue;
            PackageItinerary it = new PackageItinerary();
            it.setTravelPackage(pkg);
            it.setDayNumber(item.getDayNumber() != null ? item.getDayNumber() : idx);
            it.setTitle(item.getTitle().trim());
            it.setDescription(item.getDescription() != null ? item.getDescription().trim() : "");
            it.setActivities(trimOrNull(item.getActivities()));
            it.setMealsIncluded(trimOrNull(item.getMealsIncluded()));
            it.setStayLocation(trimOrNull(item.getStayLocation()));
            itineraryRepository.save(it);
            idx++;
        }
    }

    private void syncDepartures(TravelPackage pkg, List<PackageDepartureDTO> departures) {
        if (departures == null) return;
        List<PackageDeparture> existing = departureRepository
                .findByTravelPackage_PackageIdOrderByDepartureDateAsc(pkg.getPackageId());

        for (PackageDepartureDTO depDto : departures) {
            if (depDto.getDepartureDate() == null) continue;
            PackageDeparture target = null;
            if (depDto.getDepartureId() != null) {
                target = existing.stream()
                        .filter(e -> e.getDepartureId().equals(depDto.getDepartureId()))
                        .findFirst()
                        .orElse(null);
            } else {
                target = existing.stream()
                        .filter(e -> e.getDepartureDate().equals(depDto.getDepartureDate()))
                        .findFirst()
                        .orElse(null);
            }
            if (target == null) {
                target = new PackageDeparture();
                target.setTravelPackage(pkg);
                int cap = depDto.getTotalCapacity() != null ? depDto.getTotalCapacity() : pkg.getMaxTravelers();
                target.setTotalCapacity(cap);
                target.setAvailableSeats(depDto.getAvailableSeats() != null ? depDto.getAvailableSeats() : cap);
            } else if (depDto.getTotalCapacity() != null) {
                int booked = Math.max(0, target.getTotalCapacity() - target.getAvailableSeats());
                target.setTotalCapacity(depDto.getTotalCapacity());
                target.setAvailableSeats(Math.max(0, depDto.getTotalCapacity() - booked));
            }
            target.setDepartureDate(depDto.getDepartureDate());
            target.setReturnDate(depDto.getReturnDate() != null
                    ? depDto.getReturnDate()
                    : depDto.getDepartureDate().plusDays(Math.max(0, pkg.getDays() - 1)));
            target.setPriceOverride(depDto.getPriceOverride());
            target.setActive(depDto.getActive() != null ? depDto.getActive() : Boolean.TRUE);
            departureRepository.save(target);
        }
    }

    private List<TravelPackageDTO> toDTOs(List<TravelPackage> packages, boolean futureActiveDeparturesOnly) {
        if (packages == null || packages.isEmpty()) {
            return List.of();
        }
        List<Integer> ids = packages.stream()
                .map(TravelPackage::getPackageId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();

        Map<Integer, List<PackageImage>> imgsByPkg = ids.isEmpty()
                ? Map.of()
                : imageRepository
                        .findByTravelPackage_PackageIdInOrderByTravelPackage_PackageIdAscDisplayOrderAscImageIdAsc(ids)
                        .stream()
                        .collect(Collectors.groupingBy(i -> i.getTravelPackage().getPackageId()));

        Map<Integer, List<PackageItinerary>> itByPkg = ids.isEmpty()
                ? Map.of()
                : itineraryRepository
                        .findByTravelPackage_PackageIdInOrderByTravelPackage_PackageIdAscDayNumberAsc(ids)
                        .stream()
                        .collect(Collectors.groupingBy(it -> it.getTravelPackage().getPackageId()));

        Map<Integer, List<PackageDeparture>> depByPkg = ids.isEmpty()
                ? Map.of()
                : (futureActiveDeparturesOnly
                        ? departureRepository
                                .findByTravelPackage_PackageIdInAndActiveTrueAndDepartureDateGreaterThanEqualOrderByTravelPackage_PackageIdAscDepartureDateAsc(
                                        ids, LocalDate.now())
                        : departureRepository
                                .findByTravelPackage_PackageIdInOrderByTravelPackage_PackageIdAscDepartureDateAsc(ids))
                        .stream()
                        .collect(Collectors.groupingBy(dep -> dep.getTravelPackage().getPackageId()));

        return packages.stream()
                .map(pkg -> mapToDTO(
                        pkg,
                        imgsByPkg.getOrDefault(pkg.getPackageId(), List.of()),
                        itByPkg.getOrDefault(pkg.getPackageId(), List.of()),
                        depByPkg.getOrDefault(pkg.getPackageId(), List.of())
                ))
                .toList();
    }

    private TravelPackageDTO toDTO(TravelPackage pkg, boolean futureActiveDeparturesOnly) {
        List<PackageImage> rawImgs = imageRepository
                .findByTravelPackage_PackageIdOrderByDisplayOrderAscImageIdAsc(pkg.getPackageId());
        List<PackageItinerary> rawIts = itineraryRepository
                .findByTravelPackage_PackageIdOrderByDayNumberAsc(pkg.getPackageId());
        List<PackageDeparture> rawDeps = futureActiveDeparturesOnly
                ? departureRepository.findByTravelPackage_PackageIdAndActiveTrueAndDepartureDateGreaterThanEqualOrderByDepartureDateAsc(
                        pkg.getPackageId(), LocalDate.now())
                : departureRepository.findByTravelPackage_PackageIdOrderByDepartureDateAsc(pkg.getPackageId());
        return mapToDTO(pkg, rawImgs, rawIts, rawDeps);
    }

    private TravelPackageDTO mapToDTO(
            TravelPackage pkg,
            List<PackageImage> rawImgs,
            List<PackageItinerary> rawIts,
            List<PackageDeparture> rawDeps) {
        TravelPackageDTO dto = new TravelPackageDTO();
        dto.setPackageId(pkg.getPackageId());
        dto.setName(pkg.getName());
        dto.setDescription(pkg.getDescription());
        dto.setPricePerPerson(pkg.getPricePerPerson());
        dto.setDays(pkg.getDays());
        dto.setNights(pkg.getNights());
        dto.setMaxTravelers(pkg.getMaxTravelers());
        dto.setAccommodationDetails(pkg.getAccommodationDetails());
        dto.setIncludedServices(pkg.getIncludedServices());
        dto.setExcludedServices(pkg.getExcludedServices());
        dto.setCancellationPolicy(pkg.getCancellationPolicy());
        dto.setApprovalStatus(pkg.getApprovalStatus().name());
        dto.setRejectionReason(pkg.getRejectionReason());
        dto.setActive(pkg.isActive());
        dto.setHasPendingUpdate(pkg.getHasPendingUpdate());
        dto.setCreatedAt(pkg.getCreatedAt());
        dto.setUpdatedAt(pkg.getUpdatedAt());

        Destination d = pkg.getDestination();
        if (d != null) {
            dto.setDestinationId(d.getDestinationId());
            dto.setDestinationName(d.getName());
            dto.setDestinationLocation(d.getLocation());
            dto.setDestinationCountry(d.getCountry());
            dto.setDestinationState(d.getState());
            dto.setDestinationCategory(d.getCategory());
            dto.setDestinationApprovalStatus(d.getApprovalStatus().name());
        }

        if (pkg.getCreatedBy() != null) {
            dto.setCreatedByUserId(pkg.getCreatedBy().getUserId());
            dto.setCreatedByName(pkg.getCreatedBy().getName());
        }

        List<DestinationImageDTO> imgs = rawImgs
                .stream()
                .map(i -> {
                    DestinationImageDTO imgDto = new DestinationImageDTO();
                    imgDto.setImageId(i.getImageId());
                    imgDto.setImageUrl(i.getImageUrl());
                    imgDto.setFileName(i.getFileName());
                    imgDto.setIsPrimary(i.getIsPrimary());
                    imgDto.setDisplayOrder(i.getDisplayOrder());
                    return imgDto;
                })
                .toList();
        dto.setImages(imgs);
        dto.setPrimaryImageUrl(!imgs.isEmpty()
                ? imgs.get(0).getImageUrl()
                : (d != null ? d.getImageUrl() : null));

        List<PackageItineraryDTO> itDtos = rawIts
                .stream()
                .map(it -> {
                    PackageItineraryDTO itDto = new PackageItineraryDTO();
                    itDto.setItineraryId(it.getItineraryId());
                    itDto.setDayNumber(it.getDayNumber());
                    itDto.setTitle(it.getTitle());
                    itDto.setDescription(it.getDescription());
                    itDto.setActivities(it.getActivities());
                    itDto.setMealsIncluded(it.getMealsIncluded());
                    itDto.setStayLocation(it.getStayLocation());
                    return itDto;
                })
                .toList();
        dto.setItineraries(itDtos);

        List<PackageDepartureDTO> depDtos = rawDeps.stream()
                .map(dep -> {
                    PackageDepartureDTO depDto = new PackageDepartureDTO();
                    depDto.setDepartureId(dep.getDepartureId());
                    depDto.setDepartureDate(dep.getDepartureDate());
                    depDto.setReturnDate(dep.getReturnDate());
                    depDto.setTotalCapacity(dep.getTotalCapacity());
                    depDto.setAvailableSeats(dep.getAvailableSeats());
                    depDto.setPriceOverride(dep.getPriceOverride());
                    depDto.setActive(dep.isActive());
                    return depDto;
                })
                .toList();
        dto.setDepartures(depDtos);

        return dto;
    }

    private String trimOrNull(String val) {
        return (val != null && !val.isBlank()) ? val.trim() : null;
    }
}
