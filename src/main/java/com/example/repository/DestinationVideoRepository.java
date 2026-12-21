package com.example.repository;

import java.util.List;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.enums.ApprovalStatus;
import com.example.model.DestinationVideo;

@Repository
public interface DestinationVideoRepository extends JpaRepository<DestinationVideo, Integer> {

    @EntityGraph(attributePaths = {"destination", "contributor"})
    List<DestinationVideo> findByDestination_DestinationIdAndApprovalStatusOrderByCreatedAtDesc(
            Integer destinationId,
            ApprovalStatus approvalStatus
    );

    @EntityGraph(attributePaths = {"destination", "contributor"})
    List<DestinationVideo> findByContributor_UserIdOrderByCreatedAtDesc(Integer contributorUserId);

    @EntityGraph(attributePaths = {"destination", "contributor"})
    List<DestinationVideo> findByApprovalStatusOrderByCreatedAtDesc(ApprovalStatus approvalStatus);

    @EntityGraph(attributePaths = {"destination", "contributor"})
    List<DestinationVideo> findAllByOrderByCreatedAtDesc();

    long countByContributor_UserId(Integer contributorUserId);

    long countByContributor_UserIdAndApprovalStatus(Integer contributorUserId, ApprovalStatus status);

    long countByApprovalStatus(ApprovalStatus status);
}
