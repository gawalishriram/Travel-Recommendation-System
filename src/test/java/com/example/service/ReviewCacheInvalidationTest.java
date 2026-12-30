package com.example.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.cache.CacheManager;
import org.springframework.cache.support.SimpleCacheManager;
import org.springframework.dao.DataIntegrityViolationException;

import com.example.config.CacheConfig;
import com.example.dto.ReviewRequest;
import com.example.enums.ApprovalStatus;
import com.example.enums.Role;
import com.example.exception.ConflictException;
import com.example.model.Destination;
import com.example.model.Review;
import com.example.model.ReviewHelpfulVote;
import com.example.model.User;
import com.example.repository.BookingRepository;
import com.example.repository.DestinationRepository;
import com.example.repository.ReviewHelpfulVoteRepository;
import com.example.repository.ReviewImageRepository;
import com.example.repository.ReviewReportRepository;
import com.example.repository.ReviewRepository;
import com.example.repository.UserRepository;

class ReviewCacheInvalidationTest {

    private CacheManager cacheManager;
    private ReviewRepository reviewRepository;
    private ReviewHelpfulVoteRepository helpfulVoteRepository;
    private DestinationRepository destinationRepository;
    private UserRepository userRepository;
    private ModerationAuditService auditService;
    private ReviewServiceImpl reviewService;

    private User traveler;
    private Destination destination;

    @BeforeEach
    void setUp() {
        SimpleCacheManager manager = (SimpleCacheManager) new CacheConfig().cacheManager();
        manager.afterPropertiesSet();
        cacheManager = manager;
        reviewRepository = mock(ReviewRepository.class);
        ReviewImageRepository imageRepository = mock(ReviewImageRepository.class);
        helpfulVoteRepository = mock(ReviewHelpfulVoteRepository.class);
        ReviewReportRepository reportRepository = mock(ReviewReportRepository.class);
        userRepository = mock(UserRepository.class);
        destinationRepository = mock(DestinationRepository.class);
        BookingRepository bookingRepository = mock(BookingRepository.class);
        NotificationService notificationService = mock(NotificationService.class);
        MediaStorageService mediaStorageService = mock(MediaStorageService.class);
        auditService = mock(ModerationAuditService.class);

        reviewService = new ReviewServiceImpl(
                reviewRepository,
                imageRepository,
                helpfulVoteRepository,
                reportRepository,
                userRepository,
                destinationRepository,
                bookingRepository,
                notificationService,
                mediaStorageService,
                auditService
        );
        reviewService.setCacheManager(cacheManager);

        traveler = new User();
        traveler.setUserId(10);
        traveler.setName("Test Traveler");
        traveler.setRole(Role.ROLE_USER);

        destination = new Destination();
        destination.setDestinationId(20);
        destination.setName("Goa");
        destination.setApprovalStatus(ApprovalStatus.APPROVED);
        destination.setActive(true);
        destination.setRating(4.0);

        when(userRepository.findById(10)).thenReturn(Optional.of(traveler));
        when(destinationRepository.findById(20)).thenReturn(Optional.of(destination));
        when(destinationRepository.save(any(Destination.class))).thenAnswer(inv -> inv.getArgument(0));
        when(reviewRepository.save(any(Review.class))).thenAnswer(inv -> {
            Review r = inv.getArgument(0);
            if (r.getReviewId() == null) r.setReviewId(100);
            return r;
        });
        when(imageRepository.findByReview_ReviewIdOrderByDisplayOrderAscImageIdAsc(any())).thenReturn(List.of());
    }

    private void seedAllCaches() {
        cacheManager.getCache(CacheConfig.PUBLIC_DESTINATIONS).put("all", List.of("cached"));
        cacheManager.getCache(CacheConfig.PUBLIC_DISCOVERY_SECTIONS).put("anonymous", "cached");
        cacheManager.getCache(CacheConfig.RECENT_REVIEWS).put("top10", List.of("cached"));
        cacheManager.getCache(CacheConfig.DESTINATION_FILTERS).put("all", "keep");
        cacheManager.getCache(CacheConfig.ADMIN_DASHBOARD).put("summary", "keep");
    }

    private void assertOnlyReviewAffectedCachesCleared() {
        assertNull(cacheManager.getCache(CacheConfig.PUBLIC_DESTINATIONS).get("all"));
        assertNull(cacheManager.getCache(CacheConfig.PUBLIC_DISCOVERY_SECTIONS).get("anonymous"));
        assertNull(cacheManager.getCache(CacheConfig.RECENT_REVIEWS).get("top10"));
        assertNotNull(cacheManager.getCache(CacheConfig.DESTINATION_FILTERS).get("all"));
        assertNotNull(cacheManager.getCache(CacheConfig.ADMIN_DASHBOARD).get("summary"));
    }

    @Test
    void submitReview_recomputesRatingAndEvictsTargetedCachesOnly() {
        seedAllCaches();
        when(reviewRepository.findAllByUser_UserIdAndDestination_DestinationIdOrderByCreatedAtDesc(10, 20))
                .thenReturn(List.of());
        when(reviewRepository.findAverageRatingByDestinationId(20)).thenReturn(4.76);

        reviewService.submitDestinationReview(10, 20, new ReviewRequest(5, "Amazing beaches!"));

        assertEquals(4.8, destination.getRating());
        assertOnlyReviewAffectedCachesCleared();
    }

    @Test
    void updateReview_recomputesRatingAndEvictsTargetedCachesOnly() {
        seedAllCaches();
        Review existing = new Review();
        existing.setReviewId(100);
        existing.setUser(traveler);
        existing.setDestination(destination);
        existing.setRating(5);
        existing.setComment("Initial");

        when(reviewRepository.findById(100)).thenReturn(Optional.of(existing));
        when(reviewRepository.findAverageRatingByDestinationId(20)).thenReturn(3.44);

        reviewService.updateReviewById(10, 100, new ReviewRequest(3, "Updated comment"));

        assertEquals(3.4, destination.getRating());
        assertOnlyReviewAffectedCachesCleared();
    }

    @Test
    void deleteReview_recomputesRatingAndEvictsTargetedCachesOnly() {
        seedAllCaches();
        Review existing = new Review();
        existing.setReviewId(100);
        existing.setUser(traveler);
        existing.setDestination(destination);
        existing.setRating(5);

        when(reviewRepository.findById(100)).thenReturn(Optional.of(existing));
        when(reviewRepository.findAverageRatingByDestinationId(20)).thenReturn(null);

        reviewService.deleteReviewById(100, 10, false);

        assertEquals(0.0, destination.getRating());
        assertOnlyReviewAffectedCachesCleared();
    }

    @Test
    void concurrentDuplicateHelpfulVoteTranslatesToConflict() {
        User author = new User();
        author.setUserId(11);
        author.setName("Author");
        author.setRole(Role.ROLE_USER);

        Review review = new Review();
        review.setReviewId(100);
        review.setUser(author);
        review.setDestination(destination);
        review.setRating(5);

        when(reviewRepository.findById(100)).thenReturn(Optional.of(review));
        when(helpfulVoteRepository.findByReview_ReviewIdAndUser_UserId(100, 10)).thenReturn(Optional.empty());
        when(helpfulVoteRepository.saveAndFlush(any(ReviewHelpfulVote.class)))
                .thenThrow(new DataIntegrityViolationException("Duplicate uk_review_helpful_user"));

        assertThrows(ConflictException.class, () -> reviewService.toggleHelpfulVote(100, 10));
    }

    @Test
    void dismissReviewReportRecordsModerationAuditEntry() {
        Review review = new Review();
        review.setReviewId(100);
        review.setUser(traveler);
        review.setDestination(destination);
        review.setRating(4);
        review.setReported(true);
        review.setReportCount(1);
        review.setReportReason("Spam");

        when(reviewRepository.findById(100)).thenReturn(Optional.of(review));

        reviewService.dismissReviewReport(100, 99);

        verify(auditService).record(
                eq(99),
                eq("REVIEW"),
                eq(100),
                eq("DISMISSED_REPORT"),
                eq("Report dismissed by administrator"),
                any()
        );
    }
}
