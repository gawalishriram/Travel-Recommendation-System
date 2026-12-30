package com.example.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.model.ReviewImage;

@Repository
public interface ReviewImageRepository extends JpaRepository<ReviewImage, Integer> {

    List<ReviewImage> findByReview_ReviewIdOrderByDisplayOrderAscImageIdAsc(Integer reviewId);

    List<ReviewImage> findByReview_ReviewIdInOrderByDisplayOrderAscImageIdAsc(List<Integer> reviewIds);

    long countByReview_ReviewId(Integer reviewId);

    boolean existsByImageUrl(String imageUrl);

    boolean existsByImageUrlAndReview_ReviewIdNot(String imageUrl, Integer reviewId);

    void deleteByReview_ReviewId(Integer reviewId);
}
