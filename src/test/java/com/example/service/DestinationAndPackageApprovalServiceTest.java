package com.example.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.dto.DestinationDTO;
import com.example.dto.TravelPackageDTO;
import com.example.dto.TravelPackageRequest;
import com.example.enums.ApprovalStatus;
import com.example.enums.Role;
import com.example.exception.BadRequestException;
import com.example.exception.ForbiddenException;
import com.example.model.Destination;
import com.example.model.TravelPackage;
import com.example.model.User;
import com.example.repository.DestinationImageRepository;
import com.example.repository.DestinationRepository;
import com.example.repository.PackageDepartureRepository;
import com.example.repository.PackageImageRepository;
import com.example.repository.PackageItineraryRepository;
import com.example.repository.ReviewRepository;
import com.example.repository.TravelPackageRepository;
import com.example.repository.UserRepository;

import tools.jackson.databind.ObjectMapper;

@ExtendWith(MockitoExtension.class)
class DestinationAndPackageApprovalServiceTest {

    @Mock private DestinationRepository destinationRepository;
    @Mock private DestinationImageRepository destinationImageRepository;
    @Mock private ReviewRepository reviewRepository;
    @Mock private UserRepository userRepository;
    @Mock private NotificationService notificationService;
    @Mock private TravelPackageRepository packageRepository;
    @Mock private PackageImageRepository packageImageRepository;
    @Mock private PackageItineraryRepository packageItineraryRepository;
    @Mock private PackageDepartureRepository departureRepository;

    private DestinationServiceImpl destinationService;
    private TravelPackageServiceImpl packageService;

    private User contributor1;
    private User contributor2;

    @BeforeEach
    void setUp() {
        ObjectMapper mapper = new ObjectMapper();
        destinationService = new DestinationServiceImpl(
                destinationRepository, destinationImageRepository, reviewRepository,
                userRepository, notificationService, mapper);
        packageService = new TravelPackageServiceImpl(
                packageRepository, destinationRepository, packageImageRepository,
                packageItineraryRepository, departureRepository, userRepository,
                destinationService, notificationService, mapper);

        contributor1 = new User();
        contributor1.setUserId(10);
        contributor1.setName("Alice Contributor");
        contributor1.setEmail("alice@example.com");
        contributor1.setRole(Role.ROLE_CONTRIBUTOR);

        contributor2 = new User();
        contributor2.setUserId(20);
        contributor2.setName("Bob Contributor");
        contributor2.setEmail("bob@example.com");
        contributor2.setRole(Role.ROLE_CONTRIBUTOR);
    }

    @Test
    void contributorDestinationSubmissionStartsPending() {
        DestinationDTO req = new DestinationDTO();
        req.setName("Spiti Valley");
        req.setDescription("High altitude desert mountain valley.");
        req.setBudget(BigDecimal.valueOf(28000));
        req.setSeason("Summer");
        req.setCategory("Adventure");

        when(userRepository.findById(10)).thenReturn(Optional.of(contributor1));
        when(destinationRepository.save(any(Destination.class))).thenAnswer(inv -> {
            Destination d = inv.getArgument(0);
            d.setDestinationId(101);
            return d;
        });
        when(destinationRepository.findById(101)).thenAnswer(inv -> {
            Destination d = new Destination();
            d.setDestinationId(101);
            d.setName("Spiti Valley");
            d.setDescription(req.getDescription());
            d.setBudget(req.getBudget());
            d.setSeason("Summer");
            d.setCategory("Adventure");
            d.setApprovalStatus(ApprovalStatus.PENDING);
            d.setCreatedBy(contributor1);
            return Optional.of(d);
        });

        DestinationDTO saved = destinationService.createDestination(req, 10, false);

        assertEquals("PENDING", saved.getApprovalStatus());
        assertEquals(10, saved.getCreatedByUserId());
        verify(notificationService).notifyAdmins(any(), any(), any(), eq(101), eq("DESTINATION"));
    }

    @Test
    void contributorCannotUpdateAnotherContributorsDestination() {
        Destination existing = new Destination();
        existing.setDestinationId(101);
        existing.setCreatedBy(contributor1);
        existing.setApprovalStatus(ApprovalStatus.PENDING);

        DestinationDTO update = new DestinationDTO();
        update.setName("Hijacked");
        update.setDescription("Desc");
        update.setBudget(BigDecimal.TEN);
        update.setSeason("Winter");
        update.setCategory("Mountain");

        when(destinationRepository.findById(101)).thenReturn(Optional.of(existing));

        assertThrows(ForbiddenException.class,
                () -> destinationService.updateDestinationWithActor(101, update, 20, false));
    }

    @Test
    void adminCanApproveAndRejectDestinationWithReason() {
        Destination pending = new Destination();
        pending.setDestinationId(101);
        pending.setName("Spiti Valley");
        pending.setCreatedBy(contributor1);
        pending.setApprovalStatus(ApprovalStatus.PENDING);

        when(destinationRepository.findById(101)).thenReturn(Optional.of(pending));
        when(destinationRepository.save(any(Destination.class))).thenAnswer(inv -> inv.getArgument(0));

        DestinationDTO approved = destinationService.approveDestination(101, 1);
        assertEquals("APPROVED", approved.getApprovalStatus());

        assertThrows(BadRequestException.class,
                () -> destinationService.rejectDestination(101, 1, "   "));

        DestinationDTO rejected = destinationService.rejectDestination(101, 1, "Add clearer photos");
        assertEquals("REJECTED", rejected.getApprovalStatus());
        assertEquals("Add clearer photos", rejected.getRejectionReason());
    }

    @Test
    void packageCannotBeApprovedIfDestinationIsNotApproved() {
        Destination unapprovedDest = new Destination();
        unapprovedDest.setDestinationId(201);
        unapprovedDest.setApprovalStatus(ApprovalStatus.PENDING);

        TravelPackage pkg = new TravelPackage();
        pkg.setPackageId(301);
        pkg.setName("Spiti Expedition");
        pkg.setDestination(unapprovedDest);
        pkg.setApprovalStatus(ApprovalStatus.PENDING);

        when(packageRepository.findById(301)).thenReturn(Optional.of(pkg));

        assertThrows(BadRequestException.class, () -> packageService.approvePackage(301, 1));
    }

    @Test
    void editingApprovedPackageStagesPendingUpdateWithoutDisruptingLivePackage() {
        Destination approvedDest = new Destination();
        approvedDest.setDestinationId(201);
        approvedDest.setName("Goa");
        approvedDest.setApprovalStatus(ApprovalStatus.APPROVED);

        TravelPackage livePkg = new TravelPackage();
        livePkg.setPackageId(301);
        livePkg.setName("Goa Beach Retreat");
        livePkg.setDescription("Original published description");
        livePkg.setPricePerPerson(BigDecimal.valueOf(15000));
        livePkg.setDays(3);
        livePkg.setNights(2);
        livePkg.setMaxTravelers(10);
        livePkg.setDestination(approvedDest);
        livePkg.setCreatedBy(contributor1);
        livePkg.setApprovalStatus(ApprovalStatus.APPROVED);

        TravelPackageRequest editReq = new TravelPackageRequest();
        editReq.setDestinationId(201);
        editReq.setName("Goa Beach Retreat Deluxe");
        editReq.setDescription("Updated description");
        editReq.setPricePerPerson(BigDecimal.valueOf(19000));
        editReq.setDays(4);
        editReq.setNights(3);
        editReq.setMaxTravelers(12);

        when(packageRepository.findById(301)).thenReturn(Optional.of(livePkg));
        when(packageRepository.save(any(TravelPackage.class))).thenAnswer(inv -> inv.getArgument(0));

        TravelPackageDTO dto = packageService.updatePackage(301, editReq, 10, false);

        // Live published fields remain intact until admin approves pending update
        assertEquals("Goa Beach Retreat", dto.getName());
        assertEquals("APPROVED", dto.getApprovalStatus());
        assertTrue(Boolean.TRUE.equals(dto.getHasPendingUpdate()));
        assertEquals(0, BigDecimal.valueOf(15000).compareTo(dto.getPricePerPerson()));
    }
}
