package com.example.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.model.ReviewHelpfulVote;

@Repository
public interface ReviewHelpfulVoteRepository extends JpaRepository<ReviewHelpfulVote, Integer> {

    Optional<ReviewHelpfulVote> findByReview_ReviewIdAndUser_UserId(Integer reviewId, Integer userId);

    boolean existsByReview_ReviewIdAndUser_UserId(Integer reviewId, Integer userId);

    long countByReview_ReviewId(Integer reviewId);

    @Query("SELECT v.review.reviewId FROM ReviewHelpfulVote v WHERE v.user.userId = :userId AND v.review.reviewId IN :reviewIds")
    List<Integer> findVotedReviewIds(@Param("userId") Integer userId, @Param("reviewIds") List<Integer> reviewIds);

    void deleteByReview_ReviewId(Integer reviewId);
}
