package com.example.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.model.RecentlyViewedDestination;

@Repository
public interface RecentlyViewedRepository extends JpaRepository<RecentlyViewedDestination, Integer> {

    Optional<RecentlyViewedDestination> findByUser_UserIdAndDestination_DestinationId(Integer userId, Integer destinationId);

    List<RecentlyViewedDestination> findTop12ByUser_UserIdOrderByViewedAtDesc(Integer userId);
}
