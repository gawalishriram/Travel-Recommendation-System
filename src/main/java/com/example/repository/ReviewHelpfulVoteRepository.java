package com.example.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.model.ReviewHelpfulVote;

@Repository
public interface ReviewHelpfulVoteRepository extends JpaRepository<ReviewHelpfulVote, Integer> {

    Optional<ReviewHelpfulVote> findByReview_ReviewIdAndUser_UserId(Integer reviewId, Integer userId);

    boolean existsByReview_ReviewIdAndUser_UserId(Integer reviewId, Integer userId);

    void deleteByReview_ReviewId(Integer reviewId);
}
