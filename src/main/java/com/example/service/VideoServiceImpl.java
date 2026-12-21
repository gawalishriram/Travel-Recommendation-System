package com.example.service;

import java.sql.Timestamp;
import java.util.List;
import java.util.Locale;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dto.DestinationVideoDTO;
import com.example.dto.DestinationVideoRequest;
import com.example.enums.ApprovalStatus;
import com.example.enums.NotificationType;
import com.example.enums.Role;
import com.example.exception.BadRequestException;
import com.example.exception.DestinationNotFoundException;
import com.example.exception.ForbiddenException;
import com.example.exception.ResourceNotFoundException;
import com.example.exception.UserNotFoundException;
import com.example.model.Destination;
import com.example.model.DestinationVideo;
import com.example.model.User;
import com.example.repository.DestinationRepository;
import com.example.repository.DestinationVideoRepository;
import com.example.repository.UserRepository;

@Service
public class VideoServiceImpl implements VideoService {

    private final DestinationVideoRepository videoRepository;
    private final DestinationRepository destinationRepository;
    private final UserRepository userRepository;
    private final MediaStorageService mediaStorageService;
    private final NotificationService notificationService;
    private final ModerationAuditService moderationAuditService;

    public VideoServiceImpl(
            DestinationVideoRepository videoRepository,
            DestinationRepository destinationRepository,
            UserRepository userRepository,
            MediaStorageService mediaStorageService,
            NotificationService notificationService,
            ModerationAuditService moderationAuditService) {
        this.videoRepository = videoRepository;
        this.destinationRepository = destinationRepository;
        this.userRepository = userRepository;
        this.mediaStorageService = mediaStorageService;
        this.notificationService = notificationService;
        this.moderationAuditService = moderationAuditService;
    }

    @Override
    @Transactional
    public DestinationVideoDTO createVideo(Integer actorId, boolean isAdmin, DestinationVideoRequest request) {
        User contributor = resolveActorAsContributor(actorId, isAdmin);
        Destination dest = destinationRepository.findById(request.getDestinationId())
                .orElseThrow(() -> new DestinationNotFoundException("Destination not found with id: " + request.getDestinationId()));

        if (!isAdmin && dest.getCreatedBy() != null && !dest.getCreatedBy().getUserId().equals(actorId)
                && dest.getApprovalStatus() != ApprovalStatus.APPROVED) {
            throw new ForbiddenException("You can only upload videos for approved destinations or your own destination submissions.");
        }

        DestinationVideo video = new DestinationVideo();
        video.setDestination(dest);
        video.setContributor(contributor);
        applyRequestFields(video, request);

        if (isAdmin) {
            video.setApprovalStatus(ApprovalStatus.APPROVED);
            video.setApprovedByAdminId(actorId);
            video.setApprovedAt(new Timestamp(System.currentTimeMillis()));
        } else {
            video.setApprovalStatus(ApprovalStatus.PENDING);
            video.setRejectionReason(null);
        }

        DestinationVideo saved = videoRepository.save(video);

        if (!isAdmin) {
            notificationService.notifyAdmins(
                    NotificationType.SUBMISSION_RECEIVED,
                    "New Destination Video Pending Review",
                    "Contributor '" + contributor.getName() + "' submitted video '" + saved.getTitle() + "' for '" + dest.getName() + "'.",
                    saved.getVideoId(),
                    "VIDEO"
            );
        }
        return toDTO(saved);
    }

    @Override
    @Transactional
    public DestinationVideoDTO updateVideo(Integer videoId, Integer actorId, boolean isAdmin, DestinationVideoRequest request) {
        DestinationVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResourceNotFoundException("Video not found"));
        if (!isAdmin && !video.getContributor().getUserId().equals(actorId)) {
            throw new ForbiddenException("You can only edit or replace your own uploaded videos.");
        }

        if (request.getDestinationId() != null && !request.getDestinationId().equals(video.getDestination().getDestinationId())) {
            Destination nextDest = destinationRepository.findById(request.getDestinationId())
                    .orElseThrow(() -> new DestinationNotFoundException("Destination not found"));
            video.setDestination(nextDest);
        }

        String oldVideoUrl = video.getVideoUrl();
        String oldThumbUrl = video.getThumbnailUrl();

        applyRequestFields(video, request);

        if (oldVideoUrl != null && !oldVideoUrl.equals(video.getVideoUrl())) {
            mediaStorageService.deleteLocalMediaIfManaged(oldVideoUrl);
        }
        if (oldThumbUrl != null && !oldThumbUrl.equals(video.getThumbnailUrl())) {
            mediaStorageService.deleteLocalMediaIfManaged(oldThumbUrl);
        }

        if (!isAdmin) {
            video.setApprovalStatus(ApprovalStatus.PENDING);
            video.setRejectionReason(null);
            video.setApprovedByAdminId(null);
            video.setApprovedAt(null);
        }

        DestinationVideo saved = videoRepository.save(video);
        return toDTO(saved);
    }

    @Override
    @Transactional
    public void deleteVideo(Integer videoId, Integer actorId, boolean isAdmin, String adminReason) {
        DestinationVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResourceNotFoundException("Video not found"));
        if (!isAdmin && !video.getContributor().getUserId().equals(actorId)) {
            throw new ForbiddenException("You can only delete your own uploaded videos.");
        }
        String title = video.getTitle();
        String destName = video.getDestination().getName();
        User owner = video.getContributor();

        mediaStorageService.deleteLocalMediaIfManaged(video.getVideoUrl());
        mediaStorageService.deleteLocalMediaIfManaged(video.getThumbnailUrl());
        videoRepository.delete(video);

        if (isAdmin) {
            String reason = (adminReason != null && !adminReason.isBlank()) ? adminReason.trim() : "Removed by administrator";
            moderationAuditService.record(actorId, "VIDEO", videoId, "REMOVED", reason, "Video '" + title + "' on '" + destName + "'");
            notificationService.notifyUser(
                    owner,
                    NotificationType.SYSTEM,
                    "Video Removed by Administrator",
                    "Your video '" + title + "' for '" + destName + "' was removed. Reason: " + reason,
                    videoId,
                    "VIDEO",
                    false
            );
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<DestinationVideoDTO> getContributorVideos(Integer contributorUserId) {
        return videoRepository.findByContributor_UserIdOrderByCreatedAtDesc(contributorUserId)
                .stream()
                .map(this::toDTO)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<DestinationVideoDTO> getApprovedVideosForDestination(Integer destinationId) {
        if (!destinationRepository.existsById(destinationId)) {
            throw new DestinationNotFoundException("Destination not found with id: " + destinationId);
        }
        return videoRepository.findByDestination_DestinationIdAndApprovalStatusOrderByCreatedAtDesc(
                        destinationId,
                        ApprovalStatus.APPROVED
                )
                .stream()
                .map(this::toDTO)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<DestinationVideoDTO> getAllVideosAdmin(String statusFilter) {
        List<DestinationVideo> rows;
        if (statusFilter != null && !statusFilter.isBlank() && !"ALL".equalsIgnoreCase(statusFilter.trim())) {
            try {
                ApprovalStatus st = ApprovalStatus.valueOf(statusFilter.trim().toUpperCase(Locale.ROOT));
                rows = videoRepository.findByApprovalStatusOrderByCreatedAtDesc(st);
            } catch (IllegalArgumentException e) {
                throw new BadRequestException("Invalid video status filter.");
            }
        } else {
            rows = videoRepository.findAllByOrderByCreatedAtDesc();
        }
        return rows.stream().map(this::toDTO).toList();
    }

    @Override
    @Transactional
    public DestinationVideoDTO approveVideo(Integer videoId, Integer adminId) {
        DestinationVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResourceNotFoundException("Video not found"));
        video.setApprovalStatus(ApprovalStatus.APPROVED);
        video.setRejectionReason(null);
        video.setApprovedByAdminId(adminId);
        video.setApprovedAt(new Timestamp(System.currentTimeMillis()));
        DestinationVideo saved = videoRepository.save(video);

        moderationAuditService.record(
                adminId,
                "VIDEO",
                videoId,
                "APPROVED",
                null,
                "Approved video '" + saved.getTitle() + "' for '" + saved.getDestination().getName() + "'"
        );
        notificationService.notifyUser(
                saved.getContributor(),
                NotificationType.DESTINATION_APPROVED,
                "Destination Video Approved",
                "Your video '" + saved.getTitle() + "' for '" + saved.getDestination().getName() + "' is now live.",
                saved.getVideoId(),
                "VIDEO",
                false
        );
        return toDTO(saved);
    }

    @Override
    @Transactional
    public DestinationVideoDTO rejectVideo(Integer videoId, Integer adminId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new BadRequestException("Rejection reason is required.");
        }
        DestinationVideo video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResourceNotFoundException("Video not found"));
        String cleanReason = reason.trim();
        video.setApprovalStatus(ApprovalStatus.REJECTED);
        video.setRejectionReason(cleanReason);
        video.setApprovedByAdminId(adminId);
        video.setApprovedAt(null);
        DestinationVideo saved = videoRepository.save(video);

        moderationAuditService.record(
                adminId,
                "VIDEO",
                videoId,
                "REJECTED",
                cleanReason,
                "Rejected video '" + saved.getTitle() + "' for '" + saved.getDestination().getName() + "'"
        );
        notificationService.notifyUser(
                saved.getContributor(),
                NotificationType.DESTINATION_REJECTED,
                "Destination Video Needs Changes",
                "Your video '" + saved.getTitle() + "' for '" + saved.getDestination().getName() + "' was rejected: " + cleanReason,
                saved.getVideoId(),
                "VIDEO",
                false
        );
        return toDTO(saved);
    }

    private User resolveActorAsContributor(Integer actorId, boolean isAdmin) {
        User user = userRepository.findById(actorId).orElse(null);
        if (user != null) {
            if (!isAdmin && user.getRole() != Role.ROLE_CONTRIBUTOR) {
                throw new ForbiddenException("Only contributor accounts can submit destination videos.");
            }
            return user;
        }
        if (isAdmin) {
            return userRepository.findAll().stream().findFirst()
                    .orElseThrow(() -> new UserNotFoundException("No user record available to attribute video."));
        }
        throw new UserNotFoundException("Contributor account not found.");
    }

    private void applyRequestFields(DestinationVideo video, DestinationVideoRequest req) {
        video.setTitle(sanitizeText(req.getTitle()));
        video.setDescription(sanitizeText(req.getDescription()));
        video.setVideoUrl(mediaStorageService.validateSafeMediaUrl(req.getVideoUrl()));
        video.setStorageKey(req.getStorageKey() != null ? req.getStorageKey().trim() : null);
        video.setStorageProvider(req.getStorageProvider() != null && !req.getStorageProvider().isBlank()
                ? req.getStorageProvider().trim().toUpperCase(Locale.ROOT)
                : "LOCAL");
        if (req.getThumbnailUrl() != null && !req.getThumbnailUrl().isBlank()) {
            video.setThumbnailUrl(mediaStorageService.validateSafeMediaUrl(req.getThumbnailUrl()));
        } else {
            video.setThumbnailUrl(null);
        }
        video.setContentType(req.getContentType() != null ? req.getContentType().trim() : null);
        video.setFileSize(req.getFileSize());
        video.setDurationSeconds(req.getDurationSeconds());
    }

    private String sanitizeText(String raw) {
        if (raw == null || raw.isBlank()) return null;
        return raw.replaceAll("[\\p{Cntrl}&&[^\r\n\t]]", "").trim();
    }

    private DestinationVideoDTO toDTO(DestinationVideo v) {
        return new DestinationVideoDTO(
                v.getVideoId(),
                v.getDestination().getDestinationId(),
                v.getDestination().getName(),
                v.getContributor().getUserId(),
                v.getContributor().getName(),
                v.getTitle(),
                v.getDescription(),
                v.getVideoUrl(),
                v.getStorageProvider(),
                v.getThumbnailUrl(),
                v.getContentType(),
                v.getFileSize(),
                v.getDurationSeconds(),
                v.getApprovalStatus().name(),
                v.getRejectionReason(),
                v.getApprovedAt(),
                v.getCreatedAt(),
                v.getUpdatedAt()
        );
    }
}
